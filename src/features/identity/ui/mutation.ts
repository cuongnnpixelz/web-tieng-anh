export async function identityMutation(
  path: string,
  body: unknown,
  method: "POST" | "PUT" = "POST",
) {
  try {
    const bootstrap = await fetch("/api/v1/exam-sessions/csrf", {
      cache: "no-store",
    });
    const payload = await bootstrap.json();
    if (!bootstrap.ok || typeof payload.csrfToken !== "string") {
      return { ok: false, message: "Xác thực local chưa sẵn sàng." };
    }
    const result = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": payload.csrfToken,
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    });
    if (result.ok) return { ok: true, message: "" };
    const error = await result.json();
    return {
      ok: false,
      message:
        typeof error.message === "string"
          ? error.message
          : "Chưa xử lý được yêu cầu.",
    };
  } catch {
    return { ok: false, message: "Không kết nối được. Hãy thử lại." };
  }
}
