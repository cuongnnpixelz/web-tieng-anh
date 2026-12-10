"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WorkspaceIcon } from "./workspace-icon";

const destinations = [
  { href: "/dashboard", label: "Tổng quan", icon: "overview" },
  { href: "/reading", label: "Kho đề Reading", icon: "library" },
  { href: "/admin", label: "Quản lý ngân hàng đề", icon: "edit" },
] as const;

export function SiteNavigation() {
  const path = usePathname();
  return (
    <nav className="site-nav" aria-label="Điều hướng chính">
      {destinations.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={
            path === href ||
            path.startsWith(href + "/") ||
            (href === "/dashboard" && path === "/")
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
