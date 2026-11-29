const ABUSEIPDB_URL = 'https://api.abuseipdb.com/api/v2/check';
const KASPERSKY_BASE_URL = 'https://opentip.kaspersky.com/api/v1/search';
const KASPERSKY_INDICATOR_TYPES = new Set(['ip', 'domain', 'url', 'hash']);

export function buildProviderRequest({ provider, apiKey, indicator, indicatorType, maxAgeInDays, verbose }) {
  const headers = { Accept: 'application/json' };
  let url;

  if (provider === 'abuseipdb') {
    const params = new URLSearchParams({
      ipAddress: indicator,
      maxAgeInDays: String(maxAgeInDays),
    });
    if (verbose) {
      params.set('verbose', '');
    }

    url = `${ABUSEIPDB_URL}?${params}`;
    headers.Key = apiKey;
  } else {
    url = `${KASPERSKY_BASE_URL}/${indicatorType}?${new URLSearchParams({ request: indicator })}`;
    headers['x-api-key'] = apiKey;
  }

  return {
    url,
    headers,
    displayHeaders: Object.fromEntries(
      Object.entries(headers).map(([name, value]) => [
        name,
        name.toLowerCase() === 'accept' ? value : '[REDACTED]',
      ])
    ),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    provider,
    apiKey,
    indicator,
    indicatorType = 'ip',
    maxAgeInDays = 30,
    verbose = false,
  } = req.body || {};

  if (
    !['abuseipdb', 'kaspersky'].includes(provider) ||
    typeof apiKey !== 'string' ||
    !apiKey.trim() ||
    typeof indicator !== 'string' ||
    !indicator.trim()
  ) {
    return res.status(400).json({ error: 'Provider, API key, and indicator are required.' });
  }

  if (
    (provider === 'abuseipdb' && (!Number.isInteger(Number(maxAgeInDays)) || Number(maxAgeInDays) < 1 || Number(maxAgeInDays) > 365)) ||
    (provider === 'kaspersky' && !KASPERSKY_INDICATOR_TYPES.has(indicatorType))
  ) {
    return res.status(400).json({ error: 'Invalid indicator type or maxAgeInDays value.' });
  }

  const request = buildProviderRequest({
    provider,
    apiKey: apiKey.trim(),
    indicator: indicator.trim(),
    indicatorType,
    maxAgeInDays: Number(maxAgeInDays),
    verbose: Boolean(verbose),
  });

  try {
    const upstreamResponse = await fetch(request.url, {
      method: 'GET',
      headers: request.headers,
    });
    const body = await upstreamResponse.text();

    return res.status(200).json({
      request: {
        method: 'GET',
        url: request.url,
        headers: request.displayHeaders,
      },
      response: {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: Object.fromEntries(upstreamResponse.headers.entries()),
        body,
      },
    });
  } catch (error) {
    return res.status(502).json({ error: `Unable to reach ${provider}: ${error.message}` });
  }
}
