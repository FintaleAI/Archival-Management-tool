const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db, logAudit } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

// Cookie lifetime in ms — must match JWT expiry
const COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours

function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    'unknown'
  );
}

/**
 * Sets the auth cookie on the response.
 * httpOnly prevents JS access; secure is enabled in production.
 * sameSite=strict blocks cross-site CSRF requests.
 */
function setAuthCookie(res, token) {
  res.cookie('auth_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/'
  });
}

function clearAuthCookie(res) {
  res.clearCookie('auth_token', { httpOnly: true, path: '/' });
}

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required.' });
    }

    const user = db.prepare(`
      SELECT u.*, d.name AS department_name
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.username = ?
    `).get(username.trim().toLowerCase());

    const ip = getClientIp(req);
    const ua = req.headers['user-agent'] || '';

    if (!user) {
      logAudit(null, username, null, 'LOGIN_FAILED', 'auth', null,
        { reason: 'User not found', username }, ip, ua);
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    if (!user.is_active) {
      logAudit(user.id, user.username, user.full_name, 'LOGIN_FAILED', 'auth', String(user.id),
        { reason: 'Account deactivated' }, ip, ua);
      return res.status(401).json({ success: false, message: 'Account is deactivated. Contact administrator.' });
    }

    const passwordValid = await bcrypt.compare(password, user.password_hash);
    if (!passwordValid) {
      logAudit(user.id, user.username, user.full_name, 'LOGIN_FAILED', 'auth', String(user.id),
        { reason: 'Wrong password' }, ip, ua);
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    const payload = { id: user.id, username: user.username, role: user.role };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    db.prepare(`UPDATE users SET last_login = datetime('now','localtime') WHERE id = ?`).run(user.id);

    logAudit(user.id, user.username, user.full_name, 'LOGIN', 'auth', String(user.id),
      { role: user.role }, ip, ua);

    // Set token as HttpOnly cookie — not exposed to JavaScript
    setAuthCookie(res, token);

    return res.json({
      success: true,
      message: 'Login successful.',
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          department_id: user.department_id,
          department_name: user.department_name || null,
          can_edit_archive: user.can_edit_archive === 1
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/logout ────────────────────────────────────────────────────
const logout = (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const ua = req.headers['user-agent'] || '';

    if (req.user) {
      logAudit(req.user.id, req.user.username, req.user.full_name, 'LOGOUT', 'auth',
        String(req.user.id), null, ip, ua);
    }

    clearAuthCookie(res);
    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
const me = (req, res, next) => {
  try {
    const user = db.prepare(`
      SELECT u.id, u.username, u.email, u.full_name, u.role, u.department_id,
             u.is_active, u.last_login, u.created_at, u.can_edit_archive,
             d.name AS department_name, d.code AS department_code
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `).get(req.user.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

module.exports = { login, logout, me };
