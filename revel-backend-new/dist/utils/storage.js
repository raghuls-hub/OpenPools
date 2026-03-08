"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.s3 = void 0;
exports.uploadFile = uploadFile;
exports.deleteFile = deleteFile;
exports.getSignedDownloadUrl = getSignedDownloadUrl;
exports.getPublicUrl = getPublicUrl;
const client_s3_1 = require("@aws-sdk/client-s3");
const s3_request_presigner_1 = require("@aws-sdk/s3-request-presigner");
const env_1 = require("../config/env");
const uuid_1 = require("uuid");
exports.s3 = new client_s3_1.S3Client({
    endpoint: env_1.env.S3_ENDPOINT,
    region: env_1.env.S3_REGION,
    credentials: { accessKeyId: env_1.env.S3_ACCESS_KEY, secretAccessKey: env_1.env.S3_SECRET_KEY },
    forcePathStyle: env_1.env.S3_FORCE_PATH_STYLE,
});
async function uploadFile(buffer, mimetype, folder, filename) {
    const key = `${folder}/${filename || `${(0, uuid_1.v4)()}`}`;
    await exports.s3.send(new client_s3_1.PutObjectCommand({
        Bucket: env_1.env.S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: mimetype,
    }));
    return key;
}
async function deleteFile(key) {
    await exports.s3.send(new client_s3_1.DeleteObjectCommand({ Bucket: env_1.env.S3_BUCKET, Key: key }));
}
async function getSignedDownloadUrl(key, expiresIn = 3600) {
    return (0, s3_request_presigner_1.getSignedUrl)(exports.s3, new client_s3_1.GetObjectCommand({ Bucket: env_1.env.S3_BUCKET, Key: key }), { expiresIn });
}
function getPublicUrl(key) {
    return `${env_1.env.S3_ENDPOINT}/${env_1.env.S3_BUCKET}/${key}`;
}
//# sourceMappingURL=storage.js.map