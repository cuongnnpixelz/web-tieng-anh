import Link from "next/link";
import { Button, ButtonLink, StateCard } from "@/components/reading-ui";
import {
  catalogCollections,
  catalogTests,
  catalogYears,
  readFilters,
} from "@/features/reading/catalog";
import { TestCard } from "@/features/reading/test-card";
import { readingParts } from "@/features/reading/contract";
import { ResumeList } from "@/features/reading/resume-list";

export const metadata = { title: "Kho đề Reading" };
export const dynamic = "force-dynamic";

export default async function Library({ searchParams }: PageProps<"/reading">) {
  const search = await searchParams;
  const filters = readFilters(search);
  const cursor = search.cursor;
  const data = await Promise.all([
    catalogCollections(),
    catalogTests(filters, cursor),
    catalogYears(),
  ]).catch(() => null);
  const href = (params: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params))
      if (value !== undefined && value !== "") query.set(key, String(value));
    return "/reading" + (query.size ? "?" + query.toString() : "");
  };
  const [collections, page, years] = data ?? [[], undefined, []];
  const progress = new Map(
    page?.progress.map((entry) => [entry.test_id, entry]),
  );
  return (
    <div className="section-space library-layout">
      <header className="library-heading stack">
        <h1>Kho đề Reading</h1>
        {years.length > 0 && (
          <nav className="library-parts" aria-label="Đề thi theo năm">
            <Link
              href={href({ ...filters, year: undefined })}
              aria-current={!filters.year ? "page" : undefined}
            >
              Tất cả năm
            </Link>
            {years.map((year) => (
              <Link
                key={year}
                href={href({ ...filters, year })}
                aria-current={year === filters.year ? "page" : undefined}
              >
                Năm {year}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <form className="card filter-grid" action="/reading">
        <label className="field">
          Tìm đề
          <input
            name="q"
            type="search"
            placeholder="Tên đề hoặc bộ đề"
            defaultValue={filters.q}
            maxLength={80}
          />
        </label>
        <label className="field">
          Part
          <select
            name="part"
            aria-label="Part"
            defaultValue={filters.part ?? ""}
          >
            <option value="">Tất cả</option>
            {readingParts.map((part) => (
              <option key={part} value={part}>
                Part {part}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Trạng thái
          <select
            name="status"
            aria-label="Trạng thái"
            defaultValue={filters.status ?? ""}
          >
            <option value="">Tất cả</option>
            <option value="unstarted">Chưa làm</option>
            <option value="in_progress">Đang làm</option>
            <option value="completed">Đã hoàn thành</option>
            <option value="pending">Chưa hoàn thành</option>
          </select>
        </label>
        <Button type="submit">Áp dụng</Button>
        {filters.year && (
          <input type="hidden" name="year" value={filters.year} />
        )}
        <details
          className="library-more-filters"
          open={Boolean(filters.kind || filters.sort || filters.collection)}
        >
          <summary>Bộ lọc khác</summary>
          <div className="library-more-fields">
            <label className="field">
              Loại đề
              <select name="kind" defaultValue={filters.kind ?? ""}>
                <option value="">Tất cả</option>
                <option value="full_reading">Full Reading</option>
                <option value="practice_set">Practice</option>
              </select>
            </label>
            <label className="field">
              Sắp xếp
              <select name="sort" defaultValue={filters.sort ?? ""}>
                <option value="">Mới nhất</option>
                <option value="oldest">Cũ nhất</option>
              </select>
            </label>
            <label className="field">
              Bộ đề
              <select name="collection" defaultValue={filters.collection ?? ""}>
                <option value="">Tất cả</option>
                {collections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
      </form>
      <section className="stack" aria-label="Danh sách đề">
        <div className="section-title">
          <h2>Đề đã xuất bản</h2>
          {Object.values(filters).some(Boolean) && (
            <Link href="/reading">Xóa bộ lọc</Link>
          )}
        </div>
        {!page ? (
          <StateCard title="Chưa tải được kho đề" error>
            <Link href={href(filters)}>Thử lại</Link>
          </StateCard>
        ) : page.items.length > 0 ? (
          <div className="cards">
            {page.items.map((test) => (
              <TestCard
                test={test}
                progress={progress.get(test.id)}
                sessions={page.sessions}
                key={test.id}
              />
            ))}
          </div>
        ) : (
          <StateCard title="Không tìm thấy đề phù hợp">
            <Link href="/reading">Xem tất cả đề</Link>
          </StateCard>
        )}
        <div className="actions">
          {cursor && (
            <ButtonLink variant="outline" href={href(filters)}>
              Trang đầu
            </ButtonLink>
          )}
          {page?.next && (
            <ButtonLink
              variant="outline"
              href={href({ ...filters, cursor: page.next })}
            >
              Trang tiếp theo
            </ButtonLink>
          )}
        </div>
      </section>
      <ResumeList />
    </div>
  );
}
