const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const connectDB = require('./config/database');
const { ensureMetricCollection } = require('./services/metricCollection');
const { initSocketServer } = require('./sockets/socketServer');
const telemetryRoutes = require('./routes/telemetryRoutes');
const workflowRoutes = require('./routes/workflowRoutes');
const deviceRoutes = require('./routes/deviceRoutes');
const alertRoutes = require('./routes/alertRoutes');
const errorHandler = require('./middleware/errorHandler');
const Workflow = require('./models/Workflow');
const streamCompiler = require('./compiler/streamCompiler');

const auth=require('./services/auth');
const app = express();
app.disable('x-powered-by');
app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'});next();});
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Middleware
app.use(
  cors({
    origin: (origin,cb)=>cb(null,auth.allowedOrigin(origin)),
    credentials: true,
  })
);
app.use('/api',auth.protectWrites);
app.use('/api/auth',express.json({limit:'4kb'}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Initialize WebSocket server
const io=initSocketServer(server, CLIENT_URL);
app.use('/api/auth',auth.authRouter(id=>io.in('session:'+id).disconnectSockets(true)));
app.use('/api',auth.guard);

// Base Health Check
app.get('/api/health', (req, res) => {
  const mongoose = require('mongoose');
  const isDbReady = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: 'online',
    service: 'NexusFlow Engine',
    database: isDbReady ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString(),
    activeWorkflows: [...streamCompiler.activePipelines.values()].filter(p=>p.workflow.factoryId===req.factoryId).length,
  });
});

// API Routes
app.get('/phone', (_req,res)=>res.sendFile(require('path').resolve(__dirname,'../public/phone.html')));
app.post('/api/sim/:deviceId/anomaly', (req,res)=>{
  const {magnitude,durationMs}=req.body || {};
  if(!Number.isFinite(magnitude)||!Number.isInteger(durationMs)||durationMs<1||durationMs>2147483647)
    return res.status(400).json({error:'Expected finite magnitude and positive durationMs'});
  require('./compiler/inputGraph').anomaly(req.factoryId,req.params.deviceId,magnitude,durationMs);
  res.sendStatus(204);
});
app.post('/api/ingest', async (req,res) => {
  try {
    await require('./services/metricIngest').ingest(req.body, req.factoryId);
    res.sendStatus(201);
  } catch (err) { res.status(err.status || 503).json({error:err.status ? err.message : 'Storage unavailable'}); }
});
app.use('/api/devices', deviceRoutes);
app.use('/api/telemetry', telemetryRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/alerts', alertRoutes);

// Centralized error handling
app.use(errorHandler);

// Bootstrapping
const startServer = async () => {
  try {
    // 1. Connect Database (with automatic local fallback)
    const dbConn = await connectDB();
    if (dbConn) await ensureMetricCollection(dbConn.connection.db);
    if (auth?.models) {
      await Promise.all(auth.models.map((model) => model.init()));
    }

    // 2. Load active workflows and compile RxJS streams
    if (dbConn) {
      try {
        const activeWorkflows = await Workflow.find({
          isActive: true,
          $or: [{ factoryId: { $type: 'string' } }, { factoryId: { $exists: false } }],
        });
        console.log(`[Bootstrap] Compiling ${activeWorkflows.length} active workflow(s)...`);
        for (const wf of activeWorkflows) {
          if (wf.nodes && wf.nodes.length > 0) {
            streamCompiler.compileWorkflow(wf);
          }
        }
      } catch (err) {
        console.warn(`[Bootstrap] Could not load workflows: ${err.message}`);
      }
    }

    // 3. Start HTTP + WebSocket Server
    server.listen(PORT, () => {
      console.log(`[NexusFlow] Server running on http://localhost:${server.address().port}`);
      console.log(`[NexusFlow] Ready for high-velocity IoT telemetry ingestion`);
    });
  } catch (err) {
    console.error(`[NexusFlow] Server failed to start:`, err);
    process.exit(1);
  }
};

startServer();

module.exports = { app, server };
