require('dotenv').config();
const cookieParser = require('cookie-parser');

// ─── Startup Environment Validation ─────────────────────────────────────────
// Fail fast if critical env vars are missing or still using insecure defaults
const REQUIRED_ENV = ['JWT_SECRET'];
const INSECURE_DEFAULTS = ['archival_jwt_secret_2024', 'archival_jwt_secret_change_in_production_2024_xK9mP3qR7wL2'];

for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`\n FATAL: Missing required environment variable: ${key}`);
    console.error(`   Create a .env file based on .env.example and set ${key}\n`);
    process.exit(1);
  }
}

if (process.env.NODE_ENV === 'production' && INSECURE_DEFAULTS.includes(process.env.JWT_SECRET)) {
  console.error('\n FATAL: JWT_SECRET is set to an insecure default value in production.');
  console.error('   Generate a strong secret: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"\n');
  process.exit(1);
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const logger = require('./src/utils/logger');

const { initializeDatabase } = require('./src/config/database');
const authRoutes = require('./src/routes/auth');
const userRoutes = require('./src/routes/users');
const departmentRoutes = require('./src/routes/departments');
const masterRoutes = require('./src/routes/master');
const archiveRoutes = require('./src/routes/archive');
const reportRoutes = require('./src/routes/reports');
const auditRoutes = require('./src/routes/audit');
const documentsRoutes = require('./src/routes/documents');
const archiveConfigRoutes = require('./src/routes/archiveConfig');
const guideRoutes = require('./src/routes/guide');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Initialize Database ────────────────────────────────────────────────────
// Creates all tables and seeds default data on first run
initializeDatabase();

// ─── HTTPS Redirect (production only) ─────────────��──────────────────────────
// Trust the reverse proxy (e.g. nginx, Heroku) and redirect HTTP → HTTPS
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    if (req.headers['x-forwarded-proto'] !== 'https') {
      return res.redirect(301, `https://${req.headers.host}${req.url}`);
    }
    next();
  });
}

// ─── Cookie Parser ───────────────────────────────────────��────────────────────
app.use(cookieParser());

// ─── Security Middleware ────────────────────────────────────────────────────
// Helmet sets secure HTTP headers; allow cross-origin for uploaded static files
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// ─── CORS ───────────────────────────────────────────────────────────────────
// Allow requests from the React frontend
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ─── Rate Limiting ──────────────────────────────────────────────────────────
// Prevent brute-force and abuse; 500 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Stricter rate limit on auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many login attempts, please try again later.' }
});
app.use('/api/auth/login', authLimiter);

// ─── Body Parsing ────────────────────────────────────────────────────────────
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ─── Request Logging ─────────────────────────────────────────────────────────
// Pipe HTTP access logs through winston so they land in combined.log
app.use(morgan('combined', { stream: logger.stream }));

// ─── Static File Serving ─────────────────────────────────────────────────────
// Serve uploaded Excel/files from the uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/master', masterRoutes);
app.use('/api/archive', archiveRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/archive-config', archiveConfigRoutes);
app.use('/api/guide', guideRoutes);

// ─── Health Check ────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Fintale Archival Management API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ─── Global Error Handler ────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ────────────────────────────────────────────────────────────
// Only bind the port when run directly (not when required by tests)
if (require.main === module) {
  app.listen(PORT, () => {
    logger.info('Fintale Archival Management API started', {
      port: PORT,
      env: process.env.NODE_ENV || 'development',
      url: `http://localhost:${PORT}`
    });
  });
}

module.exports = app;
