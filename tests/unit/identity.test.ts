import { describe, expect, it } from "vitest";
import { parseProfile } from "@/features/identity/contract";
import { issueCsrfToken, validCsrf } from "@/features/identity/server/csrf";

describe("identity contracts", () => {
  it("accepts writable profile fields and rejects role/actor overrides", () => {
    const profile = { displayName: "Học viên", locale: "vi", readingGoal: 400 };
    expect(parseProfile(profile)).toEqual(profile);
    expect(parseProfile({ ...profile, kind: "administrator" })).toBeNull();
    expect(parseProfile({ ...profile, actorId: "other" })).toBeNull();
    expect(parseProfile({ ...profile, readingGoal: 402 })).toBeNull();
  });

  it("requires a matching origin, token and signed cookie", () => {
    const secret = "A unit test key that is not deployed.";
    const origin = "http://localhost:3000";
    const { token, cookie } = issueCsrfToken(secret);
    expect(validCsrf(origin, origin, token, cookie, secret)).toBe(true);
    expect(
      validCsrf("http://localhost:3100", origin, token, cookie, secret),
    ).toBe(false);
    expect(validCsrf(origin, origin, null, cookie, secret)).toBe(false);
    expect(
      validCsrf(origin, origin, token, token + "." + "a".repeat(64), secret),
    ).toBe(false);
  });
});
