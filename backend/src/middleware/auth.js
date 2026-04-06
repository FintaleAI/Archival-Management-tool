const jwt    = require('jsonwebtoken');
const prisma  = require('../config/prisma');

const JWT_SECRET = process.env.JWT_SECRET;

function extractToken(req) {
  if (req.cookies?.auth_token) return req.cookies.auth_token;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) return authHeader.split(' ')[1];
  return null;
}

/**
 * authenticate — verifies the JWT and attaches a snake_case user object to
 * req.user (matching the shape all controllers already expect).
 */
const authenticate = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await prisma.user.findUnique({
      where:  { id: decoded.id },
      select: {
        id:           true,
        username:     true,
        email:        true,
        fullName:     true,
        role:         true,
        departmentId: true,
        isActive:     true,
        canEditArchive: true,
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }

    // Normalise to snake_case so all controllers continue to work unchanged
    req.user = {
      id:              user.id,
      username:        user.username,
      email:           user.email,
      full_name:       user.fullName,
      role:            user.role,
      department_id:   user.departmentId,
      is_active:       user.isActive,
      can_edit_archive: user.canEditArchive,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token has expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({
      where:  { id: decoded.id },
      select: { id: true, username: true, email: true, fullName: true, role: true, departmentId: true, isActive: true, canEditArchive: true },
    });
    if (user?.isActive) {
      req.user = {
        id: user.id, username: user.username, email: user.email,
        full_name: user.fullName, role: user.role,
        department_id: user.departmentId, is_active: user.isActive,
        can_edit_archive: user.canEditArchive,
      };
    }
  } catch (_) { /* optional — ignore */ }
  next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Required role(s): ${roles.join(', ')}.`,
    });
  }
  next();
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Insufficient permissions.' });
  }
  next();
};

module.exports = { authenticate, optionalAuth, requireRole, authorize };
