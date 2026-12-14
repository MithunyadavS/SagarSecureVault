# SecureVault Architecture

## Stack

React (Vite) + Tailwind | Express + Node.js | MongoDB Atlas (Mongoose) | Cloudinary (private/authenticated assets)

## Responsibilities

- Frontend: UI only. Calls REST API under /api. Holds access token in memory.
- Backend: auth, validation, authorization, share-link rules, audit logging, streaming files.
- MongoDB: metadata only (users, documents, shares, audit logs). Never file bytes.
- Cloudinary: file bytes, private. Backend alone holds credentials; no public URLs.

## Collections

- User: name, email (unique), password (bcrypt hash), role (user|admin)
- Document: owner -> User, originalName, storageKey, mimeType, size
- Share: document -> Document, owner -> User, tokenHash (SHA-256), passwordHash (optional bcrypt),
  expiresAt, maxDownloads, downloadCount, isRevoked
- AuditLog: user (nullable), document, share, action, ipAddress, createdAt

## Key flows

Upload: JWT check -> Multer -> validate size/extension/magic bytes -> Cloudinary private upload -> save metadata.
Shared download: hash token -> find share -> check revoked/expired -> password check ->
atomic downloadCount increment (findOneAndUpdate with downloadCount < maxDownloads) ->
stream file from Cloudinary -> audit log.

## Security rules

- Every document/share query is scoped by owner.
- Raw share token is never stored.
- Public routes live under /api/public/\*.
