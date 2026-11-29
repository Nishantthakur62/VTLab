import handler, { buildProviderRequest } from '../api/inspectThreatIntel';

describe('buildProviderRequest', () => {
  it('uses the documented AbuseIPDB check endpoint and redacts its key for display', () => {
    const request = buildProviderRequest({
      provider: 'abuseipdb',
      apiKey: 'secret-key',
      indicator: '203.0.113.8',
      maxAgeInDays: 90,
      verbose: true,
    });

    expect(request.url).toBe(
      'https://api.abuseipdb.com/api/v2/check?ipAddress=203.0.113.8&maxAgeInDays=90&verbose='
    );
    expect(request.headers).toEqual({ Accept: 'application/json', Key: 'secret-key' });
    expect(request.displayHeaders).toEqual({ Accept: 'application/json', Key: '[REDACTED]' });
  });

  it('encodes Kaspersky indicators and uses the OpenTIP API-key header', () => {
    const request = buildProviderRequest({
      provider: 'kaspersky',
      apiKey: 'secret-key',
      indicator: 'https://example.test/a?b=c',
      indicatorType: 'url',
    });

    expect(request.url).toBe(
      'https://opentip.kaspersky.com/api/v1/search/url?request=https%3A%2F%2Fexample.test%2Fa%3Fb%3Dc'
    );
    expect(request.headers).toEqual({ Accept: 'application/json', 'x-api-key': 'secret-key' });
    expect(request.displayHeaders).toEqual({ Accept: 'application/json', 'x-api-key': '[REDACTED]' });
  });
});

describe('inspectThreatIntel handler', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('returns upstream status, headers, and body without parsing the raw body', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 401,
      statusText: 'Unauthorized',
      headers: {
        entries: () => [['content-type', 'application/json'], ['x-request-id', 'request-123']],
      },
      text: jest.fn().mockResolvedValue('{"error":"invalid API key"}'),
    });
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    await handler(
      {
        method: 'POST',
        body: {
          provider: 'abuseipdb',
          apiKey: 'secret-key',
          indicator: '203.0.113.8',
        },
      },
      response
    );

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('https://api.abuseipdb.com/api/v2/check?'),
      expect.objectContaining({ headers: { Accept: 'application/json', Key: 'secret-key' } })
    );
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      request: {
        method: 'GET',
        url: expect.stringContaining('https://api.abuseipdb.com/api/v2/check?'),
        headers: { Accept: 'application/json', Key: '[REDACTED]' },
      },
      response: {
        status: 401,
        statusText: 'Unauthorized',
        headers: { 'content-type': 'application/json', 'x-request-id': 'request-123' },
        body: '{"error":"invalid API key"}',
      },
    });
  });
});
