import { useState } from 'react';
import './App.css';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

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
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rangeType, setRangeType] = useState('today');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState('dashboard');

  if (currentPage === 'inspector') {
    return <ThreatIntelInspector onBack={() => setCurrentPage('dashboard')} />;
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

    setLoading(true);
    setError('');
    setResults([]);

    const keys = apiKeys.split(',').map((key) => key.trim()).filter(Boolean);
    const newResults = [];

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
    setLoading(false);
  };

  const totalRequests = results
    .filter((result) => result.status === 'Success')
    .reduce((sum, result) => sum + (Number(result.totalRequests) || 0), 0);

  const totalActiveEndpoints = results
    .filter((result) => result.status === 'Success')
    .reduce((sum, result) => sum + (Number(result.activeEndpoints) || 0), 0);

  const dailySummaryData = getDailySummary(results);
  const endpointBreakdown = getEndpointBreakdown(results);
  const topEndpoints = getTopEndpoints(results);
  const apiKeyComparison = getApiKeyComparison(results);
  const cumulativeUsage = getCumulativeUsage(results);

  const COLORS = ['#1976d2', '#dc3545', '#ffc107', '#28a745', '#17a2b8', '#6f42c1', '#e83e8c', '#fd7e14', '#20c997', '#6c757d'];

  if (currentPage === 'analytics' && results.length > 0) {
    return (
      <div className="App">
        <div className="container">
          <div className="page-header">
            <h1>Analytics & Insights</h1>
            <button onClick={() => setCurrentPage('dashboard')} className="btn-nav">← Back to Dashboard</button>
          </div>

          <div className="analytics-grid">
            {topEndpoints.length > 0 && (
              <div className="chart-section full-width">
                <h2>Top 10 Endpoints by Usage</h2>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={topEndpoints}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="endpoint" angle={-45} textAnchor="end" height={100} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="calls" fill="#1976d2" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {endpointBreakdown.length > 0 && (
              <div className="chart-section">
                <h2>Endpoint Breakdown</h2>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={endpointBreakdown}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {endpointBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {cumulativeUsage.length > 0 && (
              <div className="chart-section">
                <h2>Cumulative Usage Over Time</h2>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={cumulativeUsage}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="cumulative" stroke="#28a745" strokeWidth={2} name="Cumulative Calls" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {apiKeyComparison.length > 0 && (
              <div className="chart-section">
                <h2>API Key Comparison</h2>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={apiKeyComparison}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="apiKey" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="requests" fill="#1976d2" name="Requests" />
                      <Bar dataKey="endpoints" fill="#dc3545" name="Endpoints" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <div className="container">
        <div className="page-header">
          <h1>VirusTotal API Usage Tracker</h1>
          <div className="page-actions">
            <button onClick={() => setCurrentPage('inspector')} className="btn-nav">API Inspector</button>
            {results.length > 0 && (
              <button onClick={() => setCurrentPage('analytics')} className="btn-nav">Analytics →</button>
            )}
          </div>
        </div>
        <p className="subtitle">Track usage across custom date ranges and endpoint activity.</p>

        <div className="input-section">
          <label htmlFor="apiKeys">VirusTotal API Keys (comma-separated):</label>
          <textarea
            id="apiKeys"
            value={apiKeys}
            onChange={(e) => setApiKeys(e.target.value)}
            placeholder="Paste your API keys here, separated by commas"
            rows="4"
            className="api-input"
          />

          <div className="range-controls">
            <label htmlFor="rangeType">Date range</label>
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

            {rangeType === 'custom' && (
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
            )}
          </div>

          <button onClick={handleFetchData} disabled={loading} className="btn-fetch">
            {loading ? 'Fetching...' : 'Fetch Usage Data'}
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}

        {results.length > 0 && dailySummaryData.length > 0 && (
          <div className="chart-section">
            <h2>Daily API Calls Summary</h2>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={dailySummaryData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="calls" fill="#1976d2" name="Total Calls" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {results.length > 0 && (
          <div className="results-section">
            <h2>Usage Summary</h2>

            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-label">Total requests</span>
                <strong>{totalRequests}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Active endpoints</span>
                <strong>{totalActiveEndpoints}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Keys checked</span>
                <strong>{results.length}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Selected range</span>
                <strong>{getDateRange().start || '—'} to {getDateRange().end || '—'}</strong>
              </div>
            </div>

            <table className="results-table summary-table">
              <thead>
                <tr>
                  <th>API Key</th>
                  <th>Range</th>
                  <th>Status</th>
                  <th>Requests Used</th>
                  <th>Active Endpoints</th>
                  <th>Endpoints Accessed</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result, idx) => (
                  <tr key={idx} className={result.status === 'Success' ? 'success' : 'error'}>
                    <td>{result.apiKey}</td>
                    <td>{result.range}</td>
                    <td>{result.status}</td>
                    <td className="consumption">{result.totalRequests}</td>
                    <td>{result.activeEndpoints}</td>
                    <td>{result.endpoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {results.filter((result) => result.status === 'Success').map((result, idx) => (
              <div key={`details-${idx}`} className="detail-card">
                <h3>{result.apiKey} usage by date</h3>
                <table className="results-table details-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Endpoint</th>
                      <th>Calls</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.usageRows.length > 0 ? (
                      result.usageRows.map((row, rowIndex) => (
                        <tr key={`${result.apiKey}-${row.date}-${row.endpoint}-${rowIndex}`}>
                          <td>{row.date}</td>
                          <td>{row.endpoint}</td>
                          <td className="consumption">{row.calls}</td>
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ThreatIntelInspector({ onBack }) {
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
      <div className="container">
        <div className="page-header">
          <h1>Threat Intelligence API Inspector</h1>
          <button onClick={onBack} className="btn-nav">← Back to Dashboard</button>
        </div>
        <p className="subtitle">Inspect the exact request configuration and the upstream raw response.</p>

        <form className="input-section" onSubmit={handleInspect}>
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

          <button type="submit" disabled={loading} className="btn-fetch">
            {loading ? 'Requesting…' : 'Send API Request'}
          </button>
        </form>

        <p className="security-note">API keys are sent to the server-side API route and are redacted from the displayed request headers.</p>
        {error && <div className="error-message">{error}</div>}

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
      </div>
    </div>
  );
}

export default App;
