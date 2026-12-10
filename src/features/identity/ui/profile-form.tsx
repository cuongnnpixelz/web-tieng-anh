"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Profile } from "../contract";
import { identityMutation } from "./mutation";

export function ProfileForm({ initial }: { initial: Profile }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    const result = await identityMutation(
      "/api/v1/me/profile",
      {
        displayName: data.get("displayName"),
        locale: data.get("locale"),
        readingGoal: data.get("readingGoal")
          ? Number(data.get("readingGoal"))
          : null,
      },
      "PUT",
    );
    setNotice(result.ok ? { ok: true, message: "Đã lưu hồ sơ." } : result);
    if (result.ok) router.refresh();
    setBusy(false);
  }

  return (
    <form className="stack" onSubmit={submit} aria-busy={busy}>
      <label className="field">
        Tên hiển thị
        <input
          name="displayName"
          required
          maxLength={80}
          defaultValue={initial.displayName}
        />
      </label>
      <label className="field">
        Ngôn ngữ hồ sơ
        <select name="locale" defaultValue={initial.locale}>
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
        </select>
      </label>
      <label className="field">
        Mục tiêu điểm Reading
        <input
          name="readingGoal"
          type="number"
          min={5}
          max={495}
          step={5}
          defaultValue={initial.readingGoal ?? ""}
        />
      </label>
      {notice && (
        <p
          className={"notice " + (notice.ok ? "success" : "error")}
          role={notice.ok ? "status" : "alert"}
        >
          {notice.message}
        </p>
      )}
      <div>
        <button className="button primary" disabled={busy}>
          {busy ? "Đang lưu…" : "Lưu hồ sơ"}
        </button>
      </div>
    </form>
  );
}
