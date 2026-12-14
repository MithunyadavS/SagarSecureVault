const multer = require('multer');
const ApiError = require('../utils/ApiError');

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter(req, file, cb) {
    const allowedMimes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'text/plain',
    ];
    if (!allowedMimes.includes(file.mimetype)) {
      return cb(new ApiError(400, 'Unsupported file type'));
    }
    cb(null, true);
  },
});

module.exports = upload;