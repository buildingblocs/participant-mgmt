import { fail, redirect, type RequestEvent } from "@sveltejs/kit";
import { signIn } from "../../auth";
import type { Actions } from "./$types";
import {
  clearFailures,
  findByCode,
  isRateLimited,
  isValidCodeFormat,
  recordFailure,
  setPasscodeCookie,
} from "$lib/server/passcodes";

/**
 * Behind DirectAdmin's proxy the socket address is the proxy's, so use the
 * address the proxy appended to X-Forwarded-For (the last entry).
 */
function clientIp(event: RequestEvent): string {
  const addr = event.getClientAddress();
  const isLoopback =
    addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
  if (isLoopback) {
    const fwd = event.request.headers.get("x-forwarded-for");
    const last = fwd?.split(",").pop()?.trim();
    if (last) return last;
  }
  return addr;
}

export const actions: Actions = {
  microsoft: signIn,
  passcode: async (event) => {
    const ip = clientIp(event);
    if (isRateLimited(ip)) {
      return fail(429, {
        errorMsg: "Too many attempts. Try again in 15 minutes.",
      });
    }

    const code = String(
      (await event.request.formData()).get("code") ?? "",
    ).trim();
    if (!isValidCodeFormat(code)) {
      return fail(400, { errorMsg: "Enter the 6-digit code." });
    }

    let match;
    try {
      match = await findByCode(code);
    } catch (e) {
      console.error(e);
      return fail(502, {
        errorMsg: "Could not check the code. Try again later.",
      });
    }

    if (!match) {
      recordFailure(ip);
      return fail(401, { errorMsg: "That code is not valid." });
    }

    clearFailures(ip);
    setPasscodeCookie(event.cookies, match.id, event.url.protocol === "https:");
    redirect(303, "/");
  },
};
