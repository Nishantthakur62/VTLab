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

The Vercel rewrites in `vercel.json` serve the React app for these page URLs while leaving `/api` endpoints available.
The sitemap is published at `/sitemap.xml` and referenced from `robots.txt`.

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

The app sets route-specific titles, descriptions, canonical URLs, and social-sharing metadata, includes structured WebApplication data, and allows indexing in `robots.txt`. Search ranking is not guaranteed; add the verified domain to Google Search Console and Bing Webmaster Tools, then submit `https://siplab.space/sitemap.xml`.
