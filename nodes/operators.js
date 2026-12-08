function sensor(stream, config, { filter }) {
  // Filter by deviceId or sensor type if configured
  if (config.deviceId) {
    return stream.pipe(
      filter((data) => {
        const devId = data.deviceId || (data.metadata && data.metadata.deviceId);
        return !config.deviceId || devId === config.deviceId;
      })
    );
  }
  return stream;
}

function movingAverage(stream, config, { map }) {
  const windowSize = Math.max(1, Number(config.windowSize || 5));
  const field = config.field || 'temperature';
  // Maintain sliding window per device so multi-device telemetry does not cross-pollute
  const deviceWindows = new Map();

  return stream.pipe(
    map((data) => {
      const plain = data && typeof data.toObject === 'function' ? data.toObject() : { ...data };
      const devId = plain.deviceId || (plain.metadata && plain.metadata.deviceId) || 'default';
      plain.deviceId = devId;

      if (typeof plain[field] === 'number') {
        if (!deviceWindows.has(devId)) {
          deviceWindows.set(devId, []);
        }
        const history = deviceWindows.get(devId);
        history.push(plain[field]);
        if (history.length > windowSize) {
          history.shift();
        }
        const sum = history.reduce((acc, val) => acc + val, 0);
        const avg = Math.round((sum / history.length) * 100) / 100;

        return {
          ...plain,
          deviceId: devId,
          [field]: avg,
          [`${field}_raw`]: plain[field],
          _windowSize: windowSize,
          _evaluatedField: field,
        };
      }
      return plain;
    })
  );
}

function threshold(stream, config, { filter, map }) {
  const field = config.field || 'temperature';
  const operator = config.operator || '>';
  const thresholdVal = Number(config.value ?? 80);

  return stream.pipe(
    filter((data) => {
      const val = data[field];
      if (val === undefined || val === null) return false;
      switch (operator) {
        case '>':
          return val > thresholdVal;
        case '>=':
          return val >= thresholdVal;
        case '<':
          return val < thresholdVal;
        case '<=':
          return val <= thresholdVal;
        case '===':
        case '==':
          return val === thresholdVal;
        default:
          return val > thresholdVal;
      }
    }),
    map((data) => {
      const plain = data && typeof data.toObject === 'function' ? data.toObject() : { ...data };
      const devId = plain.deviceId || (plain.metadata && plain.metadata.deviceId) || 'UNKNOWN';
      return {
        ...plain,
        deviceId: devId,
        _thresholdBreached: thresholdVal,
        _thresholdField: field,
      };
    })
  );
}

function alert(stream, config, { map, factoryId, workflowId, alertService }) {
  // Output action when condition matches
  return stream.pipe(
    map((data) => {
      const devId = data.deviceId || (data.metadata && data.metadata.deviceId) || 'UNKNOWN';
      const field = data._thresholdField || data._evaluatedField || config.field || 'temperature';
      const triggerValue =
        typeof data[field] === 'number'
          ? data[field]
          : typeof data.temperature === 'number'
          ? data.temperature
          : null;
      const thresholdValue = data._thresholdBreached ?? Number(config.value || config.threshold || 80);

      alertService.triggerAlert({
        factoryId,
        workflowId,
        deviceId: devId,
        message: config.message || config.label || `Threshold exceeded for ${devId}`,
        reading: data,
        triggerValue,
        thresholdValue,
        severity: config.severity || 'HIGH',
      });
      return data;
    })
  );
}

module.exports = { sensor, movingAverage, threshold, alert };
