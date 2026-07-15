import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";
import { ExternalServiceError } from "../utils/errors.js";

let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: "auto",
      endpoint: `https://${config.r2AccountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.r2AccessKeyId,
        secretAccessKey: config.r2SecretAccessKey,
      },
    });
  }
  return s3Client;
}

async function uploadToPinata(
  buffer: Buffer,
  filename: string
): Promise<{ cid: string; url: string }> {
  if (!config.pinataJwt) {
    throw new ExternalServiceError("Pinata", "PINATA_JWT not configured");
  }

  const formData = new FormData();
  formData.append("file", new Blob([new Uint8Array(buffer)]), filename);
  formData.append("pinataMetadata", JSON.stringify({ name: filename }));
  formData.append("pinataOptions", JSON.stringify({ cidVersion: 1 }));

  const response = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.pinataJwt}`,
    },
    body: formData,
  });

  const parsed = (await response.json()) as Record<string, unknown>;

  if (!response.ok) {
    throw new ExternalServiceError(
      "Pinata",
      (parsed.message as string) || `HTTP ${response.status}`
    );
  }

  const cid = parsed.IpfsHash as string;
  return {
    cid,
    url: `${config.pinataGatewayUrl}/${cid}`,
  };
}

async function uploadToR2(
  buffer: Buffer,
  filename: string,
  contentType: string
): Promise<{ key: string; url: string }> {
  const key = `assets/${Date.now()}-${filename}`;
  const client = getS3Client();

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: config.r2BucketName,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );

    return {
      key,
      url: `${config.r2PublicUrl}/${key}`,
    };
  } catch (err) {
    throw new ExternalServiceError("R2", (err as Error).message);
  }
}

export const storage = {
  async upload(
    buffer: Buffer,
    filename: string,
    contentType: string
  ): Promise<{ cid?: string; url: string; storageType: "ipfs" | "r2" }> {
    const isLarge = buffer.length >= config.largeFileThresholdBytes;

    if (isLarge) {
      logger.info("Uploading to R2 (large file)", {
        filename,
        size: buffer.length,
      });
      const result = await uploadToR2(buffer, filename, contentType);
      return { url: result.url, storageType: "r2" };
    }

    logger.info("Uploading to IPFS (Pinata)", {
      filename,
      size: buffer.length,
    });
    const result = await uploadToPinata(buffer, filename);
    return { cid: result.cid, url: result.url, storageType: "ipfs" };
  },

  async getDownloadUrl(url: string): Promise<string> {
    return url;
  },

  async generatePresignedUrl(key: string): Promise<string> {
    const client = getS3Client();
    const command = new GetObjectCommand({
      Bucket: config.r2BucketName,
      Key: key,
    });
    return getSignedUrl(client, command, { expiresIn: 3600 });
  },
};
