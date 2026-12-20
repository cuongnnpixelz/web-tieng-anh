import Link from "next/link";
import { ButtonLink, StateCard } from "@/components/reading-ui";
import { catalogTests, catalogYears, readFilters } from "@/features/reading/catalog";
import { TestCard } from "@/features/reading/test-card";

export const metadata = { title: "Kho đề Reading" };
export const dynamic = "force-dynamic";

export default async function Library({ searchParams }: PageProps<"/reading">) {
  const search = await searchParams;
  const filters = readFilters(search);
  const cursor = search.cursor;
  const data = await Promise.all([
    catalogTests(filters, cursor),
    catalogYears(),
  ]).catch(() => null);
  const href = (params: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params))
      if (value !== undefined && value !== "") query.set(key, String(value));
    return "/reading" + (query.size ? "?" + query.toString() : "");
  };
  const [page, years] = data ?? [undefined, []];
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
    </div>
  );
}
