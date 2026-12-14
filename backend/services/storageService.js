const crypto = require('crypto');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const cloudinary = require('../config/cloudinary');
const ApiError = require('../utils/ApiError');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
const SUPABASE_RAW_BUCKET = process.env.SUPABASE_RAW_BUCKET || 'securevault-raw';

const supabaseAdmin =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const isSafePlainText = (buf) => {
  for (let i = 0; i < buf.length; i += 1) {
    const byte = buf[i];
    const isAllowedControl = byte === 0x09 || byte === 0x0a || byte === 0x0d;
    const isControl = byte < 0x20 || byte === 0x7f;
    if (isControl && !isAllowedControl) {
      return false;
    }
  }
  return true;
};

const detectAndValidateFile = async (file) => {
  const buf = file.buffer;
  if (!buf || buf.length === 0) {
    throw new ApiError(400, 'Uploaded file is empty');
  }

  let detected = null;

  // PDF signature: %PDF-
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    detected = { detectedMime: 'application/pdf', resourceType: 'raw' };
  }
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  else if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    detected = { detectedMime: 'image/png', resourceType: 'image' };
  }
  // JPEG signature: FF D8 FF
  else if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    detected = { detectedMime: 'image/jpeg', resourceType: 'image' };
  }
  // WEBP signature: RIFF....WEBP
  else if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    detected = { detectedMime: 'image/webp', resourceType: 'image' };
  }
  // Plain text check
  else if (file.mimetype === 'text/plain' && isSafePlainText(buf)) {
    detected = { detectedMime: 'text/plain', resourceType: 'raw' };
  }

  if (!detected || file.mimetype !== detected.detectedMime) {
    throw new ApiError(400, 'File signature does not match supported document types');
  }

  return detected;
};

const buildObjectKey = ({ ownerId, originalName, resourceType }) => {
  const rawExt = path
    .extname(originalName || '')
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '');
  const safeExt = rawExt.startsWith('.') && rawExt.length > 1 ? rawExt : '';

  const baseName =
    path
      .basename(originalName || 'file', path.extname(originalName || ''))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'file';

  const randomSuffix = crypto.randomBytes(6).toString('hex');
  const suffixPart = resourceType === 'raw' ? safeExt : '';
  return `securevault/${ownerId}/${Date.now()}_${randomSuffix}_${baseName}${suffixPart}`;
};

const uploadRawToSupabase = async (buffer, { ownerId, originalName, contentType }) => {
  if (!supabaseAdmin) {
    throw new ApiError(500, 'Supabase Storage is not configured');
  }

  const objectPath = buildObjectKey({ ownerId, originalName, resourceType: 'raw' });

  const { error } = await supabaseAdmin.storage
    .from(SUPABASE_RAW_BUCKET)
    .upload(objectPath, buffer, {
      contentType: contentType || 'application/octet-stream',
      upsert: false,
    });

  if (error) {
    throw new ApiError(502, error.message || 'Supabase storage upload failed');
  }

  return {
    storageKey: `supabase:${objectPath}`,
    publicId: objectPath,
    resourceType: 'raw',
  };
};

const uploadPrivateBuffer = (buffer, { ownerId, originalName, resourceType, contentType }) => {
  if (resourceType === 'raw') {
    return uploadRawToSupabase(buffer, { ownerId, originalName, contentType });
  }

  const publicId = buildObjectKey({ ownerId, originalName, resourceType: 'image' });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        type: 'private',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          return reject(new ApiError(502, error.message || 'Cloud storage upload failed'));
        }
        resolve({
          storageKey: `image:${result.public_id}`,
          publicId: result.public_id,
          resourceType: 'image',
        });
      }
    );

    stream.end(buffer);
  });
};

const getSignedPrivateDownloadUrl = async (
  storageKey,
  expiresInSeconds = 60,
  originalName = ''
) => {
  const keyStr = String(storageKey || '');

  if (keyStr.startsWith('supabase:')) {
    if (!supabaseAdmin) {
      throw new ApiError(500, 'Supabase Storage is not configured');
    }
    const objectPath = keyStr.slice('supabase:'.length);
    const options = originalName ? { download: originalName } : { download: true };

    const { data, error } = await supabaseAdmin.storage
      .from(SUPABASE_RAW_BUCKET)
      .createSignedUrl(objectPath, expiresInSeconds, options);

    if (error || !data?.signedUrl) {
      throw new ApiError(502, error?.message || 'Failed to generate download URL');
    }

    return data.signedUrl;
  }

  const [resourceType, ...rest] = keyStr.split(':');
  const publicId = rest.join(':');
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  const options = {
    type: 'private',
    resource_type: resourceType || 'image',
    sign_url: true,
    expires_at: expiresAt,
    secure: true,
  };

  if (originalName) {
    options.attachment = true;
  }

  return cloudinary.url(publicId, options);
};

const deletePrivateAsset = async (storageKey) => {
  if (!storageKey) return;
  const keyStr = String(storageKey);

  if (keyStr.startsWith('supabase:')) {
    if (!supabaseAdmin) {
      throw new ApiError(500, 'Supabase Storage is not configured');
    }
    const objectPath = keyStr.slice('supabase:'.length);
    if (!objectPath) return;

    const { error } = await supabaseAdmin.storage
      .from(SUPABASE_RAW_BUCKET)
      .remove([objectPath]);

    if (error) {
      throw new ApiError(502, error.message || 'Failed to delete file from storage');
    }
    return;
  }

  const [resourceType, ...rest] = keyStr.split(':');
  const publicId = rest.join(':');
  if (!publicId) return;

  await cloudinary.uploader.destroy(publicId, {
    type: 'private',
    resource_type: resourceType || 'image',
    invalidate: true,
  });
};

module.exports = {
  detectAndValidateFile,
  uploadPrivateBuffer,
  getSignedPrivateDownloadUrl,
  deletePrivateAsset,
};