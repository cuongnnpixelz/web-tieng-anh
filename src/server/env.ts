import "server-only";

const loopback = ["localhost", "127.0.0.1", "[::1]"];

export function localUrl(value: string | undefined, protocols: string[]) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return loopback.includes(url.hostname) && protocols.includes(url.protocol)
      ? url
      : null;
  } catch {
    return null;
  }
}

export function localOrigin() {
  const url = localUrl(process.env.APP_ORIGIN ?? "http://127.0.0.1:3000", [
    "http:",
  ]);
  if (
    !url || url.username || url.password || url.pathname !== "/" ||
    url.search || url.hash
  ) return null;
  return url;
}
