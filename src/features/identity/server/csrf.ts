import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const tokenPattern = /^[a-f0-9]{64}$/;

export function issueCsrfToken(secret: string) {
  const token = randomBytes(32).toString("hex");
  return { token, cookie: token + "." + sign(token, secret) };
}

function sign(token: string, secret: string) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

export function validCsrf(
  requestOrigin: string | null,
  configuredOrigin: string,
  submittedToken: string | null,
  cookie: string | undefined,
  secret: string,
) {
  if (
    requestOrigin !== configuredOrigin ||
    !submittedToken ||
    !tokenPattern.test(submittedToken)
  ) {
    return false;
  }
  const [token, signature, ...rest] = (cookie ?? "").split(".");
  if (
    token !== submittedToken ||
    !signature ||
    rest.length ||
    !tokenPattern.test(signature)
  ) {
    return false;
  }
  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(sign(token, secret), "hex"),
  );
}
