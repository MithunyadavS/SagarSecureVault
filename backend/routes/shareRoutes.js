const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const shareController = require('../controllers/shareController');

router.use(protect);

router.post('/', shareController.createShare);
router.get('/', shareController.listShares);
router.get('/:id', shareController.getShareById);
router.delete('/:id', shareController.revokeShare);

module.exports = router;