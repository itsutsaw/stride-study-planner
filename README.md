# Stride study planner

Stride schedules coursework and placement practice around routines, tracks mock scores and weak areas, and suggests revision topics. The app uses React, TypeScript, Vinext, Cloudflare Workers, D1 and Google Identity Services.

## Edit and preview

Open this folder in VS Code. Use Node.js 22.14 or later and Git. On Windows, use `npm.cmd` if PowerShell blocks `npm`. Install packages after cloning, then start the preview.

```sh
npm ci
npm run db:local
npm run dev
```

Open the address printed in the terminal. Choose **Try a sample planner**. The preview keeps example edits in the current tab. Reload to reset. Google sign-in is disabled on localhost. Use Ctrl+C to stop the server.

| Change | Start here |
| --- | --- |
| Task types and forms | `app/forms.tsx` |
| Weekly planning rules | `app/engine.ts` and `tests/engine.test.mjs` |
| Revision suggestions | `app/data.ts` |
| Daily, weekly, interview and backlog screens | `app/views.tsx` |
| Progress reports | `app/analytics.tsx` |
| Google accounts and saved plans | `app/google.ts`, `app/api/`, `db/` |

## Publish a feature after setup

For a small change to the task form, edit `app/forms.tsx`, check it in the preview, then run the following from the project folder. Replace the filename and message when working on other features. Review what Git will publish before committing.

```sh
git status
npm run check
git add app/forms.tsx
git diff --cached
git commit -m "Add a task type"
git push origin main
```

When the connection below is enabled, a push to `main` triggers tests, type checking, the build and deployment. Check **Workers & Pages → stride-study-planner → Deployments** for the result. Verify the new feature and an existing plan on the live URL. To undo a code change, run `git revert <commit-id>` and push the new commit. Database changes require a separate recovery plan.

## One-time hosting setup

Skip completed steps. Check `git remote -v` for the connected repository and `wrangler.json` for the Worker name and D1 database ID. This source includes the Google web client ID, which is public. Keep all credentials, backups, database exports and local environment files outside Git.

1. Sign in to the intended Cloudflare account with `npx wrangler login`. Verify the account with `npx wrangler whoami`. If you manage multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` for your terminal session.
2. Run `npm run db:setup` once to create **stride-planners** and populate the database ID. If using an existing database, verify it belongs to this project and put its D1 UUID in `wrangler.json` instead. Run `npm run db:remote` to apply the schema. Check the account and database before confirming. Run `npm run deploy` to test, build and launch the Worker. Register a workers.dev subdomain when prompted. Record the HTTPS URL.
3. In the [Google web clients dashboard](https://console.cloud.google.com/auth/clients), select the Stride project and the client matching `GOOGLE_CLIENT_ID`. Add the new HTTPS origin under **Authorized JavaScript origins**. Keep the original origin while both sites are in use. Review branding, homepage, privacy and terms links for the new URL.
4. Create an empty **private** GitHub repository. If this is an extracted ZIP, initialize Git with `git init -b main`, stage the source files, review them and make the first commit. If no remote is set, use `git remote add origin <repository-HTTPS-URL>`. Commit any changes to `wrangler.json` and push with `git push -u origin main`.
5. In Cloudflare, open **Workers & Pages → stride-study-planner → Settings → Builds → Connect**. Give the GitHub integration access only to this repository. Use the repository root, production branch `main`, build command `npm run check` and deploy command `npm run deploy:built`. Leave preview builds off to keep experimental branches away from production D1. Use the default build token for code deployments. Set the build variable `NODE_VERSION` to `22.14.0` if needed.
6. Confirm that a push starts a build and that the published revision matches. Sign in with Google and verify saving and reloading. Test an existing account before sharing the new address.

## Keep data safe

The two deployments have independent databases. Avoid editing both copies during the move. The schema migration creates tables only. Copy account records privately and verify each Google account identifier and plan version before switching. Preserve any legacy records separately. Never attach an unidentified record to a Google user by guessing. Keep the original available until the transfer is verified.

Each student can use **Backup & restore → Download backup** to save their own JSON file. Restoring replaces that account's current plan. To export the whole new database privately, run `npx wrangler d1 export stride-planners --remote --output ../stride-private.sql` and keep the file in a private location outside the checkout.

Before schema changes, export the database and test migrations locally. Review the SQL generated by `npm run db:generate`, apply with `npm run db:local`, then apply compatible changes with `npm run db:remote` before deploying code that needs them. Ordinary feature updates need no database command.

See [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) and [Google web sign-in setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
