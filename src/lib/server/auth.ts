import { error, redirect, type RequestEvent } from "@sveltejs/kit";

export async function requireSession(event: RequestEvent) {
  const session = await event.locals.auth();

  if (!session) {
    redirect(307, "/login");
  }

  return session;
}

export async function requireOrgMember(event: RequestEvent) {
  const session = await requireSession(event);

  if (!session.isOrgMember) {
    error(403, "Forbidden");
  }

  return session;
}

/** Only organisation members signed in with Microsoft (not with a passcode). */
export async function requireMicrosoftMember(event: RequestEvent) {
  const session = await requireOrgMember(event);

  if (session.authMethod !== "microsoft") {
    error(403, "Only organisers signed in with Microsoft can open this page");
  }

  return session;
}
