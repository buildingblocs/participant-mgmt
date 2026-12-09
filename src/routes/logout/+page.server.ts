import { signOut } from "../../auth";
import type { Actions } from "./$types";
import { clearPasscodeCookie } from "$lib/server/passcodes";

export const actions: Actions = {
  default: async (event) => {
    clearPasscodeCookie(event.cookies);
    return signOut(event);
  },
};
