const logger = require('../utils/logger');

/**
 * Global error handler middleware.
 * Must be registered AFTER all routes: app.use(errorHandler)
 */
const errorHandler = (err, req, res, next) => {
  logger.error(`${req.method} ${req.originalUrl}`, {
    error: err.message,
    stack: err.stack,
    status: err.status || err.statusCode || 500,
    ip: req.ip
  });

  // Multer file size / type errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'File size exceeds the allowed limit (10 MB).'
    });
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      success: false,
      message: 'Unexpected file field in upload.'
    });
  }

  // Multer general
  if (err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: `File upload error: ${err.message}`
    });
  }

  // JWT errors (should normally be caught in auth middleware, but just in case)
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, message: 'Token has expired.' });
  }

  // SQLite / better-sqlite3 constraint violations
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || (err.message && err.message.includes('UNIQUE constraint'))) {
    return res.status(409).json({
      success: false,
      message: 'A record with the same unique value already exists.'
    });
  }
  if (err.code === 'SQLITE_CONSTRAINT' || (err.message && err.message.includes('FOREIGN KEY'))) {
    return res.status(409).json({
      success: false,
      message: 'Database constraint violation.'
    });
  }

  // Validation errors passed explicitly
  if (err.status === 400 || err.statusCode === 400) {
    return res.status(400).json({ success: false, message: err.message || 'Bad request.' });
  }

  // Not found
  if (err.status === 404 || err.statusCode === 404) {
    return res.status(404).json({ success: false, message: err.message || 'Resource not found.' });
  }

  // Forbidden
  if (err.status === 403 || err.statusCode === 403) {
    return res.status(403).json({ success: false, message: err.message || 'Forbidden.' });
  }

  // Default 500
  const statusCode = err.status || err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: process.env.NODE_ENV === 'production'
      ? 'An internal server error occurred.'
      : (err.message || 'Internal Server Error')
  });
};

module.exports = errorHandler;
