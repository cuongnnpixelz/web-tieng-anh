"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { Button } from "./reading-ui";
import { WorkspaceIcon } from "./workspace-icon";

const destinations = [
  { href: "/dashboard", label: "Tổng quan", icon: "overview" },
  { href: "/reading", label: "Kho đề Reading", icon: "library" },
  { href: "/admin", label: "Quản lý ngân hàng đề", icon: "edit" },
] as const;

function SiteNavigation({
  path,
  onNavigate,
}: {
  path: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="site-nav" aria-label="Điều hướng chính">
      {destinations.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          title={label}
          onClick={onNavigate}
          aria-current={
            path === href ||
            path.startsWith(href + "/") ||
            (href === "/dashboard" && path === "/") ||
            (href === "/reading" && path.startsWith("/results/"))
              ? "page"
              : undefined
          }
        >
          <WorkspaceIcon name={icon} />
          <span className={href === "/admin" ? "nav-full-label" : undefined}>
            {label}
          </span>
          {href === "/admin" && (
            <span className="nav-short-label">Quản lý đề</span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="TOEIC Practice">
      <span className="brand-mark" aria-hidden="true">
        <WorkspaceIcon name="book" />
      </span>
      <span className="brand-name">
        TOEIC <strong>Practice</strong>
      </span>
    </Link>
  );
}

export function WorkspaceFrame({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/";
  const admin = path === "/admin" || path.startsWith("/admin/");
  const exam = path.startsWith("/exam/");
  const review = path.startsWith("/results/") && path.endsWith("/review");
  const menu = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div
      className={
        admin ? "application-frame" : "application-frame learner-frame"
      }
      data-view={exam ? "exam" : review ? "review" : undefined}
    >
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>
      {!exam && !review && (
        <header className="site-header">
          <div className="wrap header-inner">
            <Brand />
            <SiteNavigation path={path} />
            {!admin && (
              <Button
                variant="outline"
                className="learner-menu-trigger"
                ref={trigger}
                aria-haspopup="dialog"
                onClick={() => menu.current?.showModal()}
              >
                Menu
              </Button>
            )}
          </div>
        </header>
      )}
      {!admin && !exam && !review && (
        <dialog
          className="native-dialog learner-menu"
          key={path}
          ref={menu}
          aria-labelledby="learner-menu-title"
          onClose={() => trigger.current?.focus()}
        >
          <div className="section-title">
            <h2 id="learner-menu-title">Điều hướng</h2>
            <Button variant="outline" onClick={() => menu.current?.close()}>
              Đóng
            </Button>
          </div>
          <SiteNavigation
            path={path}
            onNavigate={() => menu.current?.close()}
          />
        </dialog>
      )}
      <main id="main-content" className="wrap" tabIndex={-1}>
        {children}
      </main>
      {admin && (
        <footer className="site-footer">
          <div className="wrap footer-inner">
            <strong>TOEIC Practice</strong>
            <Link href="/reading">Kho đề Reading</Link>
          </div>
        </footer>
      )}
    </div>
  );
}
