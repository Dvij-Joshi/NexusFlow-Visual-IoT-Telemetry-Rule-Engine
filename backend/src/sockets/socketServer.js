const {lookup,allowedOrigin}=require('../services/auth');
const { Server } = require('socket.io');

let io = null;

const initSocketServer = (httpServer, clientUrl = 'http://localhost:5173') => {
  io = new Server(httpServer, {
    allowRequest:(req,cb)=>cb(null,allowedOrigin(req.headers.origin)),
    cors: {
      origin:(origin,cb)=>cb(null,allowedOrigin(origin)),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async(socket,next)=>{
    try {
      const session=await lookup(socket.handshake.headers);
      if(!session)return next(Error('Sign in required'));
      socket.data.session=session;next();
    }catch{next(Error('Session unavailable'));}
  });
  io.on('connection', (socket) => {
    console.log(`[WebSocket] Client connected: ${socket.id}`);

    const session=socket.data.session;
    socket.join('factory:'+session.factoryId);
    socket.join('session:'+session._id);
    const expiry=setTimeout(()=>socket.disconnect(true),Math.max(0,new Date(session.expires)-Date.now()));
    socket.once('disconnect',()=>clearTimeout(expiry));
    socket.on('ingest', async (payload, ack) => {
      try {
        await require('../services/metricIngest').ingest(payload, session.factoryId);
        if (typeof ack === 'function') ack({ok:true});
      } catch (err) {
        if (typeof ack === 'function') ack({ok:false,error:err.status ? err.message : 'Storage unavailable'});
      }
    });
    // Allow clients to subscribe to specific device telemetry
    socket.on('subscribe_device', (deviceId) => {
      socket.join(`device:${session.factoryId}:${deviceId}`);
      console.log(`[WebSocket] Client ${socket.id} joined room device:${session.factoryId}:${deviceId}`);
    });

    socket.on('unsubscribe_device', (deviceId) => {
      socket.leave(`device:${session.factoryId}:${deviceId}`);
      console.log(`[WebSocket] Client ${socket.id} left room device:${session.factoryId}:${deviceId}`);
    });

    socket.on('disconnect', () => {
      console.log(`[WebSocket] Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  return io;
};

const broadcastTelemetry = (telemetryData) => {
  if (!io) return;
  // Broadcast to global telemetry channel
  broadcastGraphEvent(telemetryData.factoryId, 'telemetry', telemetryData);
  io.to('factory:'+telemetryData.factoryId).emit('telemetry:data', telemetryData);

  // Broadcast to device-specific room if deviceId exists
  if (telemetryData && telemetryData.deviceId) {
    io.to(`device:${telemetryData.factoryId}:${telemetryData.deviceId}`).emit('telemetry:device', telemetryData);
  }
};

const broadcastAlert = (alertData) => {
  if (!io) return;
  broadcastGraphEvent(alertData.factoryId, 'alert', alertData.toObject?.() || alertData);
  io.to('factory:'+alertData.factoryId).emit('telemetry:alert', alertData);
};

function broadcastGraphEvent(factoryId, type, data) {
  if (io && factoryId) io.to('factory:'+factoryId).emit(type, { ...data, type });
}

module.exports = {
  broadcastGraphEvent,
  initSocketServer,
  getIO,
  broadcastTelemetry,
  broadcastAlert,
};
