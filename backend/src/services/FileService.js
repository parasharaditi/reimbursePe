const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');
const { Readable } = require('stream');
const {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE,
  ROLES,
} = require('../config/constants');
const { createError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

let bucket;

const getBucket = () => {
  if (!bucket) {
    bucket = new GridFSBucket(mongoose.connection.db, {
      bucketName: 'attachments',
    });
  }
  return bucket;
};

class FileService {
  /**
   * Upload a file buffer to GridFS and return the stored file metadata.
   */
  async upload(buffer, originalname, mimetype) {
    if (!ALLOWED_MIME_TYPES.includes(mimetype)) {
      throw createError(
        415,
        `Unsupported file type: ${mimetype}`,
        'UNSUPPORTED_MEDIA_TYPE',
      );
    }
    if (buffer.length > MAX_FILE_SIZE) {
      throw createError(413, 'File exceeds 5 MB limit', 'FILE_TOO_LARGE');
    }

    const b = getBucket();
    const uploadStream = b.openUploadStream(originalname, { contentType: mimetype });

    await new Promise((resolve, reject) => {
      const readable = Readable.from(buffer);
      readable.pipe(uploadStream);
      uploadStream.on('finish', resolve);
      uploadStream.on('error', reject);
    });

    return {
      fileId: uploadStream.id,
      filename: originalname,
      mimetype,
      uploadedAt: new Date(),
    };
  }

  /**
   * Stream a file from GridFS to the response.
   */
  async stream(fileId, res) {
    const b = getBucket();
    const objectId = new mongoose.Types.ObjectId(fileId);

    const files = await b.find({ _id: objectId }).toArray();
    if (!files.length) {
      throw createError(404, 'Attachment not found', 'NOT_FOUND');
    }

    const file = files[0];
    res.set('Content-Type', file.contentType);
    res.set(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(file.filename)}"`,
    );

    const downloadStream = b.openDownloadStream(objectId);
    downloadStream.on('error', (err) => {
      logger.error(`GridFS download error: ${err.message}`);
    });
    downloadStream.pipe(res);
  }

  /**
   * Delete a file from GridFS.
   */
  async delete(fileId) {
    try {
      const b = getBucket();
      await b.delete(new mongoose.Types.ObjectId(fileId));
    } catch (err) {
      logger.warn(`GridFS delete error for ${fileId}: ${err.message}`);
    }
  }

  /**
   * Assert that the requesting user may access this claim's attachment.
   * Allowed: owner, direct manager, finance role.
   */
  assertCanAccess(user, claim) {
    const isOwner =
      user._id.toString() === claim.employeeId.toString();
    const isManager =
      user.role === ROLES.MANAGER &&
      user._id.toString() === (claim.managerId || '').toString();
    const isFinance = user.role === ROLES.FINANCE;

    if (!isOwner && !isManager && !isFinance) {
      throw createError(403, 'Access denied', 'FORBIDDEN');
    }
  }
}

module.exports = new FileService();
