/**
 * Telemetry Ingestion & Query Routes
 * Base path: /api/telemetry
 */
const express = require('express');
const router = express.Router();
const {
  ingestTelemetry,
  ingestBatchTelemetry,
  getRecentTelemetry,
  getLatestTelemetry,
  getTelemetryHistory,
  getTelemetryStats,
} = require('../controllers/telemetryController');

// Ingestion endpoints (single reading & high-throughput batch)
router.post('/', ingestTelemetry);
router.post('/ingest', ingestTelemetry);
router.post('/batch', ingestBatchTelemetry);

// Query endpoints (recent, latest, historical range, and aggregated stats)
router.get('/', getRecentTelemetry);
router.get('/:deviceId', getRecentTelemetry);
router.get('/:deviceId/latest', getLatestTelemetry);
router.get('/:deviceId/history', getTelemetryHistory);
router.get('/:deviceId/stats', getTelemetryStats);

module.exports = router;
