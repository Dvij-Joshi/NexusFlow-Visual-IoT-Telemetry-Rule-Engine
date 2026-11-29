/**
 * Alert Management Routes
 * Base path: /api/alerts
 */
const express = require('express');
const router = express.Router();
const {
  getAlerts,
  getAlertById,
  resolveAlert,
} = require('../controllers/alertController');

// GET /api/alerts - List alerts with optional filtering and pagination
router.get('/', getAlerts);

// GET /api/alerts/:alertId - Retrieve a single alert by alertId
router.get('/:alertId', getAlertById);

// PATCH /api/alerts/:alertId/resolve - Mark an alert as resolved with optional note
router.patch('/:alertId/resolve', resolveAlert);

module.exports = router;
