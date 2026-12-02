import "server-only";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { randomBytes } from "crypto";

export function s3Configured(): boolean {
  return !!(
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
  );
}

let client: S3Client | null = null;

function getClient(): S3Client {
  if (!client) {
    client = new S3Client({
      region: process.env.S3_REGION ?? "ap-south-1",
      ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
      forcePathStyle: !!process.env.S3_ENDPOINT, // R2/MinIO compatibility
    });
  }
  return client;
}

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
};

export async function uploadToS3(
  buffer: Buffer,
  contentType: string,
  folder: string
): Promise<string> {
  if (!s3Configured()) throw new Error("S3 storage is not configured.");
  const ext = ALLOWED_TYPES[contentType];
  if (!ext) throw new Error("Unsupported file type.");

  const key = `${folder}/${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
  await getClient().send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  const base =
    process.env.S3_PUBLIC_BASE_URL ??
    `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION ?? "ap-south-1"}.amazonaws.com`;
  return `${base.replace(/\/$/, "")}/${key}`;
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
