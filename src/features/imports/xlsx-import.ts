import { fromBuffer, type ZipFile } from "yauzl";
import readWorkbook, { type CellValue } from "read-excel-file/node";
import type { Block, ContentPackage, Issue, Part } from "./content-contract";

const archiveLimit = 12 * 1024 * 1024;
export const workbookType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const workbookLimit = 2 * 1024 * 1024;
function checkWorkbook(bytes: Buffer) {
  return new Promise<void>((resolve, reject) => {
    fromBuffer(
      bytes,
      { lazyEntries: true, validateEntrySizes: true },
      (error, archive?: ZipFile) => {
        if (error || !archive) {
          reject(Error("Không mở được workbook XLSX."));
          return;
        }
        const fail = (reason: string) => {
          archive.close();
          reject(Error(reason));
        };
        if (archive.entryCount > 80) {
          fail("Workbook có quá nhiều tệp nội bộ.");
          return;
        }
        let total = 0;
        const names = new Set<string>();
        archive.on("error", reject);
        archive.on("end", resolve);
        archive.on("entry", (entry) => {
          const name = entry.fileName;
          if (
            names.has(name) ||
            /vbaProject|externallinks|embeddings|activex/i.test(name) ||
            entry.isEncrypted()
          ) {
            fail(
              "Workbook chứa macro, dữ liệu nhúng, liên kết ngoài hoặc mục trùng.",
            );
            return;
          }
          names.add(name);
          total += entry.uncompressedSize;
          if (
            total > archiveLimit ||
            entry.uncompressedSize > 4 * 1024 * 1024
          ) {
            fail("Workbook vượt giới hạn dữ liệu sau khi giải nén.");
            return;
          }
          if (!/\.(xml|rels)$/i.test(name)) {
            archive.readEntry();
            return;
          }
          archive.openReadStream(entry, (issue, stream) => {
            if (issue || !stream) {
              fail("Không đọc được dữ liệu XLSX.");
              return;
            }
            const chunks: Buffer[] = [];
            let read = 0;
            stream.on("data", (chunk: Buffer) => {
              read += chunk.length;
              if (read > entry.uncompressedSize) {
                stream.destroy();
                fail("Kích thước giải nén không hợp lệ.");
                return;
              }
              chunks.push(chunk);
            });
            stream.on("error", reject);
            stream.on("end", () => {
              const xml = Buffer.concat(chunks).toString("utf8");
              if (
                /<!DOCTYPE|<!ENTITY|TargetMode\s*=\s*["']External|<(?:[\w-]+:)?f(?:\s|>|\/)/i.test(
                  xml,
                )
              ) {
                fail(
                  "Workbook chỉ hỗ trợ dữ liệu thuần. Hãy bỏ công thức và liên kết ngoài.",
                );
                return;
              }
              if (
                /\/worksheets\//.test(name) &&
                [...xml.matchAll(/\br="([A-Z]+)(\d+)"/g)].some(
                  (m) => m[1].length > 2 || Number(m[2]) > 300,
                )
              ) {
                fail("Worksheet vượt giới hạn 300 dòng hoặc 702 cột.");
                return;
              }
              archive.readEntry();
            });
          });
        });
        archive.readEntry();
      },
    );
  });
}
type Cells = (CellValue | null)[][];
const str = (c: CellValue | null | undefined) =>
  c === null || c === undefined ? "" : String(c).trim().normalize("NFC");
