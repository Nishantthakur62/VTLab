export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { apiKey, startDate, endDate } = req.body || {};

  if (!apiKey || !startDate || !endDate) {
    return res.status(400).json({ error: 'Missing required fields: apiKey, startDate, endDate' });
  }

  if (
    typeof apiKey !== 'string' ||
    !apiKey.trim() ||
    typeof startDate !== 'string' ||
    typeof endDate !== 'string' ||
    !isValidDate(startDate) ||
    !isValidDate(endDate) ||
    startDate > endDate
  ) {
    return res.status(400).json({ error: 'Invalid API key or date range' });
  }

  try {
    const params = new URLSearchParams({
      start_date: startDate.replace(/-/g, ''),
      end_date: endDate.replace(/-/g, ''),
    });

    const response = await fetch(
      `https://www.virustotal.com/api/v3/users/${encodeURIComponent(apiKey)}/api_usage?${params}`,
      {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'x-apikey': apiKey,
        },
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || data.message || `VirusTotal returned HTTP ${response.status}`,
      });
    }

    res.status(200).json(data);
  } catch (error) {
    res.status(502).json({ error: `Unable to reach VirusTotal: ${error.message}` });
  }
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
