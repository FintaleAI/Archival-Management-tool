const prisma = require('../config/prisma');
const { logAudit, formatDept } = require('../utils/dbUtils');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

// ─── GET /api/departments ─────────────────────────────────────────────────────
const getDepartments = async (req, res, next) => {
  try {
    const includeInactive = req.query.include_inactive === 'true';

    const departments = await prisma.department.findMany({
      where:   includeInactive ? {} : { isActive: true },
      include: { _count: { select: { users: { where: { isActive: true } } } } },
      orderBy: { name: 'asc' },
    });

    return res.json({ success: true, data: { departments: departments.map(formatDept) } });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/departments/:id ─────────────────────────────────────────────────
const getDepartment = async (req, res, next) => {
  try {
    const dept = await prisma.department.findUnique({
      where:   { id: parseInt(req.params.id) },
      include: { _count: { select: { users: { where: { isActive: true } } } } },
    });

    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    return res.json({ success: true, data: { department: formatDept(dept) } });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/departments ────────────────────────────────────────────────────
const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;

    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'name and code are required.' });
    }

    const cleanName = name.trim();
    const cleanCode = code.trim().toUpperCase();

    const existing = await prisma.department.findFirst({
      where: { OR: [{ name: cleanName }, { code: cleanCode }] },
    });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Department name or code already exists.' });
    }

    const dept = await prisma.department.create({
      data:    { name: cleanName, code: cleanCode, description: description?.trim() || null },
      include: { _count: { select: { users: { where: { isActive: true } } } } },
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPARTMENT_CREATE', 'department',
      dept.id, { name, code }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      data:    { department: formatDept(dept) },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/departments/:id ─────────────────────────────────────────────────
const updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, description } = req.body;

    const existing = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    if (name || code) {
      const dup = await prisma.department.findFirst({
        where: {
          OR: [
            { name: name ?? existing.name },
            { code: code?.toUpperCase() ?? existing.code },
          ],
          NOT: { id: parseInt(id) },
        },
      });
      if (dup) {
        return res.status(409).json({ success: false, message: 'Another department with that name or code already exists.' });
      }
    }

    const data = {};
    if (name)                data.name        = name.trim();
    if (code)                data.code        = code.trim().toUpperCase();
    if (description !== undefined) data.description = description?.trim() || null;

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    const updated = await prisma.department.update({
      where:   { id: parseInt(id) },
      data,
      include: { _count: { select: { users: { where: { isActive: true } } } } },
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPARTMENT_UPDATE', 'department',
      id, { name, code }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: 'Department updated successfully.',
      data:    { department: formatDept(updated) },
    });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/departments/:id  (soft-deactivate) ──────────────────────────
const deleteDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;

    const dept = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const userCount = await prisma.user.count({
      where: { departmentId: parseInt(id), isActive: true },
    });
    if (userCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot deactivate department: ${userCount} active user(s) are assigned to it.`,
      });
    }

    await prisma.department.update({ where: { id: parseInt(id) }, data: { isActive: false } });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPARTMENT_DEACTIVATE', 'department',
      id, { name: dept.name }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Department deactivated successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDepartments, getDepartment, createDepartment, updateDepartment, deleteDepartment };
