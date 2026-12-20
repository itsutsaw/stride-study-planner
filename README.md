# Stride study planner

[Open Stride](https://stride-study-planner.contactutsawkumar.workers.dev/) · [Privacy](https://stride-study-planner.contactutsawkumar.workers.dev/privacy) · [Terms](https://stride-study-planner.contactutsawkumar.workers.dev/terms)

Stride helps students fit coursework and placement preparation into the same week. Choose **Try a sample planner** to explore the app, or sign in with Google to save a personal plan.

## Plan a week

1. Choose your subjects, available study hours and recurring commitments such as meals and gym sessions.
2. Add interview dates, assessments and practice tasks. Link a task to an event to schedule it before that event.
3. Generate the week, move sessions as needed and use the backlog for work that does not fit.
4. Mark completed tasks, log mock scores and record weak topics. Check **Revise next** for suggestions based on your history and deadlines.

## Run locally

Use Git and Node.js 22.14 or later. On Windows, use `npm.cmd` if PowerShell blocks `npm`.

```sh
git clone https://github.com/itsutsaw/stride-study-planner.git
cd stride-study-planner
npm ci
npm run db:local
npm run dev
```

Open the local address shown in the terminal and choose **Try a sample planner**. Sample changes reset on reload. Google sign-in is disabled on localhost. Stop the server with Ctrl+C.

## Find your way around the code

| Feature | Files |
| --- | --- |
| Schedule generation and conflicts | `app/engine.ts`, `tests/engine.test.mjs` |
| Revision suggestions | `app/data.ts` |
| Task forms and planner screens | `app/forms.tsx`, `app/views.tsx` |
| Progress reports | `app/analytics.tsx` |
| Google sign-in and plan storage | `app/google.ts`, `app/api/`, `db/` |

The interface uses React and TypeScript. Vinext builds the app for Cloudflare Workers. Drizzle manages the Cloudflare D1 schema. Run `npm run check` for the tests, type checks and production build.

## Publishing updates

For maintainers with write access, a push to `main` starts Cloudflare Workers Builds. The deployment runs `npm run check` followed by `npm run deploy:built`. For example, after editing the task form, review the changes before pushing.

```sh
git status
npm run check
git add app/forms.tsx
git diff --cached
git commit -m "Add a task type"
git push origin main
```

Check **Workers & Pages → stride-study-planner → Deployments** for the result. To undo a code change, use `git revert <commit-id>` and push the new commit. Database migrations need a separate recovery plan.

For a separate deployment, configure your own Worker, D1 database and Google web client in `wrangler.json`. Register your HTTPS origin in Google Cloud. Check which account and database are selected before applying migrations. Keep credentials and private database exports outside Git.

## Planner data

This repository contains the database structure. Each deployment stores personal plans in its own database. Use **Backup & restore → Download backup** to save a personal copy. Restoring replaces your current plan. Keep backup files private.

See [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) and [Google web sign-in setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
