import { sequence } from "@sveltejs/kit/hooks";
import type { Handle } from "@sveltejs/kit";
import * as Sentry from "@sentry/sveltekit";
import { handle as authHandle } from "./auth";
import { PASSCODE_COOKIE, readPasscodeSession } from "$lib/server/passcodes";

export const handleError = Sentry.handleErrorWithSentry();

/**
 * Organisers who logged in with a passcode have no Auth.js session. Fall back
 * to the passcode cookie so `locals.auth()` works the same for both.
 */
const passcodeHandle: Handle = async ({ event, resolve }) => {
  const authJs = event.locals.auth;
  let cached: ReturnType<typeof authJs> | undefined;
  event.locals.auth = () =>
    (cached ??= (async () => {
      const session = await authJs();
      if (session) return session;
      if (!event.cookies.get(PASSCODE_COOKIE)) return null;
      const pc = await readPasscodeSession(event.cookies);
      if (!pc) return null;
      return {
        user: { name: pc.name, email: null },
        expires: pc.expires,
        isOrgMember: true,
        authMethod: "passcode" as const,
      };
    })());
  return resolve(event);
};

export const handle = sequence(
  Sentry.sentryHandle(),
  authHandle,
  passcodeHandle,
);
