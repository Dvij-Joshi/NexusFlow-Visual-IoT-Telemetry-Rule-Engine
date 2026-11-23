/**
 * IoT Device Registry & Metrics Routes
 * Base path: /api/devices
 */
const express = require('express');
const router = express.Router();
const {
  createDevice,
  getAllDevices,
  getDeviceMetrics,
  getDeviceById,
  updateDevice,
  deleteDevice,
} = require('../controllers/deviceController');

// Register a new IoT device or list all registered devices
router.post('/', createDevice);
router.get('/', getAllDevices);

// Fleet-wide online/offline/maintenance summary (must be before /:deviceId)
router.get('/metrics/summary', getDeviceMetrics);

// Single-device lookup, update, and deletion
router.get('/:deviceId', getDeviceById);
router.put('/:deviceId', updateDevice);
router.delete('/:deviceId', deleteDevice);

module.exports = router;
