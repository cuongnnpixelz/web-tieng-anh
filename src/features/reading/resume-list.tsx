import { ButtonLink } from "@/components/reading-ui";
import { modeLabels, type ResumableSession } from "./contract";
import { resumable } from "./server";

export async function ResumeList({
  testId,
  items: provided,
}: {
  testId?: string;
  items?: ResumableSession[];
}) {
  const items = provided ?? (await resumable(testId).catch(() => []));
  if (!items.length) return null;
  const date = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  });
  return (
    <section className="card stack resume-list" aria-labelledby="resumable-title">
      <h2 id="resumable-title">Bài đang làm</h2>
      {items.map((item) => (
        <article key={item.id} className="resume-item">
          <div className="stack">
          <strong>{item.title}</strong>
          <p>
            {modeLabels[item.mode]} ·{" "}
            {item.parts.map((part) => "Part " + part).join(", ")} ·{" "}
            {item.answered}/{item.total} đã lưu
          </p>
          <p className="muted">
            {item.status === "locked"
              ? "Đã khóa"
              : item.status === "paused"
                ? "Đang tạm dừng"
                : item.deadlineAt
                  ? "Còn khoảng " +
                    Math.max(
                      0,
                      Math.ceil(
                        (Date.parse(item.deadlineAt) - Date.now()) / 60000,
                      ),
                    ) +
                    " phút"
                  : "Không giới hạn"}
            {" · "}
            {item.lastSavedAt
              ? "Lưu lúc " + date.format(new Date(item.lastSavedAt))
              : "Chưa lưu thao tác"}
          </p>
          </div>
          <div>
            <ButtonLink href={"/exam/" + item.id} variant="outline">
              {item.status === "locked"
                ? "Xem phiên đã khóa"
                : "Tiếp tục làm bài"}
            </ButtonLink>
          </div>
        </article>
      ))}
    </section>
  );
}
