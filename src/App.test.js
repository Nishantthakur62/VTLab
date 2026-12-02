import { buildUsageRows, getActiveEndpointCount } from './App';

describe('buildUsageRows', () => {
  it('flattens daily API usage into date and endpoint rows', () => {
    const usage = {
      total: {
        '/api/v3/(ip_addresses)': 4,
      },
      daily: {
        '2026-08-11': {},
        '2026-08-12': {
          '/api/v3/(ip_addresses)': 4,
        },
        '2026-08-13': {},
      },
    };

    expect(buildUsageRows(usage)).toEqual([
      { date: '2026-08-11', endpoint: 'No activity', calls: 0 },
      { date: '2026-08-12', endpoint: '/api/v3/(ip_addresses)', calls: 4 },
      { date: '2026-08-13', endpoint: 'No activity', calls: 0 },
    ]);
  });
});

describe('getActiveEndpointCount', () => {
  it('counts unique endpoints with requests and ignores no-activity rows', () => {
    expect(getActiveEndpointCount([
      { date: '2026-08-11', endpoint: '/api/v3/ip_addresses', calls: 2 },
      { date: '2026-08-12', endpoint: '/api/v3/ip_addresses', calls: 3 },
      { date: '2026-08-12', endpoint: '/api/v3/domains', calls: 0 },
      { date: '2026-08-13', endpoint: 'No activity', calls: 0 },
    ])).toBe(1);
  });
});
