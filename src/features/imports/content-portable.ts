import "server-only";
import { assetBytes, imageByteLimit, registerImage } from "./content-media";
import {
  canonicalJson,
  knownAssets,
  sha256,
  type Query,
} from "./content-write";
import { ContentError } from "./content-service";
import type { ContentPackage } from "./content-contract";
import type { OnRollback } from "./content-runtime";

type MediaPayload = { id: string; type: string; bytes: string };
export async function exportContent(query: Query, id: string, bundle: boolean) {
  const {
    rows: [row],
  } = await query<{ payload: ContentPackage }>(
    "SELECT payload FROM reading.content_packages WHERE version_id=$1",
    [id],
  );
  if (!row)
    throw new ContentError(404, "NOT_FOUND", "Không tìm thấy phiên bản.");
  const content = { ...row.payload };
  delete content.version;
  if (!bundle) return content;
  const assets = await knownAssets(query, content);
  const packed: MediaPayload[] = [];
  let total = 0;
  for (const media of content.media) {
    const asset = assets.get(media.uploadId),
      bytes = await assetBytes(asset);
    total += bytes.length;
    if (total > 6 * 1024 * 1024)
      throw new ContentError(
        413,
        "BUNDLE_LIMIT",
        "Ảnh vượt dung lượng gói JSON. Dùng sao lưu hệ thống.",
      );
    packed.push({
      id: media.id,
      type: asset!.contentType,
      bytes: bytes.toString("base64"),
    });
  }
  return { format: "reading-content-bundle-v1", content, assets: packed };
}

export async function restoreContentBundle(
  query: Query,
  actor: string,
  key: string,
  input: unknown,
  onRollback: OnRollback,
) {
  const value = input as {
    format?: unknown;
    content?: ContentPackage;
    assets?: MediaPayload[];
  } | null;
  if (value?.format !== "reading-content-bundle-v1") return input;
  const { content, assets } = value;
  const invalid = () =>
    new ContentError(
      422,
      "INVALID_BUNDLE",
      "Gói nội dung hoặc ảnh kèm theo không hợp lệ.",
    );
  if (
    !content ||
    !Array.isArray(content.media) ||
    !Array.isArray(assets) ||
    assets.length > 100 ||
    content.media.length !== assets.length
  )
    throw invalid();
  const decoded = new Map<string, { media: MediaPayload; bytes: Buffer }>();
  for (const media of assets) {
    if (
      !media ||
      typeof media.id !== "string" ||
      typeof media.type !== "string" ||
      typeof media.bytes !== "string" ||
      decoded.has(media.id) ||
      media.bytes.length > Math.ceil(imageByteLimit / 3) * 4 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(media.bytes)
    )
      throw invalid();
    const bytes = Buffer.from(media.bytes, "base64");
    if (
      !bytes.length ||
      bytes.length > imageByteLimit ||
      bytes.toString("base64") !== media.bytes
    )
      throw invalid();
    decoded.set(media.id, { media, bytes });
  }
  const references = new Set<string>();
  for (const ref of content.media) {
    if (
      !ref ||
      typeof ref.id !== "string" ||
      typeof ref.sha256 !== "string" ||
      references.has(ref.id) ||
      sha256(decoded.get(ref.id)?.bytes ?? "") !== ref.sha256
    )
      throw invalid();
    references.add(ref.id);
  }
  const packed = structuredClone(content);
  for (const ref of packed.media) {
    const { media, bytes } = decoded.get(ref.id)!;
    const save = await registerImage(
      query,
      actor,
      sha256(canonicalJson([key, ref.id])),
      bytes,
      media.type,
      onRollback,
    );
    ref.uploadId = save.uploadId;
    ref.sha256 = save.sha256;
  }
  return packed;
}
