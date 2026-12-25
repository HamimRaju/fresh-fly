import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "../../common/api-error.js";
import { env } from "../../config/env.js";

export interface CloudinaryProductImage {
  provider: "cloudinary";
  url: string;
  publicId: string;
  format: "jpeg" | "png" | "webp";
  width: number;
  height: number;
  bytes: number;
  createdAt: Date;
}

export interface ValidatedProductImage {
  buffer: Buffer;
  format: "jpeg" | "png" | "webp";
  width: number;
  height: number;
  bytes: number;
}

export interface CloudinaryConfiguration {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface CloudinaryUploadResponse {
  secure_url: string;
  public_id: string;
  width: number;
  height: number;
}

export interface CloudinaryUploadAdapter {
  upload_stream(
    options: Record<string, unknown>,
    callback: (error: unknown, result?: CloudinaryUploadResponse) => void,
  ): { end: (buffer: Buffer) => void };
}

/** Pure configuration projection; secret values are never included in errors or responses. */
export function cloudinaryConfiguration(
  source: Pick<typeof env, "CLOUDINARY_CLOUD_NAME" | "CLOUDINARY_API_KEY" | "CLOUDINARY_API_SECRET">,
): CloudinaryConfiguration | null {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = source;
  if (!CLOUDINARY_CLOUD_NAME && !CLOUDINARY_API_KEY && !CLOUDINARY_API_SECRET) return null;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw ApiError.unavailable(
      "Product image uploads are not configured. Set all three server-side CLOUDINARY_* variables.",
    );
  }
  return {
    cloudName: CLOUDINARY_CLOUD_NAME,
    apiKey: CLOUDINARY_API_KEY,
    apiSecret: CLOUDINARY_API_SECRET,
  };
}

function configureCloudinary(): CloudinaryConfiguration {
  const configuration = cloudinaryConfiguration(env);
  if (!configuration) {
    throw ApiError.unavailable(
      "Product image uploads are not configured. Set all three server-side CLOUDINARY_* variables.",
    );
  }
  cloudinary.config({
    cloud_name: configuration.cloudName,
    api_key: configuration.apiKey,
    api_secret: configuration.apiSecret,
    secure: true,
  });
  return configuration;
}

function isSafeCloudinaryDeliveryUrl(urlText: string, cloudName: string): boolean {
  try {
    const url = new URL(urlText);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.port === "" &&
      url.username === "" &&
      url.password === "" &&
      url.search === "" &&
      url.pathname.startsWith(`/${encodeURIComponent(cloudName)}/image/upload/`)
    );
  } catch {
    return false;
  }
}

export function uploadProductImageToCloudinary(
  file: ValidatedProductImage,
  folder: string,
  publicId: string,
): Promise<CloudinaryProductImage> {
  const configuration = configureCloudinary();
  return uploadWithCloudinaryAdapter(
    cloudinary.uploader as unknown as CloudinaryUploadAdapter,
    configuration,
    file,
    folder,
    publicId,
  );
}

/** Provider boundary kept injectable so tests can mock uploads without network access. */
export function uploadWithCloudinaryAdapter(
  uploader: CloudinaryUploadAdapter,
  configuration: CloudinaryConfiguration,
  file: ValidatedProductImage,
  folder: string,
  publicId: string,
): Promise<CloudinaryProductImage> {
  return new Promise((resolve, reject) => {
    const stream = uploader.upload_stream(
      {
        resource_type: "image",
        type: "upload",
        folder,
        public_id: publicId,
        overwrite: false,
        unique_filename: false,
        use_filename: false,
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => {
        if (error || !result) {
          reject(ApiError.unavailable("Cloudinary image upload failed. Verify the server credentials and upload permissions."));
          return;
        }
        if (
          !result ||
          !isSafeCloudinaryDeliveryUrl(result.secure_url, configuration.cloudName) ||
          !result.public_id ||
          !Number.isInteger(result.width) ||
          !Number.isInteger(result.height) ||
          result.public_id !== `${folder}/${publicId}`
        ) {
          reject(ApiError.unavailable("Cloudinary returned invalid image metadata."));
          return;
        }

        resolve({
          provider: "cloudinary",
          url: result.secure_url,
          publicId: result.public_id,
          format: file.format,
          width: result.width,
          height: result.height,
          bytes: file.bytes,
          createdAt: new Date(),
        });
      },
    );
    stream.end(file.buffer);
  });
}

/** Only server-generated assets in the FreshFly product folder may be deleted. */
export function isManagedProductImage(asset: Pick<CloudinaryProductImage, "provider" | "publicId">): boolean {
  return asset.provider === "cloudinary" && /^freshfly\/products\/[a-f\d]{24}\/[a-f\d]{24}\/[a-f\d-]{36}$/i.test(asset.publicId);
}

export async function deleteProductImageFromCloudinary(
  asset: Pick<CloudinaryProductImage, "provider" | "publicId">,
): Promise<void> {
  if (!isManagedProductImage(asset)) return;
  configureCloudinary();
  const result = await cloudinary.uploader.destroy(asset.publicId, {
    resource_type: "image",
    type: "upload",
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found") {
    throw ApiError.unavailable("Cloudinary could not remove the replaced product image.");
  }
}
