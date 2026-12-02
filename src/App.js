import { lazy, Suspense, useEffect, useState } from 'react';
import './App.css';
import PAGE_METADATA from './pageMetadata.json';

const UsageCharts = lazy(() => import('./UsageCharts'));

const ROUTES = {
  home: '/',
  features: '/features',
  dashboard: '/dashboard',
  docs: '/docs',
  about: '/about',
  privacy: '/privacy',
  inspector: '/inspector',
  analytics: '/dashboard/analytics',
  notFound: '/404',
};

const BULK_IP_LAB_URL = 'https://bulkiplab.com';
const BULK_IP_LAB_LOOKUP_URL = `${BULK_IP_LAB_URL}/ip-lookup`;

function getPageFromPath(pathname) {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return Object.keys(ROUTES).find((page) => ROUTES[page] === normalizedPath) || 'notFound';
}

export function buildUsageRows(apiUsageResponse) {
  const daily = apiUsageResponse?.daily || apiUsageResponse?.data?.daily || {};
  const rows = [];

  Object.keys(daily)
    .sort()
    .forEach((date) => {
      const endpointUsage = daily[date] || {};
      const entries = Object.entries(endpointUsage);

      if (entries.length === 0) {
        rows.push({ date, endpoint: 'No activity', calls: 0 });
        return;
      }

      entries.forEach(([endpoint, value]) => {
        rows.push({
          date,
          endpoint,
          calls: Number(value) || 0,
        });
      });
    });

  return rows;
}

export function getActiveEndpointCount(usageRows) {
  return new Set(
    usageRows
      .filter((row) => row.endpoint !== 'No activity' && Number(row.calls) > 0)
      .map((row) => row.endpoint)
  ).size;
}

export function getDailySummary(results) {
  const dailyData = {};

  results
    .filter((result) => result.status === 'Success')
    .forEach((result) => {
      result.usageRows.forEach((row) => {
        if (!dailyData[row.date]) {
          dailyData[row.date] = 0;
        }
        dailyData[row.date] += Number(row.calls) || 0;
      });
    });

  return Object.entries(dailyData)
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, calls]) => ({
      date,
      calls,
    }));
}

export function getEndpointBreakdown(results) {
  const endpointData = {};

  results
    .filter((result) => result.status === 'Success')
    .forEach((result) => {
      result.usageRows.forEach((row) => {
        if (row.endpoint !== 'No activity') {
          if (!endpointData[row.endpoint]) {
            endpointData[row.endpoint] = 0;
          }
          endpointData[row.endpoint] += Number(row.calls) || 0;
        }
      });
    });

  return Object.entries(endpointData)
    .map(([endpoint, calls]) => ({
      name: endpoint,
      value: calls,
    }))
    .sort((a, b) => b.value - a.value);
}

export function getTopEndpoints(results, limit = 10) {
  const endpointData = {};

  results
    .filter((result) => result.status === 'Success')
    .forEach((result) => {
      result.usageRows.forEach((row) => {
        if (row.endpoint !== 'No activity') {
          if (!endpointData[row.endpoint]) {
            endpointData[row.endpoint] = 0;
          }
          endpointData[row.endpoint] += Number(row.calls) || 0;
        }
      });
    });

  return Object.entries(endpointData)
    .map(([endpoint, calls]) => ({
      endpoint,
      calls,
    }))
    .sort((a, b) => b.calls - a.calls)
    .slice(0, limit);
}

export function getApiKeyComparison(results) {
  return results
    .filter((result) => result.status === 'Success')
    .map((result) => ({
      apiKey: result.apiKey,
      requests: result.totalRequests,
      endpoints: result.activeEndpoints,
    }));
}

export function getCumulativeUsage(results) {
  const dailySummary = getDailySummary(results);
  let cumulative = 0;

  return dailySummary.map((item) => {
    cumulative += item.calls;
    return {
      date: item.date,
      calls: item.calls,
      cumulative,
    };
  });
}

