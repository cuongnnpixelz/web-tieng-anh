import type { ComponentProps } from "react";

// Router-independent UI shim for the isolated notebook browser fixture.
export function Button({
  variant: _variant,
  ...props
}: ComponentProps<"button"> & { variant?: string }) {
  void _variant;
  return <button type="button" {...props} />;
}
export function ButtonLink({
  variant: _variant,
  prefetch: _prefetch,
  ...props
}: ComponentProps<"a"> & { variant?: string; prefetch?: boolean }) {
  void _variant;
  void _prefetch;
  return <a {...props} />;
}
