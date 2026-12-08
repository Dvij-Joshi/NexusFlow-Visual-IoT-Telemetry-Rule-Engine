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

router.patch('/:alertId/acknowledge', async (req,res,next) => {
  try {
    const Alert = require('../models/Alert');
    const filter = {factoryId:req.factoryId, alertId:req.params.alertId};
    const row = await Alert.findOneAndUpdate({...filter, acknowledgedAt:null}, {acknowledgedAt:new Date()}, {new:true})
      || await Alert.findOne(filter);
    if (!row) return res.status(404).json({error:'Alert not found'});
    require('../sockets/socketServer').broadcastGraphEvent(req.factoryId, 'alert', row.toObject());
    res.json({data:row});
  } catch (error) { next(error); }
});
module.exports = router;
