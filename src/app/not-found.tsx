import Link from "next/link";

export default function NotFound() {
  return (
    <section className="card form-card stack">
      <h1>Không tìm thấy trang</h1>
      <p>Kiểm tra lại đường dẫn hoặc quay về trang chủ.</p>
      <div>
        <Link href="/" className="button primary">
          Về trang chủ
        </Link>
      </div>
    </section>
  );
}
