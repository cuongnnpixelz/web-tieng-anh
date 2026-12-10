import "server-only";
import type { OnRollback } from "./content-runtime";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { mkdir, readFile, realpath, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import type { Asset } from "./content-contract";
import { ContentError } from "./content-service";
import { sha256, type Query } from "./content-write";

export const imageByteLimit = 5 * 1024 * 1024;
const pixelLimit = 16_000_000;
const imageFormats = {
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/webp": "webp",
} as const;

function bucket() {
  const { SUPABASE_URL, SUPABASE_STORAGE_SERVER_KEY, READING_MEDIA_BUCKET } =
    process.env;
  if (
    !SUPABASE_URL ||
    !SUPABASE_STORAGE_SERVER_KEY ||
    !READING_MEDIA_BUCKET ||
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(SUPABASE_URL).hostname,
    )
  )
    throw new ContentError(
      503,
      "MEDIA_UNAVAILABLE",
      "Storage local chưa được cấu hình.",
    );
  return createClient(SUPABASE_URL, SUPABASE_STORAGE_SERVER_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(READING_MEDIA_BUCKET);
}

async function localPath(key: string) {
  const root = process.env.READING_MEDIA_DIR;
  if (!root) return null;
  if (!isAbsolute(root) || !/^[a-f0-9-]{36}\.(png|jpeg|webp)$/.test(key))
    throw new ContentError(
      503,
      "MEDIA_PATH",
      "Đường dẫn kho ảnh local không hợp lệ.",
    );
  const directory = await realpath(root).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return resolve(root);
  });
  const fromRepo = relative(await realpath(process.cwd()), directory);
  if (
    fromRepo === "" ||
    (!isAbsolute(fromRepo) &&
      fromRepo !== ".." &&
      !/^[.][.][\\/]/.test(fromRepo))
  )
    throw new ContentError(
      503,
      "MEDIA_PATH",
      "Đặt thư mục ảnh bên ngoài thư mục mã nguồn.",
    );
  return { root: directory, file: join(directory, key) };
}

async function storeImage(key: string, bytes: Buffer, type: string) {
  const local = await localPath(key);
  if (local) {
    await mkdir(local.root, { recursive: true });
    await writeFile((await localPath(key))!.file, bytes, { flag: "wx" });
    return;
  }
  const { error } = await bucket().upload(key, bytes, {
    contentType: type,
    upsert: false,
  });
  if (error)
    throw new ContentError(503, "MEDIA_UNAVAILABLE", "Không lưu được ảnh.");
}

export async function removeImage(key: string) {
  const local = await localPath(key);
  if (local) {
    await unlink(local.file).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  } else if ((await bucket().remove([key])).error) {
    throw new ContentError(503, "MEDIA_UNAVAILABLE", "Không xóa được tệp ảnh.");
  }
}

type MediaUpload = {
  uploadId: string;
  sha256: string;
  contentType: string;
  byteSize: number;
};

export async function registerImage(
  query: Query,
  actor: string,
  key: string,
  input: Uint8Array,
  contentType: string,
  onRollback: OnRollback,
) {
  if (!Object.hasOwn(imageFormats, contentType))
    throw new ContentError(
      415,
      "IMAGE_TYPE",
      "Chỉ chấp nhận PNG, JPEG hoặc WebP.",
    );
  const format = imageFormats[contentType as keyof typeof imageFormats];
  const fingerprint = Buffer.from(
    sha256(contentType + ":" + sha256(input)),
    "hex",
  );
  await query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    actor + ":media:" + key,
  ]);
  const {
    rows: [prior],
  } = await query<{ request_hash: Buffer; result_meta: MediaUpload }>(
    "SELECT request_hash,result_meta FROM reading.idempotency_records WHERE actor_id=$1 AND operation='upload_media' AND request_key=$2",
    [actor, key],
  );
  if (prior) {
    if (!prior.request_hash.equals(fingerprint))
      throw new ContentError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Khóa yêu cầu đã được dùng cho ảnh khác.",
      );
    await query(
      "SELECT pg_advisory_xact_lock(hashtextextended('media:'||$1,0))",
      [prior.result_meta.uploadId],
    );
    const { rows } = await query(
      "SELECT 1 FROM reading.media_assets WHERE id=$1",
      [prior.result_meta.uploadId],
    );
    if (!rows.length)
      throw new ContentError(
        410,
        "IMAGE_REMOVED",
        "Ảnh đã được xóa. Hãy gửi một yêu cầu tải ảnh mới.",
      );
    return prior.result_meta;
  }
  let image: Buffer;
  try {
    const decoder = sharp(input, {
      limitInputPixels: pixelLimit,
      failOn: "warning",
    });
    const meta = await decoder.metadata();
    if (
      meta.format !== format ||
      !meta.width ||
      !meta.height ||
      meta.width * meta.height > pixelLimit ||
      (meta.pages ?? 1) !== 1
    )
      throw new Error("Invalid image.");
    image = await decoder.rotate().toFormat(format).toBuffer();
  } catch {
    throw new ContentError(
      422,
      "INVALID_IMAGE",
      "Ảnh hỏng, sai định dạng, có nhiều khung hoặc quá 16 triệu pixel.",
    );
  }
  if (image.length > imageByteLimit)
    throw new ContentError(
      413,
      "IMAGE_SIZE",
      "Ảnh vượt quá 5 MiB sau khi chuẩn hóa.",
    );
  const id = randomUUID();
  const objectKey = id + "." + format;
  const checksum = sha256(image);
  const result = {
    uploadId: id,
    sha256: checksum,
    contentType,
    byteSize: image.length,
  };
  await storeImage(objectKey, image, contentType);
  onRollback(() => removeImage(objectKey));
  await query(
    `INSERT INTO reading.media_assets(id,object_key,media_kind,content_type,byte_size,sha256,scan_state)
      VALUES ($1,$2,'image',$3,$4,$5,'accepted')`,
    [id, objectKey, contentType, image.length, checksum],
  );
  await query(
    `INSERT INTO reading.audit_events(actor_id,action,target_type,target_id,request_id)
      VALUES ($1,'media.upload','media_asset',$2,$3)`,
    [actor, id, randomUUID()],
  );
  await query(
    `INSERT INTO reading.idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,result_meta,expires_at)
      VALUES ($1,'upload_media',$2,$3,201,$4,$5,now() + interval '7 days')`,
    [actor, key, fingerprint, id, JSON.stringify(result)],
  );
  return result;
}

export async function assetBytes(asset: Asset | null | undefined) {
  if (!asset) throw new ContentError(404, "NOT_FOUND", "Không tìm thấy ảnh.");
  const local = await localPath(asset.objectKey);
  const bytes = local
    ? await readFile(local.file).catch(() => null)
    : await bucket()
        .download(asset.objectKey)
        .then(async ({ data, error }) =>
          error || !data ? null : Buffer.from(await data.arrayBuffer()),
        );
  if (!bytes)
    throw new ContentError(503, "MEDIA_UNAVAILABLE", "Không đọc được ảnh.");
  if (bytes.length !== asset.byteSize || sha256(bytes) !== asset.sha256)
    throw new ContentError(
      503,
      "MEDIA_INTEGRITY",
      "Ảnh không còn khớp với phiên bản đã lưu.",
    );
  return bytes;
}

export async function serveAsset(asset: Asset | null | undefined) {
  if (!asset) throw new ContentError(404, "NOT_FOUND", "Không tìm thấy ảnh.");
  const bytes = await assetBytes(asset);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": asset.contentType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
