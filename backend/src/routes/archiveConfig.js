const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { getConfig, updateConfig, getRemarks, addRemark, deleteRemark, getSearchColumns, updateSearchColumns, getCustomFieldKeys } = require('../controllers/archiveConfig.controller');

router.get('/field-keys', authenticate, getCustomFieldKeys);
router.get('/remarks', authenticate, getRemarks);
router.post('/remarks', authenticate, authorize('super_admin', 'controller_admin'), addRemark);
router.delete('/remarks/:id', authenticate, authorize('super_admin', 'controller_admin'), deleteRemark);
router.get('/:departmentId/search-columns', authenticate, getSearchColumns);
router.put('/:departmentId/search-columns', authenticate, authorize('super_admin', 'controller_admin'), updateSearchColumns);
router.get('/:departmentId', authenticate, getConfig);
router.put('/:departmentId', authenticate, authorize('super_admin', 'controller_admin'), updateConfig);

module.exports = router;
