const prisma = require('../config/prisma');
const { logAudit } = require('../utils/dbUtils');

// ─── GET /api/archive-config/:departmentId ────────────────────────────────────
const getConfig = async (req, res) => {
  try {
    const fields = await prisma.deptArchiveConfig.findMany({
      where:   { departmentId: parseInt(req.params.departmentId), isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
    res.json({
      success: true,
      data: {
        fields: fields.map(f => ({
          id:            f.id,
          department_id: f.departmentId,
          field_key:     f.fieldKey,
          field_label:   f.fieldLabel,
          field_type:    f.fieldType,
          is_required:   f.isRequired,
          display_order: f.displayOrder,
          is_active:     f.isActive,
          created_by:    f.createdBy,
          created_at:    f.createdAt,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/archive-config/:departmentId ────────────────────────────────────
const updateConfig = async (req, res) => {
  try {
    const deptId = parseInt(req.params.departmentId);
    const { fields } = req.body;
    if (!Array.isArray(fields)) {
      return res.status(400).json({ success: false, message: 'fields must be an array' });
    }

    await prisma.$transaction(async (tx) => {
      // Deactivate all existing fields for this department
      await tx.deptArchiveConfig.updateMany({
        where: { departmentId: deptId },
        data:  { isActive: false },
      });

      // Upsert each field
      for (const f of fields) {
        await tx.deptArchiveConfig.upsert({
          where:  { departmentId_fieldKey: { departmentId: deptId, fieldKey: f.field_key } },
          update: {
            fieldLabel:   f.field_label,
            fieldType:    f.field_type || 'text',
            isRequired:   Boolean(f.is_required),
            displayOrder: f.display_order || 0,
            isActive:     true,
          },
          create: {
            departmentId: deptId,
            fieldKey:     f.field_key,
            fieldLabel:   f.field_label,
            fieldType:    f.field_type || 'text',
            isRequired:   Boolean(f.is_required),
            displayOrder: f.display_order || 0,
            isActive:     true,
            createdBy:    req.user.id,
          },
        });
      }
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPT_CONFIG_UPDATE',
      'dept_archive_config', deptId, { fields_count: fields.length }, req.ip, req.headers['user-agent']);

    res.json({ success: true, message: 'Configuration saved' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/archive-config/remarks ─────────────────────────────────────────
const getRemarks = async (req, res) => {
  try {
    const { department_id } = req.query;
    const remarks = await prisma.predefinedRemark.findMany({
      where: {
        isActive: true,
        OR: [
          { departmentId: null },
          ...(department_id ? [{ departmentId: parseInt(department_id) }] : []),
        ],
      },
      orderBy: { displayOrder: 'asc' },
    });
    res.json({
      success: true,
      data: {
        remarks: remarks.map(r => ({
          id:            r.id,
          department_id: r.departmentId,
          remark_text:   r.remarkText,
          display_order: r.displayOrder,
          is_active:     r.isActive,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/archive-config/remarks ────────────────────────────────────────
const addRemark = async (req, res) => {
  try {
    const { remark_text, department_id } = req.body;
    if (!remark_text?.trim()) {
      return res.status(400).json({ success: false, message: 'remark_text required' });
    }

    const maxOrder = await prisma.predefinedRemark.aggregate({ _max: { displayOrder: true } });
    const nextOrder = (maxOrder._max.displayOrder ?? 0) + 1;

    const remark = await prisma.predefinedRemark.create({
      data: {
        departmentId: department_id ? parseInt(department_id) : null,
        remarkText:   remark_text.trim(),
        displayOrder: nextOrder,
      },
    });

    res.json({ success: true, data: { id: remark.id } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/archive-config/remarks/:id ──────────────────────────────────
const deleteRemark = async (req, res) => {
  try {
    await prisma.predefinedRemark.update({
      where: { id: parseInt(req.params.id) },
      data:  { isActive: false },
    });
    res.json({ success: true, message: 'Remark deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/archive-config/:departmentId/search-columns ─────────────────────
const getSearchColumns = async (req, res) => {
  try {
    const columns = await prisma.deptSearchColumn.findMany({
      where:   { departmentId: parseInt(req.params.departmentId), isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
    res.json({
      success: true,
      data: {
        columns: columns.map(c => ({
          id:            c.id,
          department_id: c.departmentId,
          field_key:     c.fieldKey,
          field_label:   c.fieldLabel,
          display_order: c.displayOrder,
          is_active:     c.isActive,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /api/archive-config/:departmentId/search-columns ─────────────────────
const updateSearchColumns = async (req, res) => {
  try {
    const deptId = parseInt(req.params.departmentId);
    const { columns } = req.body;
    if (!Array.isArray(columns)) {
      return res.status(400).json({ success: false, message: 'columns must be an array' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.deptSearchColumn.updateMany({
        where: { departmentId: deptId },
        data:  { isActive: false },
      });

      for (const c of columns) {
        await tx.deptSearchColumn.upsert({
          where:  { departmentId_fieldKey: { departmentId: deptId, fieldKey: c.field_key } },
          update: { fieldLabel: c.field_label, displayOrder: c.display_order || 0, isActive: true },
          create: { departmentId: deptId, fieldKey: c.field_key, fieldLabel: c.field_label, displayOrder: c.display_order || 0, isActive: true },
        });
      }
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'SEARCH_COLS_UPDATE',
      'dept_search_columns', deptId, { count: columns.length }, req.ip, req.headers['user-agent']);

    res.json({ success: true, message: 'Search columns saved' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/archive-config/field-keys ──────────────────────────────────────
const getCustomFieldKeys = async (req, res) => {
  try {
    const [archiveRows, searchRows] = await Promise.all([
      prisma.deptArchiveConfig.findMany({
        where:  { isActive: true },
        select: { fieldKey: true },
        distinct: ['fieldKey'],
      }),
      prisma.deptSearchColumn.findMany({
        where:  { isActive: true },
        select: { fieldKey: true },
        distinct: ['fieldKey'],
      }),
    ]);

    const allKeys = [...new Set([
      ...archiveRows.map(r => r.fieldKey),
      ...searchRows.map(r => r.fieldKey),
    ])];

    res.json({ success: true, data: { field_keys: allKeys } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getConfig, updateConfig,
  getRemarks, addRemark, deleteRemark,
  getSearchColumns, updateSearchColumns,
  getCustomFieldKeys,
};
