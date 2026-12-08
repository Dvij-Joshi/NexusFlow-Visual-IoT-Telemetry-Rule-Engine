const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema(
  {
    factoryId: {type:String,index:true},
    deviceId: {
      type: String,
      required: [true, 'deviceId is required'],

      trim: true,
      index: true,
    },
    deviceName: {
      type: String,
      required: [true, 'deviceName is required'],
      trim: true,
    },
    deviceType: {
      type: String,
      required: [true, 'deviceType is required'],
      enum: ['temperature', 'pressure', 'vibration', 'humidity', 'multi', 'relay'],
      default: 'temperature',
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    unit: {
      type: String,
      default: 'Â°C',
      trim: true,
    },
    status: {
      type: String,
      enum: ['online', 'offline', 'maintenance'],
      default: 'offline',
    },
    lastSeen: {
      type: Date,
      default: null,
    },
    relayOn: Boolean,
  },
  {
    timestamps: true,
  }
);

deviceSchema.index({factoryId:1,deviceId:1},{unique:true});
const Device = mongoose.model('Device', deviceSchema, 'private_devices');

module.exports = Device;
