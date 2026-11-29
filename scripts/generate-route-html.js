const fs = require('fs');
const path = require('path');
const PAGE_METADATA = require('../src/pageMetadata.json');

const SITE_URL = 'https://siplab.space';
const BUILD_DIR = path.join(__dirname, '..', 'build');
const ROUTE_PAGES = ['home', 'features', 'dashboard', 'analytics', 'inspector', 'docs', 'about', 'privacy', 'notFound'];

function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function upsertMeta(html, attribute, key, value) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`<meta\\b(?=[^>]*\\b${attribute}="${escapedKey}")[^>]*>`, 'i');
  const tag = `<meta ${attribute}="${key}" content="${escapeAttribute(value)}"/>`;

  if (pattern.test(html)) {
    return html.replace(pattern, tag);
  }

  return html.replace('</head>', `  ${tag}\n</head>`);
}

function upsertCanonical(html, canonicalUrl) {
  const pattern = /<link\b(?=[^>]*\brel="canonical")[^>]*>/i;
  const tag = `<link rel="canonical" href="${escapeAttribute(canonicalUrl)}"/>`;

  if (pattern.test(html)) {
    return html.replace(pattern, tag);
  }

  return html.replace('</head>', `  ${tag}\n</head>`);
}

function getStructuredData(pageKey, page, canonicalUrl) {
  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: 'VTLab',
      inLanguage: 'en',
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: page.title,
      description: page.description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      inLanguage: 'en',
    },
  ];

  if (pageKey === 'home') {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: page.faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    .replace(/</g, '\\u003c');
}

if (!fs.existsSync(path.join(BUILD_DIR, 'index.html'))) {
  throw new Error('CRA build output is missing build/index.html.');
}

const baseHtml = fs.readFileSync(path.join(BUILD_DIR, 'index.html'), 'utf8');

for (const pageKey of ROUTE_PAGES) {
  const page = PAGE_METADATA[pageKey];
  const canonicalUrl = `${SITE_URL}${page.path}`;
  let html = baseHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttribute(page.title)}</title>`);
  html = upsertMeta(html, 'name', 'description', page.description);
  html = upsertMeta(
    html,
    'name',
    'robots',
    pageKey === 'notFound' || pageKey === 'analytics' ? 'noindex, nofollow' : 'index, follow'
  );
  html = upsertMeta(html, 'property', 'og:title', page.title);
  html = upsertMeta(html, 'property', 'og:description', page.description);
  html = upsertMeta(html, 'property', 'og:url', canonicalUrl);
  html = upsertMeta(html, 'name', 'twitter:title', page.title);
  html = upsertMeta(html, 'name', 'twitter:description', page.description);
  html = upsertCanonical(html, canonicalUrl);
  html = html.replace(
    '</head>',
    `  <script type="application/ld+json">${getStructuredData(pageKey, page, canonicalUrl)}</script>\n</head>`
  );

  const outputPath = page.path === '/'
    ? path.join(BUILD_DIR, 'index.html')
    : path.join(BUILD_DIR, page.path.slice(1), 'index.html');

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, html);
}
