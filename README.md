# Burdan.az

Classified ads site in Azerbaijani, Russian and English. Next.js 16, next-intl, Tailwind 4. Accounts, ads, messages, reviews, news and videos are in PostgreSQL; uploaded files are on a server volume.

## Development

```
npm ci
npm run dev
```

The site opens at http://localhost:3000. Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Photos and videos

`public/photos` and `public/videos` are not in the repo. In production they are two server volumes mounted at `/app/public/photos` and `/app/public/videos`. For local work, copy the files into the same folders; without them the site shows placeholders.

After adding a file to a volume, restart the app: Next.js reads the list of public files at startup.

## Database and settings

Locally no setup is needed: without `DATABASE_URL` the site uses a small built-in Postgres (PGlite) in `.data/`. Delete that folder to start again. Tables are created and an empty database is filled at the first request.

| Variable | Production | Meaning |
|---|---|---|
| `DATABASE_URL` | required | PostgreSQL address |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | first start | creates the admin account if that email has none; the password needs 10 characters or more |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | show "Continue with Google"; in the Google Cloud console the redirect address is `https://burdan.az/api/auth/google/callback` |
| `UPLOAD_DIR` | set in the image: `/data/uploads` | photos and videos added by visitors |
| `SEED_SAMPLES` | never | `true` adds invented ads and sellers, only for trying the site locally; otherwise the catalogue starts empty |
| `UPLOAD_QUOTA_MB` | optional | upload space per account, 1024 by default |
| `UPLOAD_MIN_FREE_MB` | optional | uploads are refused when the disk has less free space than this, 2048 by default |
| `COOKIE_INSECURE` | never | `1` only to try a production build over http on localhost |
| `PGLITE_DIR` | never | folder of the built-in local database |

`TEST_DATABASE_URL` runs the tests on a real Postgres and **empties its public schema**.

Never commit passwords: the repo is public.

## Deploy

A push to `main` deploys to https://burdan.az through Coolify, using the `Dockerfile`. The health check is `/api/health`. The site address is baked in at build time by `NEXT_PUBLIC_SITE_URL`.

Before the first deploy with a database, in Coolify:

1. Add a PostgreSQL resource, turn on its scheduled backups, and copy its internal address to `DATABASE_URL`.
2. Add a persistent volume at `/data/uploads`, writable by user 1000. Without it uploaded photos are lost at every deploy.
3. Set `ADMIN_EMAIL` and a new `ADMIN_PASSWORD`. After signing in, change the password on the profile page and remove the variable.

Large videos on slow phones need a longer proxy read timeout (Traefik `readTimeout`, 60 s by default). Limits by address expect exactly one proxy in front of the app.

Run one instance only: request limits and caches are kept in memory.