function App() {
  const [apiKeys, setApiKeys] = useState('');
  const [showApiKeys, setShowApiKeys] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rangeType, setRangeType] = useState('today');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(() => getPageFromPath(window.location.pathname));

  const navigate = (event, page) => {
    if (event) {
      event.preventDefault();
    }

    const path = ROUTES[page];
    if (window.location.pathname !== path) {
      window.history.pushState({ page }, '', path);
    }
    setCurrentPage(page);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const handlePopState = () => setCurrentPage(getPageFromPath(window.location.pathname));
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const metadata = PAGE_METADATA[currentPage] || PAGE_METADATA.home;
    document.title = metadata.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', metadata.description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', metadata.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', metadata.description);
    document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', metadata.title);
    document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', metadata.description);
    document.querySelector('meta[name="robots"]')?.setAttribute(
      'content',
      currentPage === 'notFound' || currentPage === 'analytics'
        ? 'noindex, nofollow'
        : 'index, follow'
    );

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `${window.location.origin}${window.location.pathname}`);

    let openGraphUrl = document.querySelector('meta[property="og:url"]');
    if (!openGraphUrl) {
      openGraphUrl = document.createElement('meta');
      openGraphUrl.setAttribute('property', 'og:url');
      document.head.appendChild(openGraphUrl);
    }
    openGraphUrl.setAttribute('content', `${window.location.origin}${window.location.pathname}`);
  }, [currentPage]);

  useEffect(() => {
    if (currentPage === 'analytics' && results.length === 0) {
      window.history.replaceState({ page: 'dashboard' }, '', ROUTES.dashboard);
      setCurrentPage('dashboard');
    }
  }, [currentPage, results.length]);

  if (currentPage === 'inspector') {
    return <ThreatIntelInspector onBack={(event) => navigate(event, 'dashboard')} onNavigate={navigate} />;
  }

  if (['features', 'docs', 'about', 'privacy', 'notFound'].includes(currentPage)) {
    return <PublicContentPage page={currentPage} onNavigate={navigate} />;
  }

  const formatLocalDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getDateRange = () => {
    if (rangeType === 'today') {
      const today = formatLocalDate(new Date());
      return { start: today, end: today };
    }

    if (rangeType === 'week') {
      const end = new Date();
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      return {
        start: formatLocalDate(start),
        end: formatLocalDate(end),
      };
    }

    if (rangeType === 'month') {
      const end = new Date();
      const start = new Date(end);
      start.setDate(start.getDate() - 29);
      return {
        start: formatLocalDate(start),
        end: formatLocalDate(end),
      };
    }

    if (rangeType === 'custom') {
      return { start: customStartDate, end: customEndDate };
    }

    return { start: '', end: '' };
  };

  const handleFetchData = async () => {
    if (!apiKeys.trim()) {
      setError('Please enter at least one API key');
      return;
    }

    const dateObj = getDateRange();
    if (!dateObj.start || !dateObj.end) {
      setError('Please choose a valid date range');
      return;
    }

    const start = Date.parse(`${dateObj.start}T00:00:00.000Z`);
    const end = Date.parse(`${dateObj.end}T00:00:00.000Z`);
    const rangeDays = Math.floor((end - start) / (24 * 60 * 60 * 1000)) + 1;
    if (Number.isNaN(rangeDays) || rangeDays < 1 || rangeDays > 30) {
      setError('Choose a date range of 30 days or less. VirusTotal only provides usage data for the last 60 days.');
      return;
    }

    const keys = apiKeys.split(',').map((key) => key.trim()).filter(Boolean);
    if (keys.length === 0) {
      setError('Enter at least one valid API key.');
      return;
    }

    setLoading(true);
    setError('');
    setResults([]);
    const newResults = [];

    try {
      for (const apiKey of keys) {
        try {
          const response = await fetch('/api/getVirusTotal', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              apiKey,
              startDate: dateObj.start,
              endDate: dateObj.end,
            }),
          });

          const contentType = response.headers.get('content-type') || '';
          if (!contentType.toLowerCase().includes('application/json')) {
            throw new Error(
              'The API route returned a web page instead of JSON. Stop `npm start` and run `npx vercel dev` from the project folder so the VirusTotal API route is available.'
            );
          }

          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.error || `HTTP ${response.status}: ${response.statusText}`);
          }

          const totalData = data.total || data.data?.total || {};
          const usageRows = buildUsageRows(data);
          const totalConsumption = usageRows.reduce((sum, row) => sum + (Number(row.calls) || 0), 0);
          const uniqueEndpoints = Object.keys(totalData).length;
          const endpointSummary = Object.keys(totalData).length > 0
            ? Object.entries(totalData).map(([key, val]) => `${key}: ${val}`).join(', ')
            : 'No activity';

          newResults.push({
            apiKey: apiKey.substring(0, 8) + '***',
            status: 'Success',
            totalRequests: totalConsumption,
            activeEndpoints: uniqueEndpoints,
            range: `${dateObj.start} → ${dateObj.end}`,
            endpoints: endpointSummary,
            usageRows,
          });
        } catch (err) {
          newResults.push({
            apiKey: apiKey.substring(0, 8) + '***',
            status: 'Error',
            totalRequests: 'N/A',
            activeEndpoints: 'N/A',
            range: `${dateObj.start} → ${dateObj.end}`,
            endpoints: err.message,
            usageRows: [],
          });
        }
      }
      setResults(newResults);
    } finally {
      setLoading(false);
    }
  };

  const totalRequests = results
    .filter((result) => result.status === 'Success')
    .reduce((sum, result) => sum + (Number(result.totalRequests) || 0), 0);

  const totalActiveEndpoints = getActiveEndpointCount(
    results
      .filter((result) => result.status === 'Success')
      .flatMap((result) => result.usageRows)
  );

  const dailySummaryData = getDailySummary(results);
  const endpointBreakdown = getEndpointBreakdown(results);
  const topEndpoints = getTopEndpoints(results);
  const apiKeyComparison = getApiKeyComparison(results);
  const cumulativeUsage = getCumulativeUsage(results);

  if (currentPage === 'analytics' && results.length > 0) {
    return (
      <div className="App">
        <SiteHeader onNavigate={navigate} activePage="analytics" />
        <main className="container analytics-page">
          <div className="page-header">
            <h1>Analytics & Insights</h1>
            <button onClick={(event) => navigate(event, 'dashboard')} className="btn-nav">← Back to Dashboard</button>
          </div>

          <Suspense fallback={<div className="chart-section" role="status">Loading charts…</div>}>
            <UsageCharts
              mode="analytics"
              topEndpoints={topEndpoints}
              endpointBreakdown={endpointBreakdown}
              cumulativeUsage={cumulativeUsage}
              apiKeyComparison={apiKeyComparison}
            />
          </Suspense>
        </main>
        <SiteFooter onNavigate={navigate} />
      </div>
    );
  }

  return (
    <div className={`App ${currentPage === 'dashboard' ? 'dashboard-page' : 'home-page'}`}>
      <SiteHeader onNavigate={navigate} activePage={currentPage} />

      <main>
        {currentPage === 'home' && <section className="hero container" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow">USAGE HISTORY · THREAT LOOKUPS</span>
            <h1 id="hero-title">
              Track VirusTotal API usage <span className="hero-highlight">by date and endpoint.</span>
            </h1>
            <p>
              See where your VirusTotal requests went, day by day. VTLab shows historical usage—not remaining quota.
              Need to check a list of IPs? BulkIPLab handles that in one lookup.
            </p>
            <div className="hero-actions">
              <a className="btn-primary" href={ROUTES.dashboard} onClick={(event) => navigate(event, 'dashboard')}>Check VirusTotal API usage <span aria-hidden="true">→</span></a>
              <a className="btn-secondary" href={BULK_IP_LAB_LOOKUP_URL} target="_blank" rel="noopener noreferrer">Run a bulk IP lookup <span aria-hidden="true">↗</span></a>
            </div>
            <ul className="hero-tags" aria-label="Supported services">
              <li>VirusTotal usage</li>
              <li>AbuseIPDB</li>
              <li>Kaspersky OpenTIP</li>
            </ul>
          </div>
          <aside className="hero-preview" aria-label="Illustrative VTLab usage report preview; figures are sample data">
            <div className="report-window">
              <div className="report-topbar">
                <span className="report-mark" aria-hidden="true">VT</span>
                <div className="report-heading">
                  <strong>Usage report</strong>
                  <span>ILLUSTRATIVE DATA</span>
                </div>
                <span className="report-range">LAST 7 DAYS</span>
              </div>
              <div className="report-summary">
                <div className="report-total">
                  <span>Requests recorded</span>
                  <strong>1,248</strong>
                  <small>example total</small>
                </div>
                <div className="report-endpoints">
                  <span className="report-status-dot" aria-hidden="true"></span>
                  <span>Across<br /><strong>6 endpoints</strong></span>
                </div>
              </div>
              <div className="report-chart-title">
                <span>Daily activity</span>
                <span>Example view</span>
              </div>
              <div className="report-bars" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
              </div>
              <div className="report-days" aria-hidden="true">
                <span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span>
              </div>
              <div className="report-caption">
                <span className="report-caption-mark" aria-hidden="true">i</span>
                Sample layout only — reports use your API data.
              </div>
            </div>
          </aside>
        </section>}

        {currentPage === 'home' && <section className="bulkiplab-banner container" aria-labelledby="bulkiplab-title">
          <div className="bulkiplab-mark" aria-hidden="true">IP</div>
          <div className="bulkiplab-copy">
            <span className="eyebrow">FOR BULK IP TRIAGE</span>
            <h2 id="bulkiplab-title">Working with a list of addresses?</h2>
            <p>BulkIPLab compares available VirusTotal, AbuseIPDB, and Kaspersky results for multiple IPv4 addresses, with network context and CSV export.</p>
          </div>
          <a className="bulkiplab-cta" href={BULK_IP_LAB_LOOKUP_URL} target="_blank" rel="noopener noreferrer">
            Run a bulk lookup <span aria-hidden="true">↗</span>
          </a>
        </section>}

        {currentPage === 'dashboard' && <section className="container tool-area" id="tools" aria-labelledby="tools-title">
          <div className="tool-title-row">
            <div>
              <span className="eyebrow">USAGE DASHBOARD</span>
              {currentPage === 'dashboard'
                ? <h1 id="tools-title">VirusTotal API usage</h1>
                : <h2 id="tools-title">VirusTotal API usage</h2>}
              <p>Review request totals and endpoint activity for the date range you choose.</p>
            </div>
            <div className="page-actions">
              <button onClick={(event) => navigate(event, 'inspector')} className="btn-nav">API Inspector</button>
              {results.length > 0 && (
                <button onClick={(event) => navigate(event, 'analytics')} className="btn-nav">Analytics →</button>
              )}
            </div>
          </div>

        <div className="input-section">
          <div className="section-heading">
            <span className="eyebrow">REPORT SETUP</span>
            <h2>Build a usage report</h2>
            <p>Choose the API key and time period you want to review.</p>
          </div>
          <div className="usage-form-grid">
            <div className="usage-key-field">
              <label htmlFor="apiKeys">VirusTotal API key(s)</label>
              <div className="api-key-control">
                <input
                  id="apiKeys"
                  type={showApiKeys ? 'text' : 'password'}
                  value={apiKeys}
                  onChange={(e) => setApiKeys(e.target.value)}
                  placeholder="Paste one or more API keys"
                  className="api-input api-key-input"
                  autoComplete="off"
                  spellCheck="false"
                  aria-describedby="apiKeysHelp"
                />
                <button
                  type="button"
                  className="api-key-toggle"
                  onClick={() => setShowApiKeys((visible) => !visible)}
                  aria-label={showApiKeys ? 'Hide API keys' : 'Show API keys'}
                  aria-pressed={showApiKeys}
                >
                  {showApiKeys ? 'Hide' : 'Show'}
                </button>
              </div>
              <p id="apiKeysHelp" className="field-help">Separate multiple keys with commas. Only the first 8 characters appear in results.</p>
            </div>

            <div className="usage-period-field">
              <label htmlFor="rangeType">Reporting period</label>
              <select
                id="rangeType"
                value={rangeType}
                onChange={(e) => setRangeType(e.target.value)}
                className="range-select"
              >
                <option value="today">Today</option>
                <option value="week">Last 7 days</option>
                <option value="month">Last 30 days</option>
                <option value="custom">Custom range</option>
              </select>

              {rangeType === 'custom' ? (
                <div className="custom-dates">
                  <div>
                    <label htmlFor="customStartDate">Start date</label>
                    <input
                      id="customStartDate"
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="date-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="customEndDate">End date</label>
                    <input
                      id="customEndDate"
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="date-input"
                    />
                  </div>
                </div>
              ) : (
                <p className="field-help">Choose a preset or set a custom range of up to 30 days.</p>
              )}
            </div>
          </div>

          <div className="usage-form-footer">
            <p className="security-note">Your key is sent to the server-side route for this request. Use a deployment you trust.</p>
            <button onClick={handleFetchData} disabled={loading} className="btn-fetch" aria-busy={loading}>
              {loading ? 'Fetching report…' : 'Fetch usage report'}
            </button>
          </div>
        </div>

        {error && <div className="error-message" role="alert">{error}</div>}

        {results.length === 0 && !loading && !error && (
          <section className="empty-report-state" aria-label="Report preview">
            <span className="empty-report-mark" aria-hidden="true">01</span>
            <div>
              <h2>Your report will appear here</h2>
              <p>Enter a VirusTotal API key, choose a reporting period, then fetch the report to see request trends and endpoint details.</p>
            </div>
            <span className="empty-report-status">Waiting for a report</span>
          </section>
        )}

        {results.length > 0 && (
          <section className="results-section" aria-labelledby="results-title">
            <header className="results-heading">
              <div>
                <span className="eyebrow">YOUR REPORT</span>
                <h2 id="results-title">Usage overview</h2>
                <p>Activity returned by VirusTotal for the selected API keys.</p>
              </div>
              <div className="report-period">
                <span>REPORTING PERIOD</span>
                <strong>{getDateRange().start || '—'} <span>to</span> {getDateRange().end || '—'}</strong>
              </div>
            </header>

            <div className="stats-grid">
              <article className="stat-card">
                <span className="stat-label">Total requests</span>
                <strong>{totalRequests.toLocaleString()}</strong>
                <small>Across successful keys</small>
              </article>
              <article className="stat-card">
                <span className="stat-label">Unique endpoints</span>
                <strong>{totalActiveEndpoints.toLocaleString()}</strong>
                <small>Across all successful keys</small>
              </article>
              <article className="stat-card">
                <span className="stat-label">Keys checked</span>
                <strong>{results.length.toLocaleString()}</strong>
                <small>{results.filter((result) => result.status === 'Success').length} successful</small>
              </article>
            </div>

            {dailySummaryData.length > 0 && (
              <Suspense fallback={<div className="chart-section" role="status">Loading chart…</div>}>
                <UsageCharts mode="daily" dailySummaryData={dailySummaryData} />
              </Suspense>
            )}

            <div className="key-results-heading">
              <div>
                <h3>Results by API key</h3>
                <p>Keys are shortened for display.</p>
              </div>
              <span>{results.length} {results.length === 1 ? 'key' : 'keys'}</span>
            </div>

            <div className="key-result-list">
              {results.map((result, idx) => {
                const isSuccess = result.status === 'Success';
                const activeEndpointCount = getActiveEndpointCount(result.usageRows);
                const daysWithActivity = new Set(
                  result.usageRows
                    .filter((row) => row.endpoint !== 'No activity' && Number(row.calls) > 0)
                    .map((row) => row.date)
                ).size;

                return (
                  <article
                    key={`${result.apiKey}-${idx}`}
                    className={`key-result-card ${isSuccess ? 'is-success' : 'is-error'}`}
                  >
                    <header className="key-result-header">
                      <div className="key-identity">
                        <span className="key-result-mark" aria-hidden="true">VT</span>
                        <div>
                          <span>API key {idx + 1}</span>
                          <strong>{result.apiKey}</strong>
                        </div>
                      </div>
                      <span className={`key-status ${isSuccess ? 'is-success' : 'is-error'}`}>
                        <span aria-hidden="true"></span>
                        {isSuccess ? 'Retrieved' : 'Request failed'}
                      </span>
                    </header>

                    {isSuccess ? (
                      <>
                        <div className="key-result-metrics">
                          <div>
                            <span>Requests</span>
                            <strong>{Number(result.totalRequests).toLocaleString()}</strong>
                          </div>
                          <div>
                            <span>Active endpoints</span>
                            <strong>{activeEndpointCount.toLocaleString()}</strong>
                          </div>
                          <div>
                            <span>Days with activity</span>
                            <strong>{daysWithActivity.toLocaleString()}</strong>
                          </div>
                        </div>
                        <details className="key-activity">
                          <summary>
                            <span>Daily endpoint breakdown</span>
                            <span>{result.usageRows.length} {result.usageRows.length === 1 ? 'row' : 'rows'}</span>
                          </summary>
                          <div className="table-scroll">
                            <table className="results-table details-table">
                              <thead>
                                <tr>
                                  <th scope="col">Date</th>
                                  <th scope="col">Endpoint</th>
                                  <th scope="col">Requests</th>
                                </tr>
                              </thead>
                              <tbody>
                                {result.usageRows.length > 0 ? (
                                  result.usageRows.map((row, rowIndex) => (
                                    <tr key={`${result.apiKey}-${row.date}-${row.endpoint}-${rowIndex}`}>
                                      <td>{row.date}</td>
                                      <td>{row.endpoint}</td>
                                      <td className="consumption">{Number(row.calls).toLocaleString()}</td>
                                    </tr>
                                  ))
                                ) : (
                                  <tr>
                                    <td colSpan="3">No usage data found for this date range.</td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      </>
                    ) : (
                      <div className="key-error-detail">
                        <strong>We couldn’t retrieve usage for this key.</strong>
                        <p>{result.endpoints}</p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
        </section>}

        {currentPage === 'home' && <><section className="content-section" id="features" aria-labelledby="features-title">
          <div className="content-inner">
            <div className="section-intro">
              <span className="eyebrow">BUILT FOR CLARITY</span>
              <h2 id="features-title">The essentials for API and threat visibility.</h2>
              <p>Move from raw usage information to a clear summary you can act on.</p>
            </div>
            <div className="feature-grid">
              <article className="feature-card">
                <span className="feature-number">01</span>
                <h3>Understand API usage</h3>
                <p>Check VirusTotal request totals across one or more API keys and a selected date range.</p>
              </article>
              <article className="feature-card">
                <span className="feature-number">02</span>
                <h3>See endpoint trends</h3>
                <p>Explore daily activity, endpoint breakdowns, and comparisons in clear charts.</p>
              </article>
              <article className="feature-card">
                <span className="feature-number">03</span>
                <h3>Inspect indicators</h3>
                <p>Send IP, domain, URL, or file-hash lookups to supported threat-intelligence providers.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="content-section steps-section" id="how-it-works" aria-labelledby="steps-title">
          <div className="content-inner steps-layout">
            <div className="section-intro">
              <span className="eyebrow">A SIMPLE WORKFLOW</span>
              <h2 id="steps-title">From API key to useful insight in three steps.</h2>
              <p>Use your own provider credentials to retrieve the information you need.</p>
            </div>
            <ol className="steps-list">
              <li><span>1</span><div><h3>Enter your API key</h3><p>Paste one or more VirusTotal keys in the usage dashboard.</p></div></li>
              <li><span>2</span><div><h3>Choose a date range</h3><p>Select today, the last 7 or 30 days, or a custom range of up to 30 days.</p></div></li>
              <li><span>3</span><div><h3>Review the results</h3><p>Use summaries and charts to understand totals and endpoint activity.</p></div></li>
            </ol>
          </div>
        </section>

        <section className="content-section faq-section" id="faq" aria-labelledby="faq-title">
          <div className="content-inner faq-layout">
            <div className="section-intro">
              <span className="eyebrow">GOOD TO KNOW</span>
              <h2 id="faq-title">Frequently asked questions</h2>
            </div>
            <div className="faq-list">
              {PAGE_METADATA.home.faq.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>
                    {item.answer}
                    {item.sourceUrl && (
                      <> <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.sourceLabel}</a>.</>
                    )}
                  </p>
                </details>
              ))}
              <details>
                <summary>Why do API requests require a server route?</summary>
                <p>The server-side routes keep provider calls out of direct browser-to-provider requests. For local development, run <code>npx vercel dev</code> so the API routes are available.</p>
              </details>
            </div>
          </div>
        </section></>}
      </main>

      <SiteFooter onNavigate={navigate} />
    </div>
  );
}

function PageLink({ page, onNavigate, className, children, ...linkProps }) {
  return (
    <a
      href={ROUTES[page]}
      className={className}
      {...linkProps}
      onClick={(event) => onNavigate(event, page)}
    >
      {children}
    </a>
  );
}

function SiteHeader({ onNavigate, activePage }) {
  return (
    <header className="site-header container" id="top">
      <PageLink page="home" onNavigate={onNavigate} className="brand-link" aria-label="VTLab home">
        <span className="brand-mark" aria-hidden="true">VT</span>
        <span className="brand-name">VTLab</span>
      </PageLink>
      <nav className="site-nav" aria-label="Main navigation">
        {[
          ['home', 'Home'],
          ['features', 'Features'],
          ['docs', 'Docs'],
          ['about', 'About'],
          ['inspector', 'API Inspector'],
        ].map(([page, label]) => (
          <PageLink
            key={page}
            page={page}
            onNavigate={onNavigate}
            aria-current={activePage === page ? 'page' : undefined}
          >
            {label}
          </PageLink>
        ))}
        <a className="bulkiplab-nav-link" href={BULK_IP_LAB_LOOKUP_URL} target="_blank" rel="noopener noreferrer">Bulk IP lookup <span aria-hidden="true">↗</span></a>
        <PageLink page="dashboard" onNavigate={onNavigate} className="site-nav-cta">Open dashboard</PageLink>
      </nav>
    </header>
  );
}

function SiteFooter({ onNavigate }) {
  return (
    <footer className="site-footer">
      <div className="content-inner footer-inner">
        <PageLink page="home" onNavigate={onNavigate} className="brand-link" aria-label="VTLab home">
          <span className="brand-mark" aria-hidden="true">VT</span>
          <span className="brand-name">VTLab</span>
        </PageLink>
        <p>© {new Date().getFullYear()} Nishant Thakur. All rights reserved.</p>
        <nav className="footer-nav" aria-label="Footer navigation">
          <PageLink page="docs" onNavigate={onNavigate}>Documentation</PageLink>
          <PageLink page="privacy" onNavigate={onNavigate}>Privacy</PageLink>
          <PageLink page="dashboard" onNavigate={onNavigate}>API dashboard</PageLink>
          <a href={BULK_IP_LAB_URL} target="_blank" rel="noopener noreferrer">BulkIPLab</a>
        </nav>
      </div>
    </footer>
  );
}

function PublicContentPage({ page, onNavigate }) {
  const pageContent = {
    features: {
      eyebrow: 'WHAT YOU CAN DO',
      title: 'Purpose-built tools for API visibility.',
      intro: 'VTLab brings usage reporting and indicator lookups into one clear workspace, using your own provider API keys.',
    },
    docs: {
      eyebrow: 'GETTING STARTED',
      title: 'VTLab documentation',
      intro: 'Learn how to run usage reports, inspect indicators, and understand what happens to your API requests.',
    },
    about: {
      eyebrow: 'ABOUT THE PROJECT',
      title: 'A focused workspace for threat intelligence.',
      intro: 'VTLab combines a VirusTotal API usage dashboard with a small inspector for supported threat-intelligence providers.',
    },
    privacy: {
      eyebrow: 'DATA & CREDENTIALS',
      title: 'Privacy and API key handling.',
      intro: 'Know where your keys go when you run a report or submit an indicator lookup.',
    },
    notFound: {
      eyebrow: '404 · PAGE NOT FOUND',
      title: 'We couldn’t find that page.',
      intro: 'The link may be incorrect, or the page may have moved. Return home or open the API dashboard.',
    },
  }[page];

  return (
    <div className="App static-page">
      <SiteHeader onNavigate={onNavigate} activePage={page} />
      <main className="container public-page">
        <header className="public-page-heading">
          <span className="eyebrow">{pageContent.eyebrow}</span>
          <h1>{pageContent.title}</h1>
          <p>{pageContent.intro}</p>
        </header>

        {page === 'features' && (
          <>
            <div className="feature-grid public-feature-grid">
              <article className="feature-card">
                <span className="feature-number">01 · USAGE</span>
                <h2>One report for multiple API keys</h2>
                <p>Submit comma-separated VirusTotal API keys and compare their usage for the same selected date range.</p>
                <p>Results include request totals, endpoint counts, status, and a per-day endpoint table.</p>
              </article>
              <article className="feature-card">
                <span className="feature-number">02 · ANALYTICS</span>
                <h2>Make usage easier to read</h2>
                <p>Charts summarize daily calls, endpoint share, cumulative activity, and key comparisons after you fetch data.</p>
                <p>Choose today, the last 7 days, the last 30 days, or a custom range of up to 30 days.</p>
              </article>
              <article className="feature-card">
                <span className="feature-number">03 · INSPECTION</span>
                <h2>Inspect common indicators</h2>
                <p>Use AbuseIPDB for IP checks or Kaspersky OpenTIP for IP addresses, domains, URLs, and file hashes.</p>
                <p>Review the upstream status and raw response in the API Inspector.</p>
              </article>
            </div>
            <section className="provider-section">
              <h2>Provider integrations</h2>
              <div className="provider-grid">
                <article><h3>VirusTotal</h3><p>Retrieve API usage totals and daily endpoint activity for the keys you provide.</p></article>
                <article><h3>AbuseIPDB</h3><p>Check an IP address with a selectable report-age window and optional verbose reports.</p></article>
                <article><h3>Kaspersky OpenTIP</h3><p>Search supported IP, domain, URL, and hash indicators through the OpenTIP API.</p></article>
              </div>
            </section>
          </>
        )}

        {page === 'docs' && (
          <div className="documentation-content">
            <section className="doc-section">
              <h2>VirusTotal API usage vs. quota: the short answer</h2>
              <p><strong>Usage</strong> is the historical request activity returned for the keys and dates you query. <strong>Quota</strong> is the account- and plan-specific allowance. VTLab reports usage; it cannot tell you how many requests remain or when your allowance resets.</p>
              <p>VTLab accepts a maximum 30-day range per report and checks dates against the recent 60-day usage window. For current account and API details, use the <a href="https://docs.virustotal.com/reference/overview" target="_blank" rel="noreferrer">official VirusTotal API documentation</a> and your VirusTotal account.</p>
            </section>
            <section className="doc-section">
              <h2>How to check VirusTotal API usage</h2>
              <ol>
                <li>Open the API dashboard and enter one or more VirusTotal API keys, separated by commas.</li>
                <li>Choose a date range. Custom ranges must be 30 days or shorter.</li>
                <li>Select <strong>Fetch Usage Data</strong> to view the summary, daily chart, and endpoint details.</li>
              </ol>
              <p>Only the first eight characters of each key appear in the results table.</p>
            </section>
            <section className="doc-section">
              <h2>Usage reports and API quota</h2>
              <p>VTLab summarizes API requests reported by VirusTotal for the selected period. It does not retrieve your account’s remaining quota, subscription limits, or reset time.</p>
              <p>Usage and quota are related, but they are not the same measurement. Check your VirusTotal account and the <a href="https://docs.virustotal.com/reference/overview" target="_blank" rel="noreferrer">official API documentation</a> for provider-specific information.</p>
            </section>
            <section className="doc-section">
              <h2>Inspect a threat indicator</h2>
              <ol>
                <li>Open API Inspector and choose AbuseIPDB or Kaspersky OpenTIP.</li>
                <li>Enter the provider API key and a supported indicator.</li>
                <li>Submit the request to view its upstream status, headers, and response body.</li>
              </ol>
              <p>AbuseIPDB accepts IP addresses. Kaspersky OpenTIP supports IP, domain, URL, and file hash searches.</p>
            </section>
            <section className="doc-section">
              <h2>Run locally with API routes</h2>
              <p>The React development server alone does not provide the project’s server-side API routes. From the project folder run:</p>
              <pre><code>npx vercel dev</code></pre>
              <p>This starts the frontend together with the local Vercel functions used to call the providers.</p>
            </section>
          </div>
        )}

        {page === 'about' && (
          <div className="text-content-panel">
            <h2>Why VTLab exists</h2>
            <p>Security work often involves checking both service usage and individual indicators. VTLab puts those specific workflows behind a straightforward interface without changing the providers’ data or inventing its own threat verdicts.</p>
            <h2>Use your own provider access</h2>
            <p>VTLab sends requests through its server-side routes to VirusTotal, AbuseIPDB, or Kaspersky OpenTIP. Provider access, response content, and usage limits remain subject to each provider’s account and terms.</p>
            <div className="page-cta">
              <PageLink page="dashboard" onNavigate={onNavigate} className="btn-primary">Open the API dashboard</PageLink>
              <PageLink page="docs" onNavigate={onNavigate} className="btn-secondary">Read the documentation</PageLink>
            </div>
          </div>
        )}

        {page === 'privacy' && (
          <div className="text-content-panel">
            <h2>How requests work</h2>
            <p>When you submit a request, the browser sends the relevant API key and query to a VTLab server-side route. That route forwards the request to the selected provider and returns its response to your browser.</p>
            <h2>Storage in this application</h2>
            <p>The current app has no user accounts or database and does not write API keys to persistent browser storage. Keys remain in page memory while the page is open. The API routes do not intentionally save submitted keys.</p>
            <h2>Provider and hosting services</h2>
            <p>Your VTLab hosting provider and the selected API provider process requests as part of delivering the service and may have their own logging, retention, and privacy practices. Review those policies and use a deployment you trust. Do not enter credentials into a public or untrusted deployment.</p>
            <p>This page describes the behavior of the current application code; it is not a substitute for reviewing the policies of your deployment host or API providers.</p>
          </div>
        )}

        {page === 'notFound' && (
          <div className="page-cta">
            <PageLink page="home" onNavigate={onNavigate} className="btn-primary">Go to VTLab home</PageLink>
            <PageLink page="dashboard" onNavigate={onNavigate} className="btn-secondary">Open the dashboard</PageLink>
          </div>
        )}

        {(page === 'features' || page === 'docs') && (
          <div className="page-cta">
            <PageLink page="dashboard" onNavigate={onNavigate} className="btn-primary">Open the API dashboard</PageLink>
            <PageLink page="inspector" onNavigate={onNavigate} className="btn-secondary">Open API Inspector</PageLink>
          </div>
        )}
      </main>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}

function ThreatIntelInspector({ onBack, onNavigate }) {
  const [provider, setProvider] = useState('abuseipdb');
  const [apiKey, setApiKey] = useState('');
  const [indicator, setIndicator] = useState('');
  const [indicatorType, setIndicatorType] = useState('ip');
  const [maxAgeInDays, setMaxAgeInDays] = useState('30');
  const [verbose, setVerbose] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleInspect = async (event) => {
    event.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);

    try {
      const response = await fetch('/api/inspectThreatIntel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          apiKey,
          indicator,
          indicatorType,
          maxAgeInDays: Number(maxAgeInDays),
          verbose,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        throw new Error(
          'The API route returned a web page instead of JSON. Stop `npm start` and run `npx vercel dev` from the project folder.'
        );
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: ${response.statusText}`);
      }
      setResult(data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="App">
      <SiteHeader onNavigate={onNavigate} activePage="inspector" />
      <main className="container inspector-page">
        <div className="page-header">
          <h1>Threat Intelligence API Inspector</h1>
          <button onClick={onBack} className="btn-nav">← Back to Dashboard</button>
        </div>
        <p className="subtitle">Look up an IP, domain, URL, or file hash with AbuseIPDB or Kaspersky OpenTIP.</p>

        <form className="input-section" onSubmit={handleInspect}>
          <div className="section-heading">
            <span className="eyebrow">THREAT LOOKUP</span>
            <h2>Inspect an indicator</h2>
            <p>Choose a provider, enter its API key, then submit an indicator.</p>
          </div>
          <label htmlFor="inspector-provider">Provider</label>
          <select
            id="inspector-provider"
            className="range-select"
            value={provider}
            onChange={(event) => {
              setProvider(event.target.value);
            }}
          >
            <option value="abuseipdb">AbuseIPDB</option>
            <option value="kaspersky">Kaspersky OpenTIP</option>
          </select>

          <label htmlFor="inspector-api-key">API key</label>
          <input
            id="inspector-api-key"
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            className="date-input"
            required
          />

          {provider === 'kaspersky' && (
            <>
              <label htmlFor="inspector-type">Indicator type</label>
              <select
                id="inspector-type"
                className="range-select"
                value={indicatorType}
                onChange={(event) => setIndicatorType(event.target.value)}
              >
                <option value="ip">IP address</option>
                <option value="domain">Domain</option>
                <option value="url">URL</option>
                <option value="hash">File hash</option>
              </select>
            </>
          )}

          <label htmlFor="inspector-indicator">
            {provider === 'abuseipdb' ? 'IP address' : 'Indicator'}
          </label>
          <input
            id="inspector-indicator"
            type="text"
            value={indicator}
            onChange={(event) => setIndicator(event.target.value)}
            className="date-input"
            required
          />

          {provider === 'abuseipdb' && (
            <div className="inspector-options">
              <label htmlFor="inspector-age">Report age (days, 1–365)</label>
              <input
                id="inspector-age"
                type="number"
                min="1"
                max="365"
                value={maxAgeInDays}
                onChange={(event) => setMaxAgeInDays(event.target.value)}
                className="date-input"
              />
              <label className="checkbox-label" htmlFor="inspector-verbose">
                <input
                  id="inspector-verbose"
                  type="checkbox"
                  checked={verbose}
                  onChange={(event) => setVerbose(event.target.checked)}
                />
                Include verbose reports
              </label>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-fetch" aria-busy={loading}>
            {loading ? 'Requesting…' : 'Send API Request'}
          </button>
        </form>

        <p className="security-note">Your API key is sent to the server-side route and redacted from the request details shown below.</p>
        {error && <div className="error-message" role="alert">{error}</div>}

        {result && (
          <section className="inspector-results" aria-live="polite">
            <h2>Request</h2>
            <p><strong>GET</strong> <code>{result.request.url}</code></p>
            <pre>{JSON.stringify(result.request.headers, null, 2)}</pre>
            <h2>
              Upstream response: {result.response.status} {result.response.statusText}
            </h2>
            <h3>Response headers</h3>
            <pre>{JSON.stringify(result.response.headers, null, 2)}</pre>
            <h3>Raw response body</h3>
            <pre className="raw-body">{result.response.body}</pre>
          </section>
        )}
      </main>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}

export default App;
