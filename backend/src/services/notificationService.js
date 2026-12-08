const { randomUUID } = require('node:crypto');
const { defaults, choices } = require('../../../nodes/output/notification-dispatcher');
const Alert = require('../models/Alert');
const { broadcastAlert } = require('../sockets/socketServer');

const cooldowns = new Map();
const minimumInterval = 1000;

function providerRequest(provider, message) {
  if (provider === 'telegram') {
    const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = process.env;
    if (!token || !/^[\d]+:[\w-]+$/.test(token) || !chatId) return null;
    return {
      url: `https://api.telegram.org/bot${token}/sendMessage`,
      body: { text: message.slice(0, 4096), chat_id: chatId, link_preview_options: { is_disabled: true } },
    };
  }

  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url || !/^https:\/\/discord\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/.test(url)) return null;
  return { url: `${url}?wait=true`, body: { content: message.slice(0, 2000), allowed_mentions: { parse: [] } } };
}

async function dispatch(config, payload, { factoryId, workflowId, nodeId, signal, test = false }) {
  const provider = config.provider ?? defaults.provider;
  if (!choices.provider.includes(provider)) return { status: 'invalid-provider' };
  if (!factoryId || factoryId !== process.env.NEXUS_NOTIFICATION_FACTORY_ID) return { status: 'unavailable' };

  const metric = payload.metric || payload._thresholdField || payload._evaluatedField || 'temperature';
  const value = payload.value ?? payload[metric];
  const deviceId = payload.deviceId || payload.metadata?.deviceId || 'UNKNOWN';
  const fields = { deviceId, metric, value, ts: payload.ts ?? payload.timestamp ?? Date.now() };
  const template = typeof config.messageTemplate === 'string' && config.messageTemplate.trim()
    ? config.messageTemplate.slice(0, 4096)
    : defaults.messageTemplate;
  const renderedFields = new Map();
  const rendered = template.replace(/{{\s*(value|deviceId|metric|ts)\s*}}/g, (_placeholder, name) => {
    if (renderedFields.has(name)) return renderedFields.get(name);
    const field = fields[name];
    if (field instanceof Date) return field.toISOString();
    const text = (field && typeof field === 'object' ? JSON.stringify(field) : String(field ?? '')).slice(0, 4096);
    renderedFields.set(name, text);
    return text;
  });
  const message = (test ? `[Test] ${rendered}` : rendered).trim() || 'Notification condition triggered';
  const request = providerRequest(provider, message);
  if (!request) return { status: 'unavailable' };
  if (signal?.aborted) return { status: 'cancelled' };

  const now = Date.now();
  for (const [key, until] of cooldowns) {
    if (until <= now) cooldowns.delete(key);
  }
  const nodeKey = JSON.stringify([factoryId, workflowId, nodeId]);
  const providerKey = JSON.stringify([factoryId, provider]);
  if (cooldowns.has(nodeKey) || cooldowns.has(providerKey)) return { status: 'rate-limited' };
  const configuredInterval = Number(config.rateLimitMs ?? defaults.rateLimitMs);
  const interval = Number.isFinite(configuredInterval) ? configuredInterval : defaults.rateLimitMs;
  cooldowns.set(nodeKey, now + Math.max(test ? 10000 : minimumInterval, Math.min(86400000, interval)));
  cooldowns.set(providerKey, now + minimumInterval);

  const alert = await Alert.create({
    factoryId,
    alertId: `alert_${randomUUID()}`,
    workflowId,
    nodeId,
    ruleName: typeof config.label === 'string' && config.label.trim() || 'Notification dispatcher',
    deviceId,
    alertType: test ? 'notification-test' : 'notification',
    message: request.body.text ?? request.body.content,
    triggerValue: Number.isFinite(value) ? value : null,
    observedValue: value,
    severity: 'info',
    status: 'unresolved',
    notificationProvider: provider,
    deliveryStatus: 'pending',
  });

  const timeout = AbortSignal.timeout(5000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let status = 'failed';
  try {
    requestSignal.throwIfAborted();
    const response = await fetch(request.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request.body),
      redirect: 'error',
      signal: requestSignal,
    });
    if (response.ok) status = 'sent';
    await response.body?.cancel();
  } catch {
    if (signal?.aborted && status !== 'sent') status = 'cancelled';
  }

  alert.deliveryStatus = status;
  await alert.save();
  broadcastAlert({ ...alert.toObject(), id: alert.alertId, timestamp: alert.createdAt.toISOString() });
  return { status };
}

module.exports = { dispatch };
