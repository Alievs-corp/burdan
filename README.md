# Burdan.az

Classified ads site in Azerbaijani, Russian and English. Next.js 16, next-intl, Tailwind 4. There is no backend: what visitors add is kept in their browser.

## Development

```
npm ci
npm run dev
```

The site opens at http://localhost:3000. Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Photos and videos

`public/photos` and `public/videos` are not in the repo. In production they are two server volumes mounted at `/app/public/photos` and `/app/public/videos`. For local work, copy the files into the same folders; without them the site shows placeholders.

After adding a file to a volume, restart the app: Next.js reads the list of public files at startup.

## Deploy

A push to `main` deploys to https://burdan.az through Coolify, using the `Dockerfile`. The health check is `/api/health`. The site address is baked in at build time by `NEXT_PUBLIC_SITE_URL`.
