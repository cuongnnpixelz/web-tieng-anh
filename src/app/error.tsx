"use client";

export default function ErrorBoundary({ reset }: { reset: () => void }) {
  return (
    <section className="card form-card stack">
      <h1>Trang chưa tải được</h1>
      <p>Vui lòng thử lại.</p>
      <div>
        <button className="button primary" onClick={reset}>
          Thử lại
        </button>
      </div>
    </section>
  );
}
