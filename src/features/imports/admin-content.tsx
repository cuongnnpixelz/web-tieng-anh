"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ContentPackage, Issue } from "./content-contract";
import { ContentEditor, newPackage } from "./content-editor";
import { StructuredContent } from "@/features/reading/structured-content";
import { readingNumber } from "@/features/reading/question-number";
import type { ContentPreview, VersionSummary } from "./content-service";

type Collection = { id: string; title: string };
type Test = { id: string; slug: string; collectionId: string };
type ImportReport = {
  id: string;
  status: string;
  issues: Issue[];
  repairable?: boolean;
};
const api = "/api/v1/admin";
const xlsx =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const statuses: Record<VersionSummary["status"], string> = {
  draft: "Bản nháp",
  validating: "Đang kiểm tra",
  ready: "Sẵn sàng",
  published: "Đã xuất bản",
  archived: "Đã lưu trữ",
};

async function request<T>(
  path: string,
  body?: BodyInit,
  type = "application/json",
  key?: string,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    const csrf = await fetch("/api/v1/exam-sessions/csrf", {
      cache: "no-store",
    });
    if (!csrf.ok) throw new Error("Xác thực local chưa sẵn sàng.");
    headers["X-CSRF-Token"] = (await csrf.json()).csrfToken;
    headers["Content-Type"] = type;
    headers["Idempotency-Key"] = key ?? crypto.randomUUID();
  }
  const response = await fetch(api + path, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "Chưa xử lý được yêu cầu.");
  return data as T;
}

