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
