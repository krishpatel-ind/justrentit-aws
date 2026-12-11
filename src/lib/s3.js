import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs";
import crypto from "crypto";

const region = process.env.AWS_S3_REGION || process.env.AWS_REGION;

// Credentials are optional: if the custom env keys are absent, the SDK
// uses its default chain (IAM role on AWS, AWS_* env vars locally).
// This is how long-lived keys leave the app in production.
const s3Client = new S3Client({
    region,
    ...(process.env.S3_ACCESS_KEY && process.env.S3_SECRET_ACCESS_KEY
        ? {
              credentials: {
                  accessKeyId: process.env.S3_ACCESS_KEY,
                  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
              },
          }
        : {}),
});

const EXTENSION_BY_MIME = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
};

function getBucket(visibility) {
    if (visibility === "private") {
        const bucket = process.env.S3_PRIVATE_BUCKET_NAME;
        if (!bucket) {
            // Fail closed: private documents must never land in the public bucket.
            throw new Error("S3_PRIVATE_BUCKET_NAME is not configured");
        }
        return bucket;
    }
    const bucket = process.env.S3_PUBLIC_BUCKET_NAME || process.env.S3_BUCKET_NAME;
    if (!bucket) throw new Error("S3_PUBLIC_BUCKET_NAME is not configured");
    return bucket;
}

function safeFolder(folderPath) {
    return String(folderPath || "uploads")
        .replace(/[^a-zA-Z0-9\-_/]/g, "_")
        .replace(/\/{2,}/g, "/")
        .replace(/^\/+|\/+$/g, "");
}

export async function uploadFileToS3(file, folderPath, options = {}) {
    const visibility = options.visibility === "private" ? "private" : "public";
    const bucket = getBucket(visibility);
    const extension = EXTENSION_BY_MIME[file.mimetype];
    if (!extension) throw new Error("Unsupported file type");

    // Unguessable unique key. Original filename is discarded on purpose:
    // no collisions, no overwrites, no predictable URLs.
    const key = `${safeFolder(folderPath)}/${crypto.randomUUID()}.${extension}`;

    await s3Client.send(
        new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: fs.createReadStream(file.filepath),
            ContentLength: file.size,
            ContentType: file.mimetype,
            ServerSideEncryption: "AES256",
            CacheControl: visibility === "private" ? "no-store" : "public, max-age=31536000, immutable",
        })
    );

    const cloudfrontDomain = process.env.CLOUDFRONT_DOMAIN;
    const url =
        visibility === "private"
            ? null // Private objects get no permanent URL. Presigned access only.
            : cloudfrontDomain
              ? `https://${cloudfrontDomain}/${key}`
              : `https://${bucket}.s3.${region}.amazonaws.com/${key}`;

    return { key, bucket, visibility, url };
}

// Backward-compatible wrapper for the current upload route.
// Step S3 will switch the route to uploadFileToS3 directly.
export const uploadToS3 = async (file, folderPath, fileName, options = {}) => {
    const result = await uploadFileToS3(file, folderPath, options);
    return result.url ?? result.key;
};

export async function deleteFromS3(key, visibility = "public") {
    await s3Client.send(
        new DeleteObjectCommand({ Bucket: getBucket(visibility), Key: key })
    );
}
// Short-lived presigned GET for private documents (govt ID, dispute evidence).
// Private objects never get a permanent/public URL and never go via CloudFront.
export async function getPrivateObjectUrl(key, expiresInSeconds = 300) {
    if (!key || !(key.startsWith("landlord-identity/") || key.startsWith("disputes/"))) {
        throw new Error("Invalid private object key");
    }
    return getSignedUrl(
        s3Client,
        new GetObjectCommand({ Bucket: getBucket("private"), Key: key }),
        { expiresIn: expiresInSeconds }
    );
}