export function AdminContent({
  editVersion,
  editQuestion,
}: { editVersion?: string; editQuestion?: number } = {}) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [testId, setTestId] = useState("");
  const [version, setVersion] = useState<VersionSummary>();
  const [file, setFile] = useState<File>();
  const [image, setImage] = useState<File>();
  const [asset, setAsset] = useState<{ uploadId: string; sha256: string }>();
  const [report, setReport] = useState<ImportReport>();
  const [check, setCheck] = useState<Issue[]>();
  const [preview, setPreview] = useState<ContentPreview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<ContentPackage>();
  const [editorOrdinal, setEditorOrdinal] = useState(editQuestion);
  const [editorKey, setEditorKey] = useState(0);
  const [assets, setAssets] = useState<
    { uploadId: string; sha256: string; referenceCount: number }[]
  >([]);
  const [corrections, setCorrections] = useState<
    { id: string; description: string; versionId: string; ordinal: number }[]
  >([]);
  const [notice, setNotice] = useState("");
  const [conversionSource, setConversionSource] = useState("");
  const [conversionPoints, setConversionPoints] = useState("");
  const summary = useRef<HTMLHeadingElement>(null);
  const fileRequest = useRef("");
  const publishRequest = useRef("");

  async function loadCatalog() {
    const [groups, inventory, media, queue] = await Promise.all([
      request<{ items: Collection[] }>("/collections"),
      request<{ items: Test[] }>("/tests"),
      request<{ items: typeof assets }>("/media"),
      request<{ items: typeof corrections }>("/corrections"),
    ]);
    setCollections(groups.items);
    setTests(inventory.items);
    setAssets(media.items);
    setCorrections(queue.items);
  }
  useEffect(() => {
    loadCatalog().catch((failure: Error) => setError(failure.message));
  }, []);
  useEffect(() => {
    if (!editVersion) return;
    request<ContentPackage>("/versions/" + editVersion + "/source")
      .then(async (payload) => {
        const inventory = await request<{ items: Test[] }>("/tests");
        const found = inventory.items.find((t) => t.slug === payload.test.slug);
        if (!found) throw new Error("Không tìm thấy đề để sửa.");
        const { items } = await request<{ items: VersionSummary[] }>(
          "/tests/" + found.id + "/versions",
        );
        const source = items.find((v) => v.id === editVersion);
        if (!source) throw new Error("Không tìm thấy phiên bản.");
        const current =
          source.status === "archived"
            ? items.find((v) => v.status === "published")
            : source;
        payload.version = current
          ? {
              id: current.id,
              revision: current.revision,
              mode: current.status === "published" ? "supersede" : "replace",
            }
          : undefined;
        setTestId(found.id);
        setVersions(items);
        setEditor(payload);
      })
      .catch((failure: Error) => setError(failure.message));
  }, [editVersion]);
  async function loadVersions(id: string) {
    setVersions(
      id
        ? (
            await request<{ items: VersionSummary[] }>(
              "/tests/" + id + "/versions",
            )
          ).items
        : [],
    );
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Chưa xử lý được yêu cầu.",
      );
    } finally {
      setBusy(false);
    }
  }
  function select(versionValue?: VersionSummary) {
    setVersion(versionValue);
    setCheck(undefined);
    setPreview(undefined);
    publishRequest.current = "";
  }
  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const target = testId ? "?testId=" + testId : "";
    void run(async () => {
      setReport(undefined);
      select();
      fileRequest.current ||= crypto.randomUUID();
      const result = await request<ImportReport>(
        "/imports" + target,
        file,
        file.name.toLowerCase().endsWith(".xlsx") ? xlsx : "application/json",
        fileRequest.current,
      );
      setReport(result);
      if (result.status === "invalid")
        setTimeout(() => summary.current?.focus(), 0);
    });
  }
  const issues = check ?? report?.issues;
  const versionPath = version ? "/versions/" + version.id : "";
  function edit(v: VersionSummary, duplicate = false) {
    void run(async () => {
      const content = await request<ContentPackage>(
        "/versions/" + v.id + "/source",
      );
      if (duplicate) {
        setTestId("");
        setVersions([]);
        content.test.title += " (bản sao)";
        content.test.slug =
          (content.test.slug ?? "reading") +
          "-copy-" +
          crypto.randomUUID().slice(0, 8);
      } else {
        const base =
          v.status === "archived"
            ? versions.find((item) => item.status === "published")
            : v;
        if (base)
          content.version = {
            id: base.id,
            revision: base.revision,
            mode: base.status === "published" ? "supersede" : "replace",
          };
      }
      setEditorKey((key) => key + 1);
      setEditorOrdinal(undefined);
      setEditor(content);
    });
  }
  return (
    <div className="section-space admin-workspace">
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <div className="actions admin-shortcuts">
        <button
          className="button primary"
          onClick={() => {
            setEditor(newPackage());
            setEditorKey((k) => k + 1);
            setEditorOrdinal(undefined);
            setTestId("");
            setVersions([]);
            setReport(undefined);
            select();
          }}
        >
          Tạo đề mới
        </button>
        <a className="text-link" href="#import-reading">
          Nhập dữ liệu
        </a>
        <a className="text-link" href="#reading-images">
          Ảnh
        </a>
      </div>
      {corrections.length > 0 && (
        <section className="card stack">
          <h2>Câu cần sửa</h2>
          {corrections.map((note) => (
            <p key={note.id}>
              <a
                className="text-link"
                href={
                  "/admin?version=" +
                  note.versionId +
                  "&question=" +
                  note.ordinal
                }
              >
                Câu {readingNumber(note.ordinal)}
              </a>{" "}
              · {note.description}
            </p>
          ))}
        </section>
      )}
      <section className="card stack">
        <h2>Kho đề Reading</h2>
        <label>
          Đề đích
          <select
            value={testId}
            disabled={busy}
            onChange={(event) => {
              const id = event.currentTarget.value;
              setTestId(id);
              fileRequest.current = crypto.randomUUID();
              setReport(undefined);
              select();
              void run(() => loadVersions(id));
            }}
          >
            <option value="">Dùng bộ đề và mã trong gói nhập</option>
            {collections.map((collection) => (
              <optgroup key={collection.id} label={collection.title}>
                {tests
                  .filter((test) => test.collectionId === collection.id)
                  .map((test) => (
                    <option key={test.id} value={test.id}>
                      {test.slug}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {versions.length > 0 && (
          <ul>
            {versions.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="button outline"
                  disabled={busy}
                  onClick={() => {
                    setReport(undefined);
                    select(item);
                  }}
                >
                  V{item.versionNo} · {item.title} · {statuses[item.status]}
                </button>
              </li>
            ))}
          </ul>
        )}
        <details>
          <summary>Tạo hoặc cập nhật bộ đề</summary>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void run(async () => {
                await request(
                  "/collections",
                  JSON.stringify({
                    slug: data.get("slug"),
                    title: data.get("title"),
                    description: data.get("description"),
                  }),
                );
                await loadCatalog();
                setNotice("Đã lưu bộ đề.");
              });
            }}
          >
            <label>
              Mã bộ đề{" "}
              <input name="slug" placeholder="reading-ca-nhan" required />
            </label>
            <label>
              Tên bộ đề <input name="title" required />
            </label>
            <label>
              Mô tả <input name="description" />
            </label>
            <button className="button outline" disabled={busy}>
              Lưu bộ đề
            </button>
          </form>
        </details>
      </section>
      {editor && (
        <ContentEditor
          key={editorKey}
          value={editor}
          busy={busy}
          assets={assets}
          initialQuestion={editorOrdinal}
          fixedTarget={Boolean(testId)}
          change={(update) =>
            setEditor((current) => {
              if (!current) return current;
              const copy = structuredClone(current);
              update(copy);
              return copy;
            })
          }
          onSave={() =>
            void run(async () => {
              const target = testId ? "?testId=" + testId : "";
              const original = structuredClone(editor);
              const mediaIds = new Set(
                original.passages.flatMap((p) =>
                  p.blocks.flatMap((b) =>
                    b.kind === "image" ? [b.mediaId] : [],
                  ),
                ),
              );
              original.media = original.media.filter((m) => mediaIds.has(m.id));
              const staged = await request<ImportReport>(
                "/imports" + target,
                JSON.stringify(original),
              );
              setReport(staged);
              select();
              setTimeout(
                () => document.getElementById("report-title")?.focus(),
                0,
              );
            })
          }
        />
      )}
      <section className="card stack admin-import" id="import-reading">
        <h2>Nhập gói Reading</h2>
        <div className="actions">
          {[
            ["part5.xlsx", "Mẫu Part 5"],
            ["part6.xlsx", "Mẫu Part 6"],
            ["part7.xlsx", "Mẫu Part 7"],
            ["full-reading.xlsx", "Mẫu Full Reading"],
            ["reading-import-example.json", "Mẫu JSON"],
          ].map(([file, label]) => (
            <a
              className="text-link"
              key={file}
              href={api + "/templates?file=" + file}
              download
            >
              {label}
            </a>
          ))}
        </div>
        <form className="stack" onSubmit={upload}>
          <label>
            Tệp Excel hoặc JSON
            <input
              type="file"
              accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              required
              onChange={(event) => {
                setFile(event.currentTarget.files?.[0]);
                fileRequest.current = crypto.randomUUID();
              }}
            />
          </label>
          <button
            type="submit"
            className="button primary"
            disabled={busy || !file}
          >
            Tải tệp và kiểm tra
          </button>
        </form>
        {issues && (
          <section aria-labelledby="report-title">
            <h3 ref={summary} tabIndex={-1} id="report-title">
              Báo cáo kiểm tra
            </h3>
            <p role="status">
              {issues.filter((issue) => issue.severity === "error").length} lỗi
              · {issues.filter((issue) => issue.severity === "warning").length}{" "}
              cảnh báo
            </p>
            {issues.length > 0 && (
              <details
                open={issues.some((issue) => issue.severity === "error")}
              >
                <summary>Chi tiết theo trường</summary>
                <ul>
                  {issues.map((issue, index) => (
                    <li key={index}>
                      <strong>
                        {issue.severity === "error" ? "Lỗi" : "Cảnh báo"}
                      </strong>{" "}
                      <code>{issue.fieldPath || "/"}</code> · {issue.message}{" "}
                      {issue.suggestedFix}
                      {editor && /^\/questions\/\d+/.test(issue.fieldPath) && (
                        <button
                          className="button outline"
                          onClick={() => {
                            setEditorOrdinal(
                              editor.questions[
                                Number(issue.fieldPath.split("/")[2])
                              ]?.ordinal,
                            );
                            setEditorKey((key) => key + 1);
                            document
                              .querySelector('[aria-label="Soạn đề"]')
                              ?.scrollIntoView();
                          }}
                        >
                          Sửa câu này
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
        {report && report.status !== "invalid" && !version && (
          <div className="actions">
            <button
              className="button outline"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  setEditor(
                    await request<ContentPackage>(
                      "/imports/" + report.id + "/source",
                    ),
                  );
                  setEditorOrdinal(undefined);
                  setEditorKey((key) => key + 1);
                })
              }
            >
              Chỉnh sửa gói nhập
            </button>
            <button
              type="button"
              className="button outline"
              disabled={busy}
              onClick={() =>
                void run(async () =>
                  setPreview(
                    await request<ContentPreview>(
                      "/imports/" + report.id + "/preview",
                    ),
                  ),
                )
              }
            >
              Xem trước
            </button>
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const result = await request<VersionSummary>(
                    "/imports/" + report.id + "/draft",
                    "{}",
                  );
                  setVersion(result);
                  setTestId(result.testId);
                  await Promise.all([
                    loadCatalog(),
                    loadVersions(result.testId),
                  ]);
                })
              }
            >
              Lưu bản nháp
            </button>
          </div>
        )}
        {report?.status === "invalid" && report.repairable && (
          <button
            className="button outline"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setEditor(
                  await request<ContentPackage>(
                    "/imports/" + report.id + "/source",
                  ),
                );
                setEditorOrdinal(undefined);
                setEditorKey((key) => key + 1);
              })
            }
          >
            Mở workbook trong trình soạn
          </button>
        )}
        {version && (
          <section className="stack" aria-label="Phiên bản đề">
            <p role="status">
              {version.title} · V{version.versionNo} · revision{" "}
              {version.revision} · {statuses[version.status]}
            </p>
            <div className="actions">
              <button
                className="button outline"
                disabled={busy}
                onClick={() => edit(version)}
              >
                Mở trình soạn
              </button>
              <button
                className="button outline"
                disabled={busy}
                onClick={() => edit(version, true)}
              >
                Nhân bản đề
              </button>
              <a
                className="text-link"
                href={api + versionPath + "/export"}
                download
              >
                Xuất JSON
              </a>
              <a
                className="text-link"
                href={api + versionPath + "/export?media=1"}
                download
              >
                Xuất JSON kèm ảnh
              </a>
              {version.status === "published" && (
                <button
                  className="button outline"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await request(
                        versionPath + "/archive",
                        JSON.stringify({ revision: version.revision }),
                      );
                      setVersion({ ...version, status: "archived" });
                      await loadVersions(version.testId);
                    })
                  }
                >
                  Lưu trữ phiên bản
                </button>
              )}
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() =>
                  void run(async () =>
                    setPreview(
                      await request<ContentPreview>(versionPath + "/preview"),
                    ),
                  )
                }
              >
                Xem trước phiên bản
              </button>
              {version.status === "draft" && (
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const result = await request<{
                        version: VersionSummary;
                        issues: Issue[];
                      }>(
                        versionPath + "/validate",
                        JSON.stringify({ revision: version.revision }),
                      );
                      setVersion(result.version);
                      setCheck(result.issues);
                      await loadVersions(version.testId);
                    })
                  }
                >
                  Xác thực bản nháp
                </button>
              )}
              {version.status === "ready" && (
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      publishRequest.current ||= crypto.randomUUID();
                      setVersion(
                        await request<VersionSummary>(
                          versionPath + "/publish",
                          JSON.stringify({ revision: version.revision }),
                          "application/json",
                          publishRequest.current,
                        ),
                      );
                      await loadVersions(version.testId);
                    })
                  }
                >
                  Xuất bản
                </button>
              )}
            </div>
          </section>
        )}
        {testId && (
          <details>
            <summary>Nhập bảng quy đổi Reading</summary>
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  const points = conversionPoints
                    .trim()
                    .split(/[\s,;]+/)
                    .map(Number);
                  await request(
                    "/tests/" + testId + "/conversion",
                    JSON.stringify({ source: conversionSource, points }),
                  );
                  setNotice("Đã phê duyệt bảng quy đổi cho các lần nộp sau.");
                });
              }}
            >
              <label>
                Nguồn bảng{" "}
                <input
                  value={conversionSource}
                  onChange={(e) => setConversionSource(e.currentTarget.value)}
                  required
                />
              </label>
              <label>
                101 mốc raw 0–100 (theo thứ tự){" "}
                <textarea
                  required
                  value={conversionPoints}
                  onChange={(e) => setConversionPoints(e.currentTarget.value)}
                />
              </label>
              <button className="button outline" disabled={busy}>
                Kiểm tra và phê duyệt
              </button>
            </form>
          </details>
        )}
      </section>
      {preview && (
        <section className="card stack" aria-label="Nội dung xem trước">
          <h2>{preview.title}</h2>
          {preview.passages.map((passage) => (
            <details key={passage.id}>
              <summary>{passage.title}</summary>
              <StructuredContent blocks={passage.blocks} admin />
            </details>
          ))}
          <ol>
            {preview.questions.map((question) => (
              <li key={question.id}>
                {question.prompt}
                <ol type="A">
                  {question.options.map((option) => (
                    <li key={option.ordinal}>{option.body}</li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="card stack" id="reading-images">
        <h2>Ảnh Reading</h2>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (image)
              void run(async () => {
                setAsset(await request("/uploads", image, image.type));
                await loadCatalog();
              });
          }}
        >
          <label>
            Tệp ảnh
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              required
              onChange={(event) => setImage(event.currentTarget.files?.[0])}
            />
          </label>
          <button
            type="submit"
            className="button primary"
            disabled={busy || !image}
          >
            Lưu ảnh
          </button>
        </form>
        {asset && (
          <p role="status">Đã lưu ảnh. Bạn có thể chọn ảnh trong trình soạn.</p>
        )}
        {assets.length > 0 && (
          <ul>
            {assets.map((entry, index) => (
              <li key={entry.uploadId}>
                <a
                  className="text-link"
                  href={api + "/media/" + entry.uploadId}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ảnh {index + 1}
                </a>{" "}
                · {entry.referenceCount} phiên bản sử dụng
                {entry.referenceCount === 0 && (
                  <button
                    className="button outline"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Xóa ảnh chưa sử dụng này?"))
                        void run(async () => {
                          await request(
                            "/media/" + entry.uploadId + "/remove",
                            "{}",
                          );
                          await loadCatalog();
                          setNotice("Đã xóa ảnh.");
                        });
                    }}
                  >
                    Xóa ảnh
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
