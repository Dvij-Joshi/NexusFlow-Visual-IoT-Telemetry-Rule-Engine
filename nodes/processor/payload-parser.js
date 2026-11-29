const defaults = { parseAs: 'json', fieldPath: 'value', columnIndex: 0, pattern: '(.+)', outputMetric: 'parsed', unit: '' };

function csvFields(line) {
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|$)/y;
  const fields = [];
  for (;;) {
    const part = field.exec(line);
    if (!part) return [];
    fields.push(part[1] === undefined ? part[2] : part[1].replaceAll('""', '"'));
    if (!part[3]) return fields;
  }
}

function safePattern(pattern) {
  if (typeof pattern !== 'string' || pattern.length > 160) return null;
  // Bound native regex work across factories by restricting backtracking constructs.
  const tokens = pattern.match(/\\.|\[(?:\\.|[^\]\\])*\]|[^]/g) || [];
  if (tokens.some(token => /^\\(?:[1-9]|k)/.test(token))) return null;
  const shape = tokens.map(token => token.length === 1 ? token : 'x').join('').replaceAll('(?:', '(');
  if (shape.includes('(?') || /[{}|]|\)[*+]/.test(shape)) return null;
  if ((shape.match(/[*+]/g) || []).length > 2 || (shape.match(/\?/g) || []).length > 4) return null;
  try {
    return new RegExp(pattern);
  } catch {
    return null;
  }
}

function normalize(value) {
  if (typeof value === 'string' && value.trim()) value = Number(value);
  if (Number.isFinite(value) || typeof value === 'boolean' || (value && typeof value === 'object')) return value;
  return undefined;
}

module.exports = {
  type: 'payload-parser', kind: 'processor', category: 'processor', label: 'Payload parser',
  description: 'Extract a field or capture from JSON, CSV, or a regular expression.',
  inputs: ['in'], outputs: ['out'], component: 'PlantMachine',
  configFields: ['label', 'displayWidth', ...Object.keys(defaults)], defaults,
  choices: { parseAs: ['json', 'csv', 'regex'] },
  compile(stream, config, { rx, setState }) {
    const mode = config.parseAs ?? defaults.parseAs;
    const path = String(config.fieldPath ?? defaults.fieldPath).split('.').filter(Boolean);
    const pattern = mode === 'regex' ? safePattern(config.pattern ?? defaults.pattern) : null;
    const column = Number(config.columnIndex ?? defaults.columnIndex);

    return rx.defer(() => {
      let dropped = 0;
      return stream.pipe(rx.map(payload => {
        const raw = payload.value ?? payload;
        let extracted;
        try {
          if (mode === 'json') {
            const json = typeof raw === 'string' ? JSON.parse(raw) : raw;
            extracted = path.reduce((parent, key) => parent != null && Object.hasOwn(parent, key) ? parent[key] : undefined, json);
          } else if (mode === 'csv' && typeof raw === 'string') {
            extracted = csvFields(raw)[column];
          } else if (mode === 'regex' && typeof raw === 'string' && raw.length <= 256) {
            extracted = pattern?.exec(raw)?.[1];
          }
        } catch {
          // Invalid records are counted below and the next record can still be parsed.
        }
        const value = normalize(extracted);
        if (value === undefined) {
          setState?.({ dropped: ++dropped });
          return undefined;
        }
        setState?.({ dropped, value });
        return { ...payload, value, metric: config.outputMetric || defaults.outputMetric, unit: config.unit || undefined };
      }), rx.filter(payload => payload !== undefined));
    });
  },
};
