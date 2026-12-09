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
   `NODE_OPTIONS=--import ./build/instrumentation.server.js`. Update the GitHub OAuth app's callback URL to
   `https://your.domain/auth/callback/github`.
5. Click **Run NPM Install** (installs production dependencies), then **Restart**.

To redeploy, upload a fresh `build/` and restart the app.

If your DirectAdmin plan has no Node.js Selector, you will need a VPS where you can
run `node build` under a process manager (pm2/systemd) behind a reverse proxy.
