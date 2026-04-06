const bcrypt = require('bcryptjs');
const prisma  = require('../config/prisma');
const { logAudit, formatUser } = require('../utils/dbUtils');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

const VALID_ROLES = ['super_admin', 'controller_admin', 'archival_user', 'hod_viewer'];

// ─── GET /api/users ───────────────────────────────────────────────────────────
const getUsers = async (req, res, next) => {
  try {
    const { role, department_id, search, page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};

    if (req.user.role !== 'super_admin') {
      where.departmentId = req.user.department_id;
    }
    if (role)          where.role         = role;
    if (department_id) where.departmentId = parseInt(department_id);
    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
        { email:    { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include:  { department: { select: { name: true, code: true } } },
        orderBy:  { createdAt: 'desc' },
        skip,
        take:     parseInt(limit),
      }),
    ]);

    return res.json({
      success: true,
      data: {
        users: users.map(formatUser),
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

// ─── POST /api/users ──────────────────────────────────────────────────────────
const createUser = async (req, res, next) => {
  try {
    const { username, email, password, full_name, role, department_id } = req.body;

    if (!username || !email || !password || !full_name || !role) {
      return res.status(400).json({ success: false, message: 'username, email, password, full_name and role are required.' });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: `Invalid role. Must be one of: ${VALID_ROLES.join(', ')}` });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail    = email.trim().toLowerCase();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ username: cleanUsername }, { email: cleanEmail }] },
    });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Username or email already exists.' });
    }

    const hash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        username:     cleanUsername,
        email:        cleanEmail,
        passwordHash: hash,
        fullName:     full_name.trim(),
        role,
        departmentId: department_id ? parseInt(department_id) : null,
        createdBy:    req.user.id,
      },
      include: { department: { select: { name: true, code: true } } },
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'USER_CREATE', 'user',
      newUser.id, { username, role, department_id }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({
      success: true,
      message: 'User created successfully.',
      data:    { user: formatUser(newUser) },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id ───────────────────────────────────────────────────────
const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { email, full_name, role, department_id, password } = req.body;

    const existing = await prisma.user.findUnique({ where: { id: parseInt(id) } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (req.user.role !== 'super_admin' && role && role !== existing.role) {
      return res.status(403).json({ success: false, message: 'Only super_admin can change user roles.' });
    }

    const data = {};
    if (email)           data.email        = email.trim().toLowerCase();
    if (full_name)       data.fullName      = full_name.trim();
    if (role) {
      if (!VALID_ROLES.includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid role.' });
      }
      data.role = role;
    }
    if (department_id !== undefined) data.departmentId = department_id ? parseInt(department_id) : null;
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
      }
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update.' });
    }

    const updated = await prisma.user.update({
      where:   { id: parseInt(id) },
      data,
      include: { department: { select: { name: true, code: true } } },
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'USER_UPDATE', 'user',
      id, { updatedFields: Object.keys(req.body).filter(k => k !== 'password') },
      getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'User updated successfully.', data: { user: formatUser(updated) } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/users/:id ────────────────────────────────────────────────────
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    const user = await prisma.user.findUnique({ where: { id: parseInt(id) } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    await prisma.user.update({ where: { id: parseInt(id) }, data: { isActive: false } });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'USER_DELETE', 'user',
      id, { deletedUsername: user.username }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'User deactivated successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id/toggle-status ────────────────────────────────────────
const toggleStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot toggle your own status.' });
    }

    const user = await prisma.user.findUnique({ where: { id: parseInt(id) } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const newStatus = !user.isActive;
    await prisma.user.update({ where: { id: parseInt(id) }, data: { isActive: newStatus } });

    logAudit(req.user.id, req.user.username, req.user.full_name,
      newStatus ? 'USER_ACTIVATE' : 'USER_DEACTIVATE', 'user',
      id, { username: user.username }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully.`,
      data:    { is_active: newStatus },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id/reset-password ───────────────────────────────────────
const resetPassword = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { new_password } = req.body;
    const targetId = parseInt(id);

    // Cannot reset your own password through this endpoint
    if (targetId === req.user.id) {
      return res.status(400).json({ success: false, message: 'Use your account settings to change your own password.' });
    }

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Only super_admin can reset another super_admin's password
    if (target.role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Only a super admin can reset another super admin\'s password.' });
    }

    // controller_admin can only reset passwords for users within their own department
    if (req.user.role === 'controller_admin') {
      if (target.departmentId !== req.user.department_id) {
        return res.status(403).json({ success: false, message: 'You can only reset passwords for users in your own department.' });
      }
    }

    const hash = await bcrypt.hash(new_password, 10);
    await prisma.user.update({ where: { id: targetId }, data: { passwordHash: hash } });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'PASSWORD_RESET', 'user',
      id, { targetUsername: target.username }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: `Password for "${target.username}" has been reset successfully.`,
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/users/:id/toggle-archive-edit ──────────────────────────────────
const toggleArchiveEdit = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({ where: { id: parseInt(id) } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role !== 'archival_user') {
      return res.status(400).json({ success: false, message: 'Archive edit permission only applies to archival_user role.' });
    }

    const newVal = !user.canEditArchive;
    await prisma.user.update({ where: { id: parseInt(id) }, data: { canEditArchive: newVal } });

    logAudit(req.user.id, req.user.username, req.user.full_name,
      newVal ? 'ARCHIVE_EDIT_ENABLED' : 'ARCHIVE_EDIT_DISABLED', 'user',
      id, { username: user.username }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: `Archive editing ${newVal ? 'enabled' : 'disabled'} for ${user.fullName || user.username}.`,
      data:    { can_edit_archive: newVal },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers, createUser, updateUser, deleteUser, toggleStatus, toggleArchiveEdit, resetPassword };
