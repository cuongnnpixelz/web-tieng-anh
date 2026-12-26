import Link from "next/link";
import { ButtonLink } from "@/components/reading-ui";
import { RepeatActions } from "@/features/reading/result-actions";
import { modeLabels } from "@/features/reading/contract";
import { NotebookEdit, RetryQuestions } from "./actions";
import {
  dateFormat,
  duration,
  errorCauseLabels,
  notebookLabels,
  pct,
  recommendations,
  reviewLabels,
  statusLabels,
  type Activity,
  type Analytics,
  type Attempt,
  type Entry,
  type Filters,
  type NotebookKind,
  type PageData,
} from "./model";

export function LearningNav() {
  return (
    <nav className="actions learning-nav" aria-label="Khu vực học viên">
      <Link href="/dashboard">Tổng quan</Link>
      <Link href="/dashboard/history">Lịch sử</Link>
      <Link href="/dashboard/analytics">Thống kê</Link>
      {Object.entries(notebookLabels).map(([id, label]) => (
        <Link key={id} href={"/dashboard/" + id}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
export function Overview({
  stats,
  goal = true,
}: {
  stats: Analytics;
  goal?: boolean;
}) {
  const cells = [
    ["Bài hoàn thành", stats.attempts],
    ["Câu trong phạm vi", stats.counts.total],
    ["Đã trả lời", stats.answered],
    ["Đúng", stats.counts.correct],
    ["Sai", stats.counts.incorrect],
    ["Bỏ trống", stats.counts.unanswered],
    ["Độ chính xác có trọng số", pct(stats.counts.accuracyPct)],
    ["Thời gian theo phiên", duration(stats.duration_ms)],
  ];
  return (
    <section className="stack">
      <div className="section-title">
        <h2>Tổng quan Reading</h2>
        <p className="muted">
          Bài đã hoàn thành{goal ? " · Full Reading, Mini và Practice" : ""}
        </p>
      </div>
      {!stats.attempts && (
        <p className="notice">
          Chưa có bài hoàn thành trong phạm vi này.{" "}
          <Link href="/reading">Mở kho đề</Link>
        </p>
      )}
      <dl className="learning-metrics">
        {cells.map(([name, value]) => (
          <div className="card" key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {stats.practice_stats && (
        <section className="card stack" aria-label="Thống kê Luyện tập">
          <div className="section-title">
            <h3>Luyện tập (Kiểm tra từng câu)</h3>
            <p className="muted">Tách riêng khỏi năng lực Thi thử</p>
          </div>
          <dl className="learning-metrics">
            <div className="card">
              <dt>Số câu đã kiểm tra</dt>
              <dd>{stats.practice_stats.checked}</dd>
            </div>
            <div className="card">
              <dt>Đúng lần đầu</dt>
              <dd>{stats.practice_stats.correct}</dd>
            </div>
            <div className="card">
              <dt>Sai lần đầu</dt>
              <dd>{stats.practice_stats.incorrect}</dd>
            </div>
            <div className="card">
              <dt>Độ chính xác lần đầu</dt>
              <dd>{pct(stats.practice_stats.accuracyPct)}</dd>
            </div>
            <div className="card">
              <dt>Thời gian luyện tập</dt>
              <dd>{duration(stats.practice_stats.duration_ms)}</dd>
            </div>
          </dl>
        </section>
      )}
      {goal && (
        <section className="card stack">
          <h2>Mục tiêu Reading</h2>
          <p>
            Gần nhất <strong>{stats.latest_score ?? "—"}</strong> · Cao nhất{" "}
            <strong>{stats.best_score ?? "—"}</strong>
            {" · "}Mục tiêu <strong>{stats.goal ?? "—"}</strong>
          </p>
          {stats.goal && stats.latest_score !== null && (
            <>
              <progress
                aria-label="Tiến độ đến mục tiêu Reading"
                max={stats.goal}
                value={Math.min(stats.goal, stats.latest_score)}
              />
              <p>
                {stats.latest_score >= stats.goal
                  ? "Đã đạt mục tiêu."
                  : "Còn " +
                    (stats.goal - stats.latest_score) +
                    " điểm ước tính."}
              </p>
            </>
          )}
          <a className="text-link" href="#reading-goal">
            Chỉnh mục tiêu
          </a>
        </section>
      )}
    </section>
  );
}
export function Recommended({ stats }: { stats: Analytics }) {
  const items = recommendations(stats);
  return (
    items.length > 0 && (
      <section className="card stack">
        <h2>Gợi ý luyện tập</h2>
        <ul className="stack">
          {items.map((item) => (
            <li key={item.text}>
              <Link className="text-link" href={item.href}>
                {item.text}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    )
  );
}
export function Recent({
  recent,
  saved,
  vocabulary,
}: {
  recent: Attempt[];
  saved: Entry[];
  vocabulary: Entry[];
}) {
  return (
    <section className="card stack">
      <h2>Hoạt động gần đây</h2>
      {!recent.length && !saved.length && !vocabulary.length && (
        <p>Chưa có hoạt động học tập.</p>
      )}
      {recent.map((item) => (
        <p key={item.id}>
          <Link className="text-link" href={"/results/" + item.id}>
            {item.title}
          </Link>
          {" · " +
            item.correct +
            "/" +
            item.total +
            " đúng · " +
            modeLabels[item.mode]}
        </p>
      ))}
      {saved.length > 0 && (
        <section className="stack">
          <h3>Câu vừa lưu</h3>
          {saved.map((item) => (
            <p key={item.id} lang="en">
              {item.prompt}
            </p>
          ))}
          <Link className="text-link" href="/dashboard/saved-questions">
            Mở câu đã lưu
          </Link>
        </section>
      )}
      {vocabulary.length > 0 && (
        <section className="stack">
          <h3>Từ vừa lưu</h3>
          <p>{vocabulary.map((item) => item.term).join(" · ")}</p>
          <Link className="text-link" href="/dashboard/vocabulary">
            Mở sổ từ vựng
          </Link>
        </section>
      )}
    </section>
  );
}
type View = "history" | "analytics" | NotebookKind;
export function FilterForm({
  view,
  filters,
  collections = [],
}: {
  view: View;
  filters: Filters;
  collections?: PageData<unknown>["collections"];
}) {
  const hasPart = view !== "analytics";
  return (
    <form className="card learning-filters" method="get">
      {view !== "analytics" && (
        <label>
          Tìm kiếm
          <input name="q" maxLength={80} defaultValue={filters.q} />
        </label>
      )}
      {(view === "history" || view === "analytics") && (
        <label>
          Chế độ
          <select name="mode" defaultValue={filters.mode ?? ""}>
            <option value="">
              {view === "analytics" ? "Full, Mini và Practice" : "Tất cả"}
            </option>
            {Object.entries(modeLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {view === "history" && (
        <label>
          Trạng thái
          <select name="status" defaultValue={filters.status ?? ""}>
            <option value="">Tất cả</option>
            {Object.entries(statusLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {hasPart && (
        <label>
          Part
          <select name="part" defaultValue={filters.part ?? ""}>
            <option value="">Tất cả</option>
            {[5, 6, 7].map((part) => (
              <option key={part}>{part}</option>
            ))}
          </select>
        </label>
      )}
      {!!collections.length && (
        <label>
          Bộ đề
          <select name="collectionId" defaultValue={filters.collectionId ?? ""}>
            <option value="">Tất cả</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Từ ngày
        <input type="date" name="from" defaultValue={filters.from} />
      </label>
      <label>
        Đến ngày
        <input type="date" name="to" defaultValue={filters.to} />
      </label>
      {view === "analytics" ? (
        <label>
          Nhóm thời gian
          <select name="bucket" defaultValue={filters.bucket ?? "week"}>
            <option value="day">Ngày</option>
            <option value="week">Tuần</option>
            <option value="month">Tháng</option>
          </select>
        </label>
      ) : (
        <label>
          Sắp xếp
          <select name="sort" defaultValue={filters.sort ?? "newest"}>
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            {view === "wrong-answers" && (
              <option value="frequency">Sai nhiều nhất</option>
            )}
          </select>
        </label>
      )}
      {view === "wrong-answers" && (
        <>
          <label>
            Tiến độ ôn
            <select name="review" defaultValue={filters.review ?? ""}>
              <option value="">Tất cả</option>
              {Object.entries(reviewLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nguyên nhân sai
            <select name="cause" defaultValue={filters.cause ?? ""}>
              <option value="">Tất cả nguyên nhân</option>
              {Object.entries(errorCauseLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Số lần sai tối thiểu
            <input
              name="minWrong"
              type="number"
              min={1}
              defaultValue={filters.minWrong}
            />
          </label>
          <label className="learning-check">
            <input
              type="checkbox"
              name="flagged"
              value="true"
              defaultChecked={!!filters.flagged}
            />{" "}
            Đã đánh dấu
          </label>
        </>
      )}
      {view === "vocabulary" && (
        <label>
          Trạng thái học
          <select name="studied" defaultValue={filters.studied ?? ""}>
            <option value="">Tất cả</option>
            <option value="true">Đã học</option>
            <option value="false">Chưa học</option>
          </select>
        </label>
      )}
      <div className="actions">
        <button className="button primary">Áp dụng</button>
        <Link className="text-link" href={"/dashboard/" + view}>
          Xóa lọc
        </Link>
      </div>
    </form>
  );
}
function nextLink(view: View, filters: Filters, extra: Filters) {
  return (
    "/dashboard/" +
    view +
    "?" +
    new URLSearchParams(
      Object.entries({ ...filters, ...extra }).map(([key, value]) => [
        key,
        String(value),
      ]),
    )
  );
}
export function History({
  data,
  filters,
}: {
  data: PageData<Attempt>;
  filters: Filters;
}) {
  const items = data.items.slice(0, 20),
    last = items.at(-1);
  return (
    <>
      <FilterForm
        view="history"
        filters={filters}
        collections={data.collections}
      />
      {!items.length && <p className="notice">Không có lượt làm phù hợp.</p>}
      {!!items.length && (
        <div
          className="table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Bảng lịch sử làm bài"
        >
          <table className="learning-table">
            <thead>
              <tr>
                <th>Đề và phiên bản</th>
                <th>Thời gian</th>
                <th>Kết quả</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.title}</strong>
                    <p>
                      {item.collection} · v{item.version_no}
                    </p>
                    <p>
                      {modeLabels[item.mode]} ·{" "}
                      {item.parts.map((p) => "Part " + p).join(", ")}
                    </p>
                    <p>{statusLabels[item.status]}</p>
                  </td>
                  <td>
                    <p>
                      Bắt đầu {dateFormat.format(new Date(item.started_at))}
                    </p>
                    {item.submitted_at && (
                      <p>
                        Nộp {dateFormat.format(new Date(item.submitted_at))}
                      </p>
                    )}
                    {item.completed_at && (
                      <p>
                        Xong {dateFormat.format(new Date(item.completed_at))}
                      </p>
                    )}
                    <p>{duration(item.duration_ms)}</p>
                  </td>
                  <td>
                    {item.total !== null ? (
                      <>
                        <p>
                          {item.correct}/{item.total} đúng · {item.incorrect}{" "}
                          sai · {item.unanswered} bỏ trống
                        </p>
                        <p>{pct((100 * (item.correct ?? 0)) / item.total)}</p>
                        {item.estimated_reading !== null && (
                          <p>Ước tính {item.estimated_reading}/495</p>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <div className="actions">
                      {item.status === "completed" ? (
                        <>
                          <ButtonLink
                            prefetch={false}
                            variant="outline"
                            href={"/results/" + item.id}
                          >
                            Kết quả
                          </ButtonLink>
                          <ButtonLink
                            prefetch={false}
                            variant="outline"
                            href={"/results/" + item.id + "/review"}
                          >
                            Chữa đề
                          </ButtonLink>
                          <RepeatActions
                            id={item.id}
                            canRetryWrong={!!item.incorrect}
                          />
                        </>
                      ) : (
                        <ButtonLink
                          href={
                            (item.status === "locked"
                              ? "/results/"
                              : "/exam/") + item.id
                          }
                        >
                          {item.status === "locked"
                            ? "Xem trạng thái"
                            : "Tiếp tục"}
                        </ButtonLink>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {last && data.items.length > 20 && (
        <Link
          className="text-link"
          href={nextLink("history", filters, {
            cursorAt: last.started_at,
            cursorId: last.id,
          })}
        >
          Trang tiếp →
        </Link>
      )}
    </>
  );
}
function Trend({
  title,
  unit,
  items,
  value,
  max,
}: {
  title: string;
  unit: string;
  items: Activity[];
  value: (point: Activity) => number | null;
  max: number;
}) {
  const points = items
    .slice(-24)
    .map((item) => ({ date: item.bucket, value: value(item) }))
    .filter((item) => item.value !== null) as { date: string; value: number }[];
  const start = Date.parse(points[0]?.date),
    span = Date.parse(points.at(-1)?.date ?? "") - start;
  return (
    <section className="card stack">
      <h3>{title}</h3>
      {points.length < 2 ? (
        <p>Chưa đủ hai mốc dữ liệu để vẽ xu hướng.</p>
      ) : (
        <>
          <p>
            {points[0].date} → {points.at(-1)?.date} · {unit}
          </p>
          <svg
            className="learning-chart"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              vectorEffect="non-scaling-stroke"
              points={points
                .map(
                  (point) =>
                    ((Date.parse(point.date) - start) * 100) / span +
                    "," +
                    (100 - (point.value * 100) / max),
                )
                .join(" ")}
            />
          </svg>
          <details>
            <summary>Dữ liệu biểu đồ</summary>
            <dl className="stack">
              {points.map((p) => (
                <div key={p.date}>
                  <dt>{p.date}</dt>
                  <dd>
                    {p.value.toFixed(1)} {unit}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
    </section>
  );
}
export function AnalyticsPanel({
  stats,
  filters,
}: {
  stats: Analytics;
  filters: Filters;
}) {
  const bucket = filters.bucket ?? "week";
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  const complete = stats.activity
    .filter((row) => {
      const end = new Date(row.bucket + "T00:00:00Z");
      if (bucket === "month") end.setUTCMonth(end.getUTCMonth() + 1);
      else end.setUTCDate(end.getUTCDate() + (bucket === "week" ? 7 : 1));
      return (
        end.toISOString().slice(0, 10) <= today &&
        row.counts.total >= 15 &&
        (!filters.from || row.bucket >= String(filters.from)) &&
        (!filters.to || end.toISOString().slice(0, 10) <= String(filters.to))
      );
    })
    .slice(-2);
  return (
    <>
      <FilterForm view="analytics" filters={filters} />
      <Overview stats={stats} goal={false} />
      <section className="card stack">
        <h2>Hiệu suất theo Part</h2>
        <p>
          Trung bình theo lượt {pct(stats.average)} · Cao nhất {pct(stats.best)}
        </p>
        {[5, 6, 7].map((part) => {
          const row = stats.parts.find((item) => item.part === part);
          return (
            <div className="stack" key={part}>
              <h3>Part {part}</h3>
              {row ? (
                <>
                  <meter
                    aria-label={"Độ chính xác Part " + part}
                    max={100}
                    value={row.counts.accuracyPct ?? 0}
                  />
                  <p>
                    {pct(row.counts.accuracyPct)} · {row.attempts} lượt ·{" "}
                    {row.counts.total} câu · {row.counts.correct} đúng ·{" "}
                    {row.counts.incorrect} sai · {row.counts.unanswered} bỏ
                    trống
                  </p>
                  <p>Lượt gần nhất {pct(row.latest)}</p>
                </>
              ) : (
                <p>Chưa có dữ liệu.</p>
              )}
            </div>
          );
        })}
      </section>
      <Trend
        title="Điểm Reading ước tính trung bình theo kỳ"
        unit="điểm / 495"
        items={stats.activity}
        max={495}
        value={(item) => item.estimate}
      />
      <Trend
        title="Độ chính xác toàn bộ câu theo kỳ"
        unit="%"
        items={stats.activity}
        max={100}
        value={(item) => item.counts.accuracyPct}
      />
      {[5, 6, 7].map((part) => (
        <Trend
          key={part}
          title={"Độ chính xác Part " + part}
          unit="%"
          items={stats.activity}
          max={100}
          value={(item) =>
            item.parts.find((p) => p.part === part)?.accuracy ?? null
          }
        />
      ))}
      <section className="card stack">
        <h2>Hoạt động học tập</h2>
        {complete.length === 2 && (
          <p>
            Hai kỳ đã kết thúc có ít nhất 15 câu mỗi kỳ · {complete[0].bucket}{" "}
            {pct(complete[0].counts.accuracyPct)} → {complete[1].bucket}{" "}
            {pct(complete[1].counts.accuracyPct)}.
          </p>
        )}
        {stats.activity.length ? (
          <div className="table-scroll" tabIndex={0}>
            <table className="learning-table">
              <thead>
                <tr>
                  <th>Mốc</th>
                  <th>Bài</th>
                  <th>Câu</th>
                  <th>Thời gian theo phiên</th>
                </tr>
              </thead>
              <tbody>
                {stats.activity
                  .slice(-12)
                  .reverse()
                  .map((item) => (
                    <tr key={item.bucket}>
                      <td>{item.bucket}</td>
                      <td>{item.attempts}</td>
                      <td>{item.counts.total}</td>
                      <td>{duration(item.duration_ms)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Chưa có hoạt động để tổng hợp.</p>
        )}
      </section>
    </>
  );
}
function EntryCard({ item, view }: { item: Entry; view: NotebookKind }) {
  return (
    <article className="card stack">
      <div className="section-title">
        <h3 lang="en">{item.term ?? item.prompt}</h3>
        <p>
          Part {item.part} · v{item.version_no}
        </p>
      </div>
      <p className="muted">
        {item.title} · {item.collection}
      </p>
      {item.review_status && (
        <p>
          {reviewLabels[item.review_status]} · {item.occurrence_count} lần sai
          {item.error_cause && (
            <>
              {" · "}
              <span className="error-cause-tag">
                {errorCauseLabels[item.error_cause]}
              </span>
            </>
          )}
          {item.flagged ? " · Đã đánh dấu" : ""}
          {item.selected_option
            ? " · Đã chọn " + "ABCD"[item.selected_option - 1]
            : ""}
        </p>
      )}
      {item.first_at && item.last_at && (
        <p className="muted">
          Sai lần đầu {dateFormat.format(new Date(item.first_at))} · Lần cuối{" "}
          {dateFormat.format(new Date(item.last_at))}
        </p>
      )}
      {item.term && (
        <>
          <p>
            {item.meaning ?? "Chưa có nghĩa tiếng Việt."}
            {item.part_of_speech ? " · " + item.part_of_speech : ""}
          </p>
          {item.example && <p lang="en">{item.example}</p>}
          {item.context && <p>{item.context}</p>}
          <p>
            Ngữ cảnh câu hỏi · <span lang="en">{item.prompt}</span>
          </p>
        </>
      )}
      {item.saved_at && (
        <p className="muted">{dateFormat.format(new Date(item.saved_at))}</p>
      )}
      {item.source_result_id && (
        <Link
          prefetch={false}
          className="text-link"
          href={
            "/results/" +
            item.source_result_id +
            "/review?question=" +
            (item.question_id ?? item.id)
          }
        >
          Xem câu trong bài gốc
        </Link>
      )}
      {view !== "wrong-answers" && (
        <NotebookEdit entry={item} vocabulary={view === "vocabulary"} />
      )}
    </article>
  );
}
export function Notebook({
  view,
  data,
  filters,
}: {
  view: NotebookKind;
  data: PageData<Entry>;
  filters: Filters;
}) {
  const items = data.items.slice(0, 20);
  const versions = Map.groupBy(items, (item) => item.version_id);
  const subset = Object.fromEntries(
    Object.entries(filters).filter(([key]) =>
      [
        "part",
        "review",
        "cause",
        "minWrong",
        "q",
        "from",
        "to",
        "flagged",
        "collectionId",
      ].includes(key),
    ),
  );
  return (
    <>
      <FilterForm
        view={view}
        filters={filters}
        collections={data.collections}
      />
      {!items.length && (
        <p className="notice">
          Chưa có mục phù hợp. Bạn có thể mở kết quả để chữa đề và lưu nội dung.
        </p>
      )}
      {view === "wrong-answers" &&
        [...versions].map(([version, list]) => (
          <section className="card stack" key={version}>
            <h2>
              {list[0].title} · v{list[0].version_no}
            </h2>
            <RetryQuestions versionId={version} items={list} filters={subset} />
          </section>
        ))}
      {items.map((item) => (
        <EntryCard
          key={item.version_id + "/" + item.id}
          view={view}
          item={item}
        />
      ))}
      <div className="actions">
        {Number(filters.offset ?? 0) > 0 && (
          <Link
            className="text-link"
            href={nextLink(view, filters, {
              offset: Math.max(0, Number(filters.offset) - 20),
            })}
          >
            ← Trang trước
          </Link>
        )}
        {data.items.length > 20 && (
          <Link
            className="text-link"
            href={nextLink(view, filters, {
              offset: Number(filters.offset ?? 0) + 20,
            })}
          >
            Trang tiếp →
          </Link>
        )}
      </div>
    </>
  );
}
