import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { requireMicrosoftMember } from "$lib/server/auth";
import {
  createPasscode,
  deletePasscode,
  listPasscodes,
  type PasscodeRow,
} from "$lib/server/passcodes";

export const load: PageServerLoad = async (event) => {
  await requireMicrosoftMember(event);

  let passcodes: PasscodeRow[] = [];
  let error: string | null = null;
  try {
    passcodes = await listPasscodes();
  } catch (e) {
    console.error(e);
    error = "Could not load passcodes. Is the database configured?";
  }

  return {
    passcodes,
    error,
    header: {
      heading: "Passcodes",
      back: true,
    },
  };
};

export const actions = {
  create: async (event) => {
    const session = await requireMicrosoftMember(event);
    const name = String(
      (await event.request.formData()).get("name") ?? "",
    ).trim();
    if (!name) return fail(400, { errorMsg: "Enter the organiser's name." });
    if (name.length > 255) return fail(400, { errorMsg: "Name is too long." });

    try {
      const { code } = await createPasscode(
        name,
        session.user?.email ?? session.user?.name ?? null,
      );
      return { created: { name, code } };
    } catch (e) {
      console.error(e);
      return fail(502, { errorMsg: "Could not create the passcode." });
    }
  },
  delete: async (event) => {
    await requireMicrosoftMember(event);
    const id = Number((await event.request.formData()).get("id"));
    if (!Number.isInteger(id) || id <= 0)
      return fail(400, { errorMsg: "Invalid passcode." });

    try {
      await deletePasscode(id);
      return { deleted: true };
    } catch (e) {
      console.error(e);
      return fail(502, { errorMsg: "Could not delete the passcode." });
    }
  },
} satisfies Actions;
