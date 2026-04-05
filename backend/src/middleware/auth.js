const jwt = require('jsonwebtoken');
const { db } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Extracts the JWT from the request.
 * Priority: 1) HttpOnly cookie `auth_token`  2) Bearer header (API clients / backwards-compat)
 */
function extractToken(req) {
  if (req.cookies?.auth_token) return req.cookies.auth_token;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) return authHeader.split(' ')[1];
  return null;
}

/**
 * authenticate - Verifies the JWT.
 * Attaches the user record to req.user on success.
 */
const authenticate = (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    // Confirm user still exists and is active in the DB
    const user = db.prepare(`
      SELECT id, username, email, full_name, role, department_id, is_active
      FROM users
      WHERE id = ?
    `).get(decoded.id);

    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token has expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};

/**
 * optionalAuth - Like authenticate but does not reject unauthenticated requests.
 * Sets req.user if a valid token is present, otherwise leaves it undefined.
 */
const optionalAuth = (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare(`
      SELECT id, username, email, full_name, role, department_id, is_active
      FROM users WHERE id = ?
    `).get(decoded.id);
    if (user && user.is_active) {
      req.user = user;
    }
  } catch (_) {
    // ignore – optional auth
  }
  next();
};

/**
 * requireRole - Role-based access control.
 * Usage: requireRole('super_admin', 'controller_admin')
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Required role(s): ${roles.join(', ')}.`
    });
  }
  next();
};

/**
 * authorize - Alias for requireRole; checks that req.user has one of the given roles.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Insufficient permissions.' });
  }
  next();
};

module.exports = { authenticate, optionalAuth, requireRole, authorize };
