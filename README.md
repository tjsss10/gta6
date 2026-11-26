# GTA VI Fan Hub

**Live:** https://gta6-fanhub.vercel.app

An unofficial, mobile-first fan site for Grand Theft Auto VI players: official trailers, a guide to Leonida's six regions, missions, GTA trivia, a 100% tracker and player accounts with a cartoon character creator and a Leonida license.

Designed & built by **Tejas Gavhane**.

## Stack
- Plain HTML, CSS and JavaScript (no framework)
- One Vercel serverless function (`api/index.js` → `lib/router.js`)
- PostgreSQL on Neon (connected through Vercel, region Singapore)
- Gmail SMTP for password reset emails (optional: `scripts/set-gmail.ps1`)

## Local development
```
npm install
npx vercel env pull .env
npm run dev          # http://localhost:3000
```
`BASE=https://gta6-fanhub.vercel.app npm run test:api` runs the end-to-end API checks.

Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive. Trailers are embedded from Rockstar's official YouTube channel.
