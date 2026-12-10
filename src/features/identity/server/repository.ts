import "server-only";

import { withContentDb } from "@/features/imports/content-runtime";
import type { Profile } from "../contract";

export function readPersonalProfile() {
  return withContentDb("app", async (query, actorId) => {
    const { rows: [profile] } = await query<Profile>(
      `SELECT display_name AS "displayName", locale, reading_goal AS "readingGoal"
       FROM reading.profiles WHERE actor_id = $1`,
      [actorId],
    );
    return { actorId, profile };
  });
}

export function updatePersonalProfile(profile: Profile) {
  return withContentDb("app", (query, actorId) =>
    query(
      "UPDATE reading.profiles SET display_name = $2, locale = $3, reading_goal = $4 WHERE actor_id = $1",
      [actorId, profile.displayName, profile.locale, profile.readingGoal],
    ),
  );
}
