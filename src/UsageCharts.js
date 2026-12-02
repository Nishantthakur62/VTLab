import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, LabelList,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

const COLORS = ['#1c493d', '#39785f', '#5b8b68', '#7eaa83', '#a4c4a4', '#315e49', '#679477', '#b9cebb', '#476f53', '#8fae8c'];
const USAGE_COLORS = {
  low: '#90b99a',
  medium: '#39785f',
  high: '#1c493d',
};

export default function UsageCharts({
  mode,
  dailySummaryData = [],
  topEndpoints = [],
  endpointBreakdown = [],
  cumulativeUsage = [],
  apiKeyComparison = [],
}) {
  if (mode === 'daily') {
    const maxDailyCalls = Math.max(0, ...dailySummaryData.map((item) => Number(item.calls) || 0));

    return (
      <div className="chart-section daily-chart">
        <div className="chart-heading">
          <div>
            <span className="chart-kicker">REQUEST TREND</span>
            <h2>Daily request volume</h2>
          </div>
          <div className="chart-heading-meta">
            <p>Combined across successful API keys</p>
            <div className="daily-chart-legend" aria-label="Relative daily volume">
              <span><i className="volume-low"></i>Lower</span>
              <span><i className="volume-medium"></i>Moderate</span>
              <span><i className="volume-high"></i>Higher</span>
            </div>
          </div>
        </div>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={dailySummaryData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid stroke="#e8eee9" strokeDasharray="4 4" vertical={false} />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                minTickGap={18}
                tickFormatter={(value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={46}
                domain={[0, (dataMax) => (dataMax > 0 ? Math.ceil(dataMax * 1.15) : 1)]}
              />
              <Tooltip
                cursor={{ fill: '#f1f6f2' }}
                formatter={(value) => [`${Number(value).toLocaleString()} requests`, 'Usage']}
                labelFormatter={(value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}
                contentStyle={{ border: '1px solid #dfe8e2', borderRadius: '8px', boxShadow: '0 8px 20px rgba(27, 55, 37, 0.08)' }}
              />
              <Bar dataKey="calls" fill={USAGE_COLORS.low} name="Requests" radius={[5, 5, 0, 0]} maxBarSize={42}>
                {dailySummaryData.map((item, index) => {
                  const relativeVolume = maxDailyCalls > 0 ? Number(item.calls) / maxDailyCalls : 0;
                  const fill = relativeVolume >= 0.75
                    ? USAGE_COLORS.high
                    : relativeVolume >= 0.4
                      ? USAGE_COLORS.medium
                      : USAGE_COLORS.low;

                  return <Cell key={`${item.date}-${index}`} fill={fill} />;
                })}
                <LabelList dataKey="calls" position="top" fill="#394238" fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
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
                <Bar dataKey="calls" fill="#39785f" />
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
                <Line type="monotone" dataKey="cumulative" stroke="#39785f" strokeWidth={2} name="Cumulative Calls" />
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
                <Bar dataKey="requests" fill="#39785f" name="Requests" />
                <Bar dataKey="endpoints" fill="#c8795d" name="Endpoints" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
