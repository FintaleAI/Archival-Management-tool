const { db, logAudit } = require('../config/database');

// GET /api/archive-config/:departmentId — get field config
const getConfig = (req, res) => {
  try {
    const { departmentId } = req.params;
    const fields = db.prepare(`
      SELECT * FROM dept_archive_config
      WHERE department_id = ? AND is_active = 1
      ORDER BY display_order ASC
    `).all(departmentId);
    res.json({ success: true, data: { fields } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/archive-config/:departmentId — replace field config
const updateConfig = (req, res) => {
  try {
    const { departmentId } = req.params;
    const { fields } = req.body; // array of { field_key, field_label, field_type, is_required, display_order }
    if (!Array.isArray(fields)) return res.status(400).json({ success: false, message: 'fields must be an array' });

    // Deactivate all existing fields for this dept
    db.prepare('UPDATE dept_archive_config SET is_active = 0 WHERE department_id = ?').run(departmentId);

    // Upsert new fields
    const upsert = db.prepare(`
      INSERT INTO dept_archive_config (department_id, field_key, field_label, field_type, is_required, display_order, is_active, created_by)
      VALUES (@department_id, @field_key, @field_label, @field_type, @is_required, @display_order, 1, @created_by)
      ON CONFLICT(department_id, field_key) DO UPDATE SET
        field_label = excluded.field_label,
        field_type = excluded.field_type,
        is_required = excluded.is_required,
        display_order = excluded.display_order,
        is_active = 1
    `);
    const insertMany = db.transaction(() => {
      for (const f of fields) {
        upsert.run({
          department_id: departmentId,
          field_key: f.field_key,
          field_label: f.field_label,
          field_type: f.field_type || 'text',
          is_required: f.is_required ? 1 : 0,
          display_order: f.display_order || 0,
          created_by: req.user.id
        });
      }
    });
    insertMany();
    logAudit(req.user.id, req.user.username, req.user.full_name, 'DEPT_CONFIG_UPDATE', 'dept_archive_config', departmentId, { fields_count: fields.length }, req.ip, req.headers['user-agent']);
    res.json({ success: true, message: 'Configuration saved' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/archive-config/remarks — get all predefined remarks
const getRemarks = (req, res) => {
  try {
    const { department_id } = req.query;
    const remarks = db.prepare(`
      SELECT * FROM predefined_remarks
      WHERE is_active = 1
        AND (department_id IS NULL OR department_id = ?)
      ORDER BY display_order ASC
    `).all(department_id || null);
    res.json({ success: true, data: { remarks } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/archive-config/remarks — add a predefined remark
const addRemark = (req, res) => {
  try {
    const { remark_text, department_id } = req.body;
    if (!remark_text?.trim()) return res.status(400).json({ success: false, message: 'remark_text required' });
    const maxOrder = db.prepare('SELECT MAX(display_order) as mo FROM predefined_remarks').get().mo || 0;
    const result = db.prepare(`
      INSERT INTO predefined_remarks (department_id, remark_text, display_order)
      VALUES (?, ?, ?)
    `).run(department_id || null, remark_text.trim(), maxOrder + 1);
    res.json({ success: true, data: { id: result.lastInsertRowid } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/archive-config/remarks/:id
const deleteRemark = (req, res) => {
  try {
    db.prepare('UPDATE predefined_remarks SET is_active = 0 WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Remark deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/archive-config/:departmentId/search-columns
const getSearchColumns = (req, res) => {
  try {
    const { departmentId } = req.params;
    const columns = db.prepare(`
      SELECT * FROM dept_search_columns
      WHERE department_id = ? AND is_active = 1
      ORDER BY display_order ASC
    `).all(departmentId);
    res.json({ success: true, data: { columns } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/archive-config/:departmentId/search-columns
const updateSearchColumns = (req, res) => {
  try {
    const { departmentId } = req.params;
    const { columns } = req.body; // [{ field_key, field_label, display_order }]
    if (!Array.isArray(columns)) return res.status(400).json({ success: false, message: 'columns must be an array' });

    // Deactivate all existing
    db.prepare('UPDATE dept_search_columns SET is_active = 0 WHERE department_id = ?').run(departmentId);

    // Upsert new columns
    const upsert = db.prepare(`
      INSERT INTO dept_search_columns (department_id, field_key, field_label, display_order, is_active)
      VALUES (@department_id, @field_key, @field_label, @display_order, 1)
      ON CONFLICT(department_id, field_key) DO UPDATE SET
        field_label   = excluded.field_label,
        display_order = excluded.display_order,
        is_active     = 1
    `);
    const insertMany = db.transaction(() => {
      for (const c of columns) {
        upsert.run({
          department_id: departmentId,
          field_key: c.field_key,
          field_label: c.field_label,
          display_order: c.display_order || 0
        });
      }
    });
    insertMany();
    logAudit(req.user.id, req.user.username, req.user.full_name, 'SEARCH_COLS_UPDATE', 'dept_search_columns', departmentId, { count: columns.length }, req.ip, req.headers['user-agent']);
    res.json({ success: true, message: 'Search columns saved' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/archive-config/field-keys — all unique field_keys across all dept configs
const getCustomFieldKeys = (req, res) => {
  try {
    const archiveKeys = db.prepare(
      'SELECT DISTINCT field_key FROM dept_archive_config WHERE is_active = 1'
    ).all().map(r => r.field_key);
    const searchKeys = db.prepare(
      'SELECT DISTINCT field_key FROM dept_search_columns WHERE is_active = 1'
    ).all().map(r => r.field_key);
    const allKeys = [...new Set([...archiveKeys, ...searchKeys])];
    res.json({ success: true, data: { field_keys: allKeys } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getConfig, updateConfig, getRemarks, addRemark, deleteRemark, getSearchColumns, updateSearchColumns, getCustomFieldKeys };
