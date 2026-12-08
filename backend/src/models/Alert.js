const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    factoryId: {type:String,index:true},
    alertId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    workflowId: {
      type: String,
      default: null,
      index: true,
    },
    nodeId: String,
    ruleName: String,
    deviceId: {
      type: String,
      required: [true, 'deviceId is required'],
      index: true,
    },
    alertType: {
      type: String,
      default: 'threshold',
    },
    message: {
      type: String,
      required: [true, 'Alert message is required'],
    },
    triggerValue: {
      type: Number,
      default: null,
    },
    observedValue: mongoose.Schema.Types.Mixed,
    notificationProvider: { type: String, enum: ['telegram', 'discord'] },
    deliveryStatus: { type: String, enum: ['pending', 'sent', 'failed', 'cancelled'] },
    thresholdValue: {
      type: Number,
      default: null,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical', 'warning', 'info'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['unresolved', 'resolved'],
      default: 'unresolved',
      index: true,
    },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolveNote: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for common query: recent unresolved alerts for a device
alertSchema.index({ deviceId: 1, status: 1, createdAt: -1 });

const Alert = mongoose.model('Alert', alertSchema, 'private_alerts');

module.exports = Alert;
