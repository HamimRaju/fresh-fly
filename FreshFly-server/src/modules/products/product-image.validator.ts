import sharp from "sharp";
import { ApiError } from "../../common/api-error.js";
import type { ValidatedProductImage } from "../../integrations/cloudinary/cloudinary.js";

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGE_DIMENSION = 6000;
export const MAX_PRODUCT_IMAGE_PIXELS = 20_000_000;
export const MIN_PRODUCT_IMAGE_DIMENSION = 64;

const MIME_TO_FORMAT = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type ProductImageMime = keyof typeof MIME_TO_FORMAT;

/** Checks claimed MIME, decoded file format, full image decoding, size, and dimensions. */
export async function validateProductImage(
  buffer: Buffer,
  declaredMime: string,
): Promise<ValidatedProductImage> {
  if (!Object.hasOwn(MIME_TO_FORMAT, declaredMime)) {
    throw ApiError.validation("Use a JPEG, PNG, or WebP product image.");
  }
  if (buffer.byteLength === 0) throw ApiError.validation("The uploaded image is empty.");
  if (buffer.byteLength > MAX_PRODUCT_IMAGE_BYTES) {
    throw ApiError.payloadTooLarge("Image files must be 5 MB or smaller.");
  }

  try {
    const options = { failOn: "error" as const, limitInputPixels: MAX_PRODUCT_IMAGE_PIXELS, animated: false };
    const metadata = await sharp(buffer, options).metadata();
    const format = metadata.format;
    const width = metadata.width ?? 0;
    const height = metadata.height ?? 0;
    if (
      !format ||
      !(format === "jpeg" || format === "png" || format === "webp") ||
      MIME_TO_FORMAT[declaredMime as ProductImageMime] !== format
    ) {
      throw ApiError.validation("The file content does not match an allowed JPEG, PNG, or WebP image.");
    }
    if (metadata.pages && metadata.pages > 1) {
      throw ApiError.validation("Animated images are not supported. Upload a still image.");
    }
    if (
      width < MIN_PRODUCT_IMAGE_DIMENSION ||
      height < MIN_PRODUCT_IMAGE_DIMENSION ||
      width > MAX_PRODUCT_IMAGE_DIMENSION ||
      height > MAX_PRODUCT_IMAGE_DIMENSION ||
      width * height > MAX_PRODUCT_IMAGE_PIXELS
    ) {
      throw ApiError.validation("Images must be at least 64×64 and no larger than 6000×6000 pixels (20 megapixels).");
    }

    // Force libvips to decode pixel data as well as parse headers; malformed/truncated files fail here.
    await sharp(buffer, options).rotate().resize({ width: 1, height: 1, fit: "inside" }).toBuffer();
    return {
      buffer,
      format,
      width,
      height,
      bytes: buffer.byteLength,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.validation("The uploaded file is not a valid, decodable image.");
  }
}
