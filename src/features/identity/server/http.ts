import "server-only";

import { body, failure, handle, output, rejectMutation } from "@/features/reading/http";
import { parseProfile } from "../contract";
import { readPersonalProfile, updatePersonalProfile } from "./repository";

export async function personalProfile() {
  try {
    return output(await readPersonalProfile());
  } catch (error) {
    return handle(error);
  }
}

export async function saveProfile(request: Request) {
  const rejected = await rejectMutation(request);
  if (rejected) return rejected;
  const profile = parseProfile(await body(request));
  if (!profile) return failure(400, "INVALID_REQUEST", "Cài đặt cá nhân không hợp lệ.");
  try {
    await updatePersonalProfile(profile);
    return output(profile);
  } catch (error) {
    return handle(error);
  }
}
