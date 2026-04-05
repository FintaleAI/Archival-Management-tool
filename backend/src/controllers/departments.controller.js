const { db, logAudit } = require('../config/database');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

// ─── GET /api/departments ─────────────────────────────────────────────────────
const getDepartments = (req, res, next) => {
  try {
    const { include_inactive } = req.query;

    let query = `
      SELECT d.id, d.name, d.code, d.description, d.is_active, d.created_at,
             COUNT(u.id) AS user_count
      FROM departments d
      LEFT JOIN users u ON u.department_id = d.id AND u.is_active = 1
    `;

    if (!include_inactive || include_inactive !== 'true') {
      query += ' WHERE d.is_active = 1';
    }

    query += ' GROUP BY d.id ORDER BY d.name ASC';

    const departments = db.prepare(query).all();

    return res.json({ success: true, data: { departments } });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/departments/:id ─────────────────────────────────────────────────
const getDepartment = (req, res, next) => {
  try {
    const dept = db.prepare(`
      SELECT d.*, COUNT(u.id) AS user_count
      FROM departments d
      LEFT JOIN users u ON u.department_id = d.id AND u.is_active = 1
      WHERE d.id = ?
      GROUP BY d.id
    `).get(parseInt(req.params.id));

    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    return res.json({ success: true, data: { department: dept } });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/departments ────────────────────────────────────────────────────
const createDepartment = (req, res, next) => {
  try {
    const { name, code, description } = req.body;

    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'name and code are required.' });
    }

    // Check duplicates
    const existing = db.prepare('SELECT id FROM departments WHERE name = ? OR code = ?').get(
      name.trim(), code.trim().toUpperCase()
    );
    if (existing) {
      return res.status(409).json({ success: false, message: 'Department name or code already exists.' });
    }

    const result = db.prepare(`
      INSERT INTO departments (name, code, description, is_active)
      VALUES (?, ?, ?, 1)
    `).run(name.trim(), code.trim().toUpperCase(), description?.trim() || null);

    const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(result.lastInsertRowid);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPARTMENT_CREATE', 'department',
      String(result.lastInsertRowid), { name, code }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({ success: true, message: 'Department created successfully.', data: { department: dept } });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/departments/:id ─────────────────────────────────────────────────
const updateDepartment = (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, description } = req.body;

    const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(parseInt(id));
    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    // Check duplicates (excluding self)
    if (name || code) {
      const dup = db.prepare(`
        SELECT id FROM departments WHERE (name = ? OR code = ?) AND id != ?
      `).get(name || dept.name, code?.toUpperCase() || dept.code, parseInt(id));
      if (dup) {
        return res.status(409).json({ success: false, message: 'Another department with that name or code already exists.' });
      }
    }

    const fields = [];
    const params = [];

    if (name) { fields.push('name = ?'); params.push(name.trim()); }
    if (code) { fields.push('code = ?'); params.push(code.trim().toUpperCase()); }
    if (description !== undefined) { fields.push('description = ?'); params.push(description?.trim() || null); }

    if (fields.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    params.push(parseInt(id));
    db.prepare(`UPDATE departments SET ${fields.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare('SELECT * FROM departments WHERE id = ?').get(parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPARTMENT_UPDATE', 'department',
      id, { name, code }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Department updated successfully.', data: { department: updated } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/departments/:id  (soft-deactivate) ──────────────────────────
const deleteDepartment = (req, res, next) => {
  try {
    const { id } = req.params;

    const dept = db.prepare('SELECT * FROM departments WHERE id = ?').get(parseInt(id));
    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    // Check if any active users are assigned
    const userCount = db.prepare(
      'SELECT COUNT(*) AS cnt FROM users WHERE department_id = ? AND is_active = 1'
    ).get(parseInt(id)).cnt;

    if (userCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot deactivate department: ${userCount} active user(s) are assigned to it.`
      });
    }

    db.prepare('UPDATE departments SET is_active = 0 WHERE id = ?').run(parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPARTMENT_DEACTIVATE', 'department',
      id, { name: dept.name }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Department deactivated successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDepartments, getDepartment, createDepartment, updateDepartment, deleteDepartment };
