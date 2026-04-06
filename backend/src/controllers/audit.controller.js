const { Prisma } = require('@prisma/client');
const prisma = require('../config/prisma');

// ─── GET /api/audit ────────────────────────────────────────────────────────────
const getAuditLogs = async (req, res, next) => {
  try {
    const {
      user_id, action, entity_type, entity_id,
      start_date, end_date, search,
      page = 1, limit = 50,
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build Prisma where
    const where = {};
    if (user_id)     where.userId     = parseInt(user_id);
    if (entity_type) where.entityType = entity_type;
    if (entity_id)   where.entityId   = String(entity_id);
    if (action)      where.action     = { contains: action, mode: 'insensitive' };
    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
        { action:   { contains: search, mode: 'insensitive' } },
        { details:  { contains: search, mode: 'insensitive' } },
      ];
    }

    // Date filters on the DateTime createdAt column
    if (start_date || end_date) {
      where.createdAt = {};
      if (start_date) where.createdAt.gte = new Date(`${start_date}T00:00:00.000Z`);
      if (end_date)   where.createdAt.lte = new Date(`${end_date}T23:59:59.999Z`);
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take:    parseInt(limit),
        select: {
          id: true, userId: true, username: true, fullName: true,
          action: true, entityType: true, entityId: true,
          details: true, ipAddress: true, userAgent: true, createdAt: true,
        },
      }),
    ]);

    const logsFormatted = logs.map(log => ({
      id:          log.id,
      user_id:     log.userId,
      username:    log.username,
      full_name:   log.fullName,
      action:      log.action,
      entity_type: log.entityType,
      entity_id:   log.entityId,
      ip_address:  log.ipAddress,
      user_agent:  log.userAgent,
      created_at:  log.createdAt,
      details: (() => {
        try { return log.details ? JSON.parse(log.details) : null; } catch { return log.details; }
      })(),
    }));

    return res.json({
      success: true,
      data: {
        logs: logsFormatted,
        pagination: {
          total,
          page:       parseInt(page),
          limit:      parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/audit/actions ────────────────────────────────────────────────────
const getAuditActions = async (req, res, next) => {
  try {
    const rows = await prisma.$queryRaw`
      SELECT DISTINCT action FROM audit_log ORDER BY action ASC
    `;
    return res.json({ success: true, data: { actions: rows.map(r => r.action) } });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/audit/:id ────────────────────────────────────────────────────────
const getAuditLogEntry = async (req, res, next) => {
  try {
    const log = await prisma.auditLog.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!log) {
      return res.status(404).json({ success: false, message: 'Audit log entry not found.' });
    }

    let details = log.details;
    try { details = JSON.parse(log.details); } catch { /* keep as string */ }

    return res.json({
      success: true,
      data: {
        log: {
          id:          log.id,
          user_id:     log.userId,
          username:    log.username,
          full_name:   log.fullName,
          action:      log.action,
          entity_type: log.entityType,
          entity_id:   log.entityId,
          ip_address:  log.ipAddress,
          user_agent:  log.userAgent,
          created_at:  log.createdAt,
          details,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAuditLogs, getAuditActions, getAuditLogEntry };
