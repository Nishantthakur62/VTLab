import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

const COLORS = ['#39785f', '#c8795d', '#c69a43', '#6688a0', '#8a78a8', '#6c978d', '#ad765d', '#82915a', '#b26b82', '#71808b'];

export default function UsageCharts({
  mode,
  dailySummaryData = [],
  topEndpoints = [],
  endpointBreakdown = [],
  cumulativeUsage = [],
  apiKeyComparison = [],
}) {
  if (mode === 'daily') {
    return (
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
              <Bar dataKey="calls" fill="#39785f" name="Total Calls" />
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
