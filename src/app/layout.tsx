import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavigation } from "@/components/site-navigation";
import { WorkspaceIcon } from "@/components/workspace-icon";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: {
    default: "TOEIC Practice · Reading",
    template: "%s · TOEIC Practice",
  },
  description: "Nền tảng luyện TOEIC Reading Part 5–7.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <a className="skip-link" href="#main-content">
          Đến nội dung chính
        </a>
        <header className="site-header">
          <div className="wrap header-inner">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">
                <WorkspaceIcon name="book" />
              </span>
              <span>TOEIC <strong>Practice</strong></span>
            </Link>
            <SiteNavigation />
          </div>
        </header>
        <main id="main-content" className="wrap" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap footer-inner">
            <strong>TOEIC Practice</strong>
            <Link href="/reading">Kho đề Reading</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
