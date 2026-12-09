# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project in the current directory
npx sv create

# create a new project in my-app
npx sv create my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

## Deploying to DirectAdmin

The app is a server-rendered SvelteKit app built with `adapter-node`, so the
host needs **Node.js 20+** (DirectAdmin's *Node.js Selector* / "Setup Node.js App",
which runs the app through Phusion Passenger).

1. Build locally (or on the server): `pnpm install && pnpm build`. This creates `build/`.
   The build needs the variables from `.env.example` set (dummy values are fine for
   everything except `SENTRY_AUTH_TOKEN`, which is only used to upload source maps).
2. Upload to the app root (e.g. `~/participant-mgmt/`): `build/`, `app.js`, `package.json`,
   `pnpm-lock.yaml`. (`build/` already bundles most code, but runtime dependencies
   must be installed on the server.)
3. In DirectAdmin → **Node.js Selector** → *Create application*:
   - Node.js version: 20 or newer
   - Application mode: Production
   - Application root: the folder from step 2
   - Application URL: your domain / subdomain
   - Startup file: `app.js`
4. Add the environment variables from `.env.example` in the same screen
   (`AUTH_*`, `SVC_*`, `SHEET_*`, `SENTRY_AUTH_TOKEN`, plus `ORIGIN=https://your.domain`
   and `AUTH_TRUST_HOST=true`). For server-side Sentry tracing also set
   `NODE_OPTIONS=--import ./build/instrumentation.server.js`.
5. In DirectAdmin → **MySQL Management**, create a database and user, and set the `DB_*`
   variables. Every sheet change (who, when, cell, old → new value, success/failure) is
   written to the `audit_logs` table, which is created automatically, and is visible to
   signed-in members on the **Audit Logs** page.
6. In Microsoft Entra ID → App registrations, create a single-tenant app with a **Web**
   redirect URI of `https://your.domain/auth/callback/microsoft-entra-id`, create a client
   secret, and put the client ID, secret and tenant issuer URL into the
   `AUTH_MICROSOFT_ENTRA_ID_*` variables. To restrict access to one group, add the
   `groups` optional claim (Token configuration) and set `AUTH_ENTRA_GROUP_ID`.
7. Organisers without a Microsoft account can sign in with a 6-digit passcode. Members signed
   in with Microsoft create and delete passcodes on the **Passcodes** page; each one carries the
   organiser's name, which appears in the header and the audit log. Codes are stored hashed
   (keyed with `AUTH_SECRET`) in the `passcodes` table, so a code is shown only once, when it
   is created. Deleting a passcode logs that organiser out. Wrong codes are rate-limited
   (5 per IP and 50 overall per 15 minutes).
8. Click **Run NPM Install** (installs production dependencies), then **Restart**.

To redeploy, upload a fresh `build/` and restart the app.

If your DirectAdmin plan has no Node.js Selector, you will need a VPS where you can
run `node build` under a process manager (pm2/systemd) behind a reverse proxy.

## Automatic deployment (GitHub Actions)

`.github/workflows/deploy.yml` builds the app and deploys it to DirectAdmin over SSH on
every push to `main` (it can also be run manually from the Actions tab). It uploads
`build/`, `app.js` and `package.json` with rsync, runs `npm install --omit=dev` on the
server, and restarts the app by touching `tmp/restart.txt` (Passenger).

Add these under GitHub → Settings → Secrets and variables → Actions:

| Secret | Value |
| --- | --- |
| `DEPLOY_HOST` | SSH hostname of your DirectAdmin server |
| `DEPLOY_PORT` | SSH port (optional, defaults to 22) |
| `DEPLOY_USER` | DirectAdmin account username |
| `DEPLOY_SSH_KEY` | Private key of a dedicated deploy key (public half in `~/.ssh/authorized_keys`) |
| `DEPLOY_PATH` | Application root from the Node.js Selector, e.g. `/home/user/participant-mgmt` |
| `DEPLOY_ENV_ACTIVATE` | Command that activates the app's Node environment, e.g. `source /home/user/nodevenv/participant-mgmt/22/bin/activate &&` (shown at the top of the Node.js Selector page) |
| `SENTRY_AUTH_TOKEN` | Optional, for source map upload |

Runtime variables (`AUTH_*`, `DB_*`, `SHEET_*`, `ORIGIN`...) stay in DirectAdmin and are
never stored in GitHub. SSH access must be enabled for the account (DirectAdmin →
SSH Keys / "Enable SSH"). If your host only offers FTP, this workflow needs swapping to an
FTP deploy action.
