// No real auth in the MVP. The "current user" is whichever seeded human is
// selected via the `sb_uid` cookie (the header has an "act as" switcher), default
// to @you. This makes the feed feel multi-user without an auth system.
import { cookies } from "next/headers";
import type { User } from "@slackbar/shared";
import { getUser, getUserByHandle, listHumans } from "./repo";

export async function currentUser(): Promise<User> {
  const jar = await cookies();
  const uid = jar.get("sb_uid")?.value;
  if (uid) {
    const u = getUser(uid);
    if (u) return u;
  }
  return getUserByHandle("you") ?? listHumans()[0];
}
