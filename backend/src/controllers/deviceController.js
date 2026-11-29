const Device = require('../models/Device');

/**
 * Register a new device
 */
const createDevice = async (req, res) => {
  try {
    const { deviceId, deviceName, deviceType, location, unit, status } = req.body;

    if (!deviceId || !deviceName) {
      return res.status(400).json({
        success: false,
        error: 'deviceId and deviceName are required',
      });
    }

    const existing = await Device.findOne({ factoryId:req.factoryId, deviceId });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: `Device with deviceId "${deviceId}" already exists`,
      });
    }

    const device = await Device.create({
      factoryId:req.factoryId,
      deviceId,
      deviceName,
      deviceType,
      location,
      unit,
      status: status || 'online',
    });

    return res.status(201).json({
      success: true,
      message: 'Device registered successfully',
      data: device,
    });
  } catch (error) {
    console.error('[DeviceController] Create Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get all devices
 */
const getAllDevices = async (req, res) => {
  try {
    const { status, deviceType } = req.query;
    const filter = {factoryId:req.factoryId};
    if (status) filter.status = status;
    if (deviceType) filter.deviceType = deviceType;

    const devices = await Device.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: devices.length,
      data: devices,
    });
  } catch (error) {
    console.error('[DeviceController] Get All Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get fleet summary metrics
 */
const getDeviceMetrics = async (req, res) => {
  try {
    const devices = await Device.find({factoryId:req.factoryId});
    const now = Date.now();
    const fiveMinutesAgo = now - 5 * 60 * 1000;

    let online = 0;
    let offline = 0;
    let maintenance = 0;
    const byType = {};

    devices.forEach((d) => {
      const type = d.deviceType || 'other';
      byType[type] = (byType[type] || 0) + 1;

      if (d.status === 'maintenance') {
        maintenance += 1;
      } else {
        const isRecentlyActive = d.lastSeen && new Date(d.lastSeen).getTime() >= fiveMinutesAgo;
        if (d.status === 'online' || isRecentlyActive) {
          online += 1;
        } else {
          offline += 1;
        }
      }
    });

    return res.status(200).json({
      success: true,
      data: {
        total: devices.length,
        online,
        offline,
        maintenance,
        byType,
      },
    });
  } catch (error) {
    console.error('[DeviceController] Get Metrics Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get device by deviceId
 */
const getDeviceById = async (req, res) => {
  try {
    const device = await Device.findOne({ factoryId:req.factoryId, deviceId: req.params.deviceId });
    if (!device) {
      return res.status(404).json({
        success: false,
        error: 'Device not found',
      });
    }
    return res.status(200).json({ success: true, data: device });
  } catch (error) {
    console.error('[DeviceController] Get Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Update device
 */
const updateDevice = async (req, res) => {
  try {
    const { deviceName, deviceType, location, unit, status } = req.body;

    const device = await Device.findOneAndUpdate(
      { factoryId:req.factoryId, deviceId: req.params.deviceId },
      { deviceName, deviceType, location, unit, status },
      { new: true, runValidators: true }
    );

    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Device updated successfully',
      data: device,
    });
  } catch (error) {
    console.error('[DeviceController] Update Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Delete device
 */
const deleteDevice = async (req, res) => {
  try {
    const device = await Device.findOneAndDelete({ factoryId:req.factoryId, deviceId: req.params.deviceId });
    if (!device) {
      return res.status(404).json({ success: false, error: 'Device not found' });
    }

    return res.status(200).json({
      success: true,
      message: `Device "${device.deviceId}" deleted successfully`,
    });
  } catch (error) {
    console.error('[DeviceController] Delete Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
  createDevice,
  getAllDevices,
  getDeviceMetrics,
  getDeviceById,
  updateDevice,
  deleteDevice,
};
