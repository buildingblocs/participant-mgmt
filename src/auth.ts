import { SvelteKitAuth } from "@auth/sveltekit";
import MicrosoftEntraID from "@auth/sveltekit/providers/microsoft-entra-id";
import { env } from "$env/dynamic/private";

/**
 * Whether a signed-in Entra user may use the app.
 *
 * Sign-in is already restricted to a single tenant through
 * AUTH_MICROSOFT_ENTRA_ID_ISSUER (https://login.microsoftonline.com/<tenant-id>/v2.0),
 * so every account that gets here belongs to our organisation. If
 * AUTH_ENTRA_GROUP_ID is set, the user must additionally be in that security
 * group (requires the "groups" optional claim on the app registration).
 */
function isAllowed(profile: { groups?: string[] } | undefined): boolean {
  const groupId = env.AUTH_ENTRA_GROUP_ID;
  if (!groupId) return true;
  return profile?.groups?.includes(groupId) === true;
}

export const { handle, signIn, signOut } = SvelteKitAuth({
  providers: [MicrosoftEntraID],
  trustHost: true,
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "microsoft-entra-id") {
        token.isOrgMember = isAllowed(profile as { groups?: string[] });
      }
      return token;
    },
    async session({ session, token }) {
      session.isOrgMember = token.isOrgMember === true;
      session.authMethod = "microsoft";
      return session;
    },
  },
});
