# VTLab

VTLab is a threat-intelligence workspace for reviewing VirusTotal API usage and inspecting indicators with AbuseIPDB and Kaspersky OpenTIP.

## What it does

- Summarizes VirusTotal API activity across one or more API keys.
- Shows daily usage, endpoint breakdowns, and key comparisons.
- Inspects IP addresses with AbuseIPDB.
- Inspects IP addresses, domains, URLs, and file hashes with Kaspersky OpenTIP.
- Presents request details and upstream responses in the API Inspector, with API keys redacted from displayed headers.

## Pages

- `/` — Home
- `/features` — Feature and provider overview
- `/dashboard` — VirusTotal API usage dashboard
- `/inspector` — Threat Intelligence API Inspector
- `/docs` — Usage and local setup documentation
- `/about` — Project overview
- `/privacy` — API key and request handling

The postbuild script emits route-specific HTML metadata for each public page, plus `noindex` shells for analytics and not-found routes. Vercel rewrites serve those page shells while leaving `/api` endpoints available. The sitemap is published at `/sitemap.xml` and referenced from `robots.txt`.

## Run locally

Install dependencies, then run the app with Vercel's local development server so the serverless API routes are available:

```sh
npm install
npx vercel dev
```

Open [http://localhost:3000](http://localhost:3000). Running `npm start` serves only the React frontend; API requests need the `/api` routes provided by `npx vercel dev`.

The app does not persist API keys to browser storage or an account. Keys are submitted to the server-side API routes and forwarded to the relevant provider to make requests. Use only a deployment you trust.

## Project scripts

- `npm test -- --watchAll=false` runs the tests once.
- `npm run build` creates the production frontend bundle.

## Provider documentation

- [VirusTotal API](https://docs.virustotal.com/reference/overview)
- [AbuseIPDB check endpoint](https://docs.abuseipdb.com/#check-endpoint)
- [Kaspersky OpenTIP API](https://opentip.kaspersky.com/Documentation/API/)

## Search indexing

The app and generated page shells set route-specific titles, descriptions, canonical URLs, social-sharing metadata, and WebPage structured data. The homepage also exposes its visible FAQs as structured data. Search engines may still take time to crawl and index updates; indexing and ranking are not guaranteed. The static route generator currently uses `https://siplab.space` as the canonical site origin, so update it if the production domain changes.
