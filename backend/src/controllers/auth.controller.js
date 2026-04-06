const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const prisma  = require('../config/prisma');
const { logAudit, formatUser } = require('../utils/dbUtils');

const JWT_SECRET     = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
const COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    req.ip || 'unknown'
  );
}

function setAuthCookie(res, token) {
  res.cookie('auth_token', token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge:   COOKIE_MAX_AGE_MS,
    path:     '/',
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

    const ip = getClientIp(req);
    const ua = req.headers['user-agent'] || '';

    const user = await prisma.user.findFirst({
      where:   { username: username.trim().toLowerCase() },
      include: { department: { select: { name: true, code: true } } },
    });

    if (!user) {
      logAudit(null, username, null, 'LOGIN_FAILED', 'auth', null, { reason: 'User not found', username }, ip, ua);
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    if (!user.isActive) {
      logAudit(user.id, user.username, user.fullName, 'LOGIN_FAILED', 'auth', user.id,
        { reason: 'Account deactivated' }, ip, ua);
      return res.status(401).json({ success: false, message: 'Account is deactivated. Contact administrator.' });
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      logAudit(user.id, user.username, user.fullName, 'LOGIN_FAILED', 'auth', user.id,
        { reason: 'Wrong password' }, ip, ua);
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    const payload = { id: user.id, username: user.username, role: user.role };
    const token   = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });

    logAudit(user.id, user.username, user.fullName, 'LOGIN', 'auth', user.id, { role: user.role }, ip, ua);

    setAuthCookie(res, token);

    return res.json({
      success: true,
      message: 'Login successful.',
      data: { user: formatUser(user) },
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
      logAudit(req.user.id, req.user.username, req.user.full_name,
        'LOGOUT', 'auth', req.user.id, null, ip, ua);
    }
    clearAuthCookie(res);
    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
const me = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where:   { id: req.user.id },
      include: { department: { select: { name: true, code: true } } },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({ success: true, data: { user: formatUser(user) } });
  } catch (err) {
    next(err);
  }
};

module.exports = { login, logout, me };
