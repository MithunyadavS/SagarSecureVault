const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const auditController = require('../controllers/auditController');

router.use(protect);

router.get('/', auditController.getMyAuditLogs);
router.get('/document/:documentId', auditController.getDocumentAuditLogs);

module.exports = router;