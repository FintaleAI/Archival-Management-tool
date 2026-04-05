const bcrypt = require('bcryptjs');
const { db, logAudit } = require('../config/database');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

// ─── GET /api/users ───────────────────────────────────────────────────────────
const getUsers = (req, res, next) => {
  try {
    const { role, department_id, search, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = [];
    let params = [];

    // Non-super-admin can only see users of their own department
    if (req.user.role !== 'super_admin') {
      conditions.push('u.department_id = ?');
      params.push(req.user.department_id);
    }

    if (role) {
      conditions.push('u.role = ?');
      params.push(role);
    }
    if (department_id) {
      conditions.push('u.department_id = ?');
      params.push(parseInt(department_id));
    }
    if (search) {
      conditions.push('(u.username LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`
      SELECT COUNT(*) AS cnt FROM users u ${where}
    `).get(...params).cnt;

    const users = db.prepare(`
      SELECT u.id, u.username, u.email, u.full_name, u.role,
             u.department_id, d.name AS department_name, d.code AS department_code,
             u.is_active, u.last_login, u.created_at, u.updated_at, u.can_edit_archive
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    return res.json({
      success: true,
      data: {
        users,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/users ──────────────────────────────────────────────────────────
const createUser = async (req, res, next) => {
  try {
    const { username, email, password, full_name, role, department_id } = req.body;

    // Validation
    if (!username || !email || !password || !full_name || !role) {
      return res.status(400).json({ success: false, message: 'username, email, password, full_name and role are required.' });
    }

    const validRoles = ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    // Check duplicates
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(
      username.trim().toLowerCase(), email.trim().toLowerCase()
    );
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Username or email already exists.' });
    }

    const hash = await bcrypt.hash(password, 10);

    const result = db.prepare(`
      INSERT INTO users (username, email, password_hash, full_name, role, department_id, is_active, created_by)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      username.trim().toLowerCase(),
      email.trim().toLowerCase(),
      hash,
      full_name.trim(),
      role,
      department_id || null,
      req.user.id
    );

    const newUser = db.prepare(`
      SELECT u.id, u.username, u.email, u.full_name, u.role,
             u.department_id, d.name AS department_name,
             u.is_active, u.created_at
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `).get(result.lastInsertRowid);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'USER_CREATE', 'user',
      String(result.lastInsertRowid), { username, role, department_id }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({ success: true, message: 'User created successfully.', data: { user: newUser } });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id ───────────────────────────────────────────────────────
const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { email, full_name, role, department_id, password } = req.body;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(parseInt(id));
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Prevent non-super-admin from elevating roles
    if (req.user.role !== 'super_admin' && role && role !== user.role) {
      return res.status(403).json({ success: false, message: 'Only super_admin can change user roles.' });
    }

    const fields = [];
    const params = [];

    if (email) { fields.push('email = ?'); params.push(email.trim().toLowerCase()); }
    if (full_name) { fields.push('full_name = ?'); params.push(full_name.trim()); }
    if (role) {
      const validRoles = ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid role.' });
      }
      fields.push('role = ?'); params.push(role);
    }
    if (department_id !== undefined) { fields.push('department_id = ?'); params.push(department_id || null); }
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
      }
      const hash = await bcrypt.hash(password, 10);
      fields.push('password_hash = ?'); params.push(hash);
    }

    if (fields.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    fields.push("updated_at = datetime('now','localtime')");
    params.push(parseInt(id));

    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare(`
      SELECT u.id, u.username, u.email, u.full_name, u.role,
             u.department_id, d.name AS department_name,
             u.is_active, u.last_login, u.updated_at
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `).get(parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name, 'USER_UPDATE', 'user',
      id, { updatedFields: Object.keys(req.body).filter(k => k !== 'password') }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'User updated successfully.', data: { user: updated } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/users/:id ────────────────────────────────────────────────────
const deleteUser = (req, res, next) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(parseInt(id));
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Soft delete
    db.prepare(`UPDATE users SET is_active = 0, updated_at = datetime('now','localtime') WHERE id = ?`).run(parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name, 'USER_DELETE', 'user',
      id, { deletedUsername: user.username }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'User deactivated successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id/toggle-status ────────────────────────────────────────
const toggleStatus = (req, res, next) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot toggle your own status.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(parseInt(id));
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const newStatus = user.is_active ? 0 : 1;
    db.prepare(`UPDATE users SET is_active = ?, updated_at = datetime('now','localtime') WHERE id = ?`).run(newStatus, parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name,
      newStatus ? 'USER_ACTIVATE' : 'USER_DEACTIVATE', 'user', id,
      { username: user.username }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully.`,
      data: { is_active: newStatus === 1 }
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id/toggle-archive-edit ──────────────────────────────────
const toggleArchiveEdit = (req, res, next) => {
  try {
    const { id } = req.params;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(parseInt(id));
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role !== 'archival_user') {
      return res.status(400).json({ success: false, message: 'Archive edit permission only applies to archival_user role.' });
    }

    const newVal = user.can_edit_archive ? 0 : 1;
    db.prepare(`UPDATE users SET can_edit_archive = ?, updated_at = datetime('now','localtime') WHERE id = ?`).run(newVal, parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name,
      newVal ? 'ARCHIVE_EDIT_ENABLED' : 'ARCHIVE_EDIT_DISABLED', 'user', id,
      { username: user.username }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: `Archive editing ${newVal ? 'enabled' : 'disabled'} for ${user.full_name || user.username}.`,
      data: { can_edit_archive: newVal === 1 }
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers, createUser, updateUser, deleteUser, toggleStatus, toggleArchiveEdit };
