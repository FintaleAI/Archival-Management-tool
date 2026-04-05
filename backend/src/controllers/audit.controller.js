const { db } = require('../config/database');

// ─── GET /api/audit ────────────────────────────────────────────────────────────
const getAuditLogs = (req, res, next) => {
  try {
    const {
      user_id, action, entity_type, entity_id,
      start_date, end_date, search,
      page = 1, limit = 50
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    if (user_id) {
      conditions.push('al.user_id = ?');
      params.push(parseInt(user_id));
    }
    if (action) {
      conditions.push('al.action LIKE ?');
      params.push(`%${action}%`);
    }
    if (entity_type) {
      conditions.push('al.entity_type = ?');
      params.push(entity_type);
    }
    if (entity_id) {
      conditions.push('al.entity_id = ?');
      params.push(String(entity_id));
    }
    if (start_date) {
      conditions.push("date(al.created_at) >= ?");
      params.push(start_date);
    }
    if (end_date) {
      conditions.push("date(al.created_at) <= ?");
      params.push(end_date);
    }
    if (search) {
      conditions.push('(al.username LIKE ? OR al.full_name LIKE ? OR al.action LIKE ? OR al.details LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM audit_log al ${where}`).get(...params).cnt;

    const logs = db.prepare(`
      SELECT al.id, al.user_id, al.username, al.full_name,
             al.action, al.entity_type, al.entity_id,
             al.details, al.ip_address, al.user_agent, al.created_at
      FROM audit_log al
      ${where}
      ORDER BY al.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    // Parse JSON details for readability
    const logsFormatted = logs.map(log => ({
      ...log,
      details: (() => {
        try { return log.details ? JSON.parse(log.details) : null; } catch { return log.details; }
      })()
    }));

    return res.json({
      success: true,
      data: {
        logs: logsFormatted,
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

// ─── GET /api/audit/actions ────────────────────────────────────────────────────
// Returns distinct action types for filter dropdowns
const getAuditActions = (req, res, next) => {
  try {
    const actions = db.prepare(`
      SELECT DISTINCT action FROM audit_log ORDER BY action ASC
    `).all().map(r => r.action);

    return res.json({ success: true, data: { actions } });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/audit/:id ────────────────────────────────────────────────────────
const getAuditLogEntry = (req, res, next) => {
  try {
    const log = db.prepare('SELECT * FROM audit_log WHERE id = ?').get(parseInt(req.params.id));
    if (!log) {
      return res.status(404).json({ success: false, message: 'Audit log entry not found.' });
    }

    let details = log.details;
    try { details = JSON.parse(log.details); } catch { /* keep as string */ }

    return res.json({ success: true, data: { log: { ...log, details } } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAuditLogs, getAuditActions, getAuditLogEntry };
