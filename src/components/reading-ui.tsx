import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function Button({
  className,
  variant = "primary",
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "outline" | "accent";
}) {
  return (
    <button
      type="button"
      className={["button", variant, className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}

export function ButtonLink({
  className,
  variant = "primary",
  ...props
}: ComponentProps<typeof Link> & {
  variant?: "primary" | "outline" | "accent";
}) {
  return (
    <Link
      className={["button", variant, className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "demo";
}) {
  return <span className={"badge badge-" + tone}>{children}</span>;
}

export function StateCard({
  title,
  children,
  error = false,
}: {
  title: string;
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <section
      className="card stack state-card"
      role={error ? "alert" : undefined}
    >
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

export function ReadingSkeleton({ label }: { label: string }) {
  return (
    <section
      className="card stack skeleton"
      aria-busy="true"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>
      <i />
      <i />
      <i />
    </section>
  );
}

export function Tooltip({
  id,
  text,
  children,
}: {
  id: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <span className="tooltip-wrapper">
      {children}
      <span className="tooltip" id={id} role="tooltip">
        {text}
      </span>
    </span>
  );
}

export function Toast({
  children,
  dismiss,
}: {
  children: ReactNode;
  dismiss: () => void;
}) {
  return (
    <div className="reading-toast notice error" role="alert">
      <span>{children}</span>
      <Button variant="outline" onClick={dismiss}>
        Đóng
      </Button>
    </div>
  );
}
