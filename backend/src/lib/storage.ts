import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Response } from "express";
import { config } from "../config";
import { signFileToken } from "./tokens";

// Files live in a private Cloudflare R2 bucket (S3 API) in production, and in the upload folder when R2 is not set up.
// A key looks the same in both places: "cvs/3f2a….pdf".
const s3 = config.r2
  ? new S3Client({
      region: "auto",
      endpoint: config.r2.endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId: config.r2.accessKeyId, secretAccessKey: config.r2.secretAccessKey },
      requestChecksumCalculation: "WHEN_REQUIRED",
    })
  : null;
const Bucket = config.r2?.bucket;

const localPath = (key: string) => path.join(config.uploadDir, key);

// Moves a finished upload from the temporary folder to its final place.
export async function saveFile(tempPath: string, key: string, mime: string) {
  if (!s3) {
    fs.mkdirSync(path.dirname(localPath(key)), { recursive: true });
    fs.renameSync(tempPath, localPath(key));
    return;
  }
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket,
        Key: key,
        Body: fs.createReadStream(tempPath),
        ContentLength: fs.statSync(tempPath).size,
        ContentType: mime,
      }),
    );
  } finally {
    fs.rmSync(tempPath, { force: true });
  }
}

// Streams a file through the API. The route must check who is asking first.
export async function sendFile(res: Response, key: string) {
  if (!s3) {
    res.sendFile(localPath(key));
    return;
  }
  const object = await s3.send(new GetObjectCommand({ Bucket, Key: key }));
  res.type(path.extname(key));
  if (object.ContentLength !== undefined) res.setHeader("Content-Length", object.ContentLength);
  await pipeline(object.Body as Readable, res);
}

// A link that works for 10 minutes without logging in, for <video>, which cannot send the Authorization header.
export async function temporaryUrl(key: string) {
  if (!s3) return `${config.frontendOrigin}/api/files/${signFileToken(key)}`;
  return getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: config.fileLinkSeconds });
}

// Runs after the database no longer points to the file, so a failure only leaves an unused file behind: log it.
export async function removeFile(key: string | null | undefined) {
  if (!key) return;
  try {
    if (s3) await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
    else fs.rmSync(localPath(key), { force: true });
  } catch (err) {
    console.error("Could not remove file", key, err);
  }
}