function rows(data: Cells, key: string, sheet: string) {
  const header = data.findIndex((row) => row.some((cell) => str(cell) === key));
  if (header < 0) throw Error(sheet + " · thiếu cột " + key + ".");
  const names = data[header].map(str);
  return data
    .slice(header + 1)
    .map((row, i) => ({
      line: i + header + 2,
      get: (name: string) => str(row[names.indexOf(name)]),
      nonempty: row.some((cell) => str(cell) !== ""),
    }))
    .filter((row) => row.nonempty);
}
export async function parseWorkbook(bytes: Buffer) {
  if (bytes.length > workbookLimit) throw Error("Workbook lớn hơn 2 MiB.");
  await checkWorkbook(bytes);
  const data = await readWorkbook(bytes);
  const sheet = (name: string) =>
    data.find((item) => item.sheet === name)?.data;
  const meta = new Map(
    rows(sheet("ThongTin") ?? [], "Truong", "ThongTin").map((row) => [
      row.get("Truong"),
      row.get("GiaTri"),
    ]),
  );
  const title = meta.get("TieuDe") ?? "";
  const slug = meta.get("MaDe") ?? "";
  const full = meta.get("Loai") === "full_reading";
  const payload: ContentPackage = {
    schemaVersion: 1,
    collection: {
      slug: meta.get("MaBo") ?? "",
      title: meta.get("TenBo") ?? "",
    },
    test: {
      slug,
      title,
      isDemo: meta.get("DEMO") === "1",
      ...(meta.get("NamDeThi") ? { examYear: Number(meta.get("NamDeThi")) } : {}),
      kind: full ? "full_reading" : "practice_set",
      accessTier: "account",
      ...(full ? { durationMinutes: 75 } : {}),
    },
    groups: [],
    passages: [],
    questions: [],
    media: [],
    miniPresets: [],
  };
  const positions = new Map<string, string>();
  const questionRows = rows(sheet("CauHoi") ?? [], "ID", "CauHoi");
  for (const r of questionRows) {
    const part = Number(r.get("Part")) as Part;
    const groupId = r.get("Nhom");
    if (groupId && !payload.groups.some((g) => g.id === groupId))
      payload.groups.push({
        id: groupId,
        part: part as 6 | 7,
        order: payload.groups.filter((g) => g.part === part).length + 1,
      });
    const location = "CauHoi · dòng " + r.line;
    const path = "/questions/" + payload.questions.length;
    positions.set(path, location);
    for (const [field, column] of Object.entries({
      id: "ID",
      part: "Part",
      ordinal: "STT",
      prompt: "CauHoi",
      correctOption: "DapAn",
      groupId: "Nhom",
    }))
      positions.set(path + "/" + field, location + " · cột " + column);
    payload.questions.push({
      id: r.get("ID"),
      part,
      ordinal: Number(r.get("STT")),
      prompt: r.get("CauHoi"),
      ...(groupId ? { groupId } : {}),
      correctOption:
        ["A", "B", "C", "D"].indexOf(r.get("DapAn").toUpperCase()) + 1,
      options: ["A", "B", "C", "D"].map((c, i) => ({
        ordinal: i + 1,
        body: r.get(c),
        explanation: r.get("GiaiThich" + c) || undefined,
      })),
      explanation: r.get("LoiGiai") || undefined,
      translationVi: r.get("Dich") || undefined,
      grammar: r.get("NguPhap") || undefined,
      vocabulary: r.get("TuVung")
        ? [{ term: r.get("TuVung"), meaningVi: r.get("Nghia") || undefined }]
        : undefined,
    });
    for (const [i, c] of ["A", "B", "C", "D"].entries())
      positions.set(path + "/options/" + i + "/body", location + " · cột " + c);
  }
  const passages = sheet("DoanVan");
  if (passages)
    for (const r of rows(passages, "ID", "DoanVan")) {
      const content = r.get("NoiDung");
      const blocks: Block[] = content
        .split(/(\[[A-Za-z0-9][A-Za-z0-9_-]*\])/)
        .filter(Boolean)
        .map((chunk, index) => {
          const marker = /^\[(.+)\]$/.exec(chunk);
          return marker
            ? { id: "b" + (index + 1), kind: "blank", questionId: marker[1] }
            : { id: "b" + (index + 1), kind: "text", text: chunk };
        });
      positions.set(
        "/passages/" + payload.passages.length,
        "DoanVan · dòng " + r.line + " · cột NoiDung",
      );
      payload.passages.push({
        id: r.get("ID"),
        groupId: r.get("Nhom"),
        order: Number(r.get("ThuTu")),
        title: r.get("TieuDe"),
        kind: (r.get("Loai") ||
          "text") as ContentPackage["passages"][number]["kind"],
        blocks,
        ...(r.get("Dich")
          ? {
              translationVi: [{ kind: "text", id: "vi1", text: r.get("Dich") }],
            }
          : {}),
      });
    }
  return {
    payload,
    locate: (issue: Issue) => {
      const path = issue.fieldPath.split("/");
      for (let i = path.length; i > 1; i--) {
        const address = positions.get(path.slice(0, i).join("/"));
        if (address)
          return { ...issue, message: address + " · " + issue.message };
      }
      return issue;
    },
  };
}
