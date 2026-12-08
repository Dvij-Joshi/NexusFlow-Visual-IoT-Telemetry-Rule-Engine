export function formatLastSeen(timestamp, now = Date.now()) {
  if (timestamp == null || timestamp === '') return 'Never';

  const seenAt = timestamp instanceof Date ? timestamp.getTime() : new Date(timestamp).getTime();
  if (!Number.isFinite(seenAt)) return 'Never';

  const seconds = Math.max(0, Math.floor((now - seenAt) / 1000));
  if (seconds === 0) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return new Date(seenAt).toLocaleTimeString();
}

export function filterDevices(devices, query) {
  const normalized = String(query || '').trim().toLowerCase();
  if (!normalized) return devices;

  return devices.filter(device =>
    [device.deviceId, device.deviceName, device.deviceType, device.location]
      .some(value => String(value || '').toLowerCase().includes(normalized))
  );
}

const metricAliases = {
  temperature: 'temperature',
  temp: 'temperature',
  temperature_c: 'temperature',
  temp_c: 'temperature',
  pressure: 'pressure',
  vibration: 'vibration',
};

function numericValue(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function normalizeTelemetryRows(rows, selectedDeviceId = null) {
  return rows
    .filter(row => !selectedDeviceId || row.deviceId === selectedDeviceId)
    .map(row => {
      const timestamp = new Date(row.timestamp ?? row.ts).getTime();
      if (!Number.isFinite(timestamp)) return null;

      const point = {
        timestamp,
        time: new Date(timestamp).toLocaleTimeString(),
        deviceId: row.deviceId,
      };
      for (const field of ['temperature', 'pressure', 'vibration']) {
        const value = numericValue(row[field]);
        if (value !== undefined) point[field] = value;
      }

      const metric = metricAliases[String(row.metric || '').toLowerCase()];
      const metricValue = numericValue(row.value);
      if (metric && metricValue !== undefined) point[metric] = metricValue;
      return point;
    })
    .filter(Boolean)
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-30);
}

export function formatAlertTimestamp(alert) {
  const value = alert.createdAt ?? alert.timestamp;
  if (value == null || value === '') return 'Unknown time';
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : 'Unknown time';
}

export function alertRowKey(alert, index) {
  return alert.alertId || alert._id || [alert.deviceId || 'device', alert.createdAt || alert.timestamp || index].join(':');
}
