const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');

router.get('/:token', shareController.getPublicShareInfo);
router.post('/:token/verify', shareController.verifyPublicSharePassword);
router.get('/:token/download', shareController.downloadPublicShare);

module.exports = router;