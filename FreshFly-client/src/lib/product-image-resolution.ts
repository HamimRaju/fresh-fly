import dummyImageMap from "./dummy-product-image-map.json";
import dummyImageAvailability from "./dummy-product-image-availability.json";

const bySku = dummyImageMap.bySku as Record<string, string>;
const byProductId = dummyImageMap.byProductId as Record<string, string>;
const availableDummyImagePaths = new Set(dummyImageAvailability.paths);
export const DUMMY_PRODUCT_IMAGE_MAPPING_COUNT = Object.keys(bySku).length;
export const DUMMY_PRODUCT_IMAGE_AVAILABLE_COUNT = availableDummyImagePaths.size;

/** Empty means the shared image component should render its neutral fallback tile. */
export const PRODUCT_IMAGE_FALLBACK = "";

export interface ProductImageMetadata {
  provider?: string;
  url?: string;
}

export interface ProductImageSource {
  id?: string | null;
  sku?: string | null;
  images?: readonly (string | null | undefined)[] | null;
  imageAsset?: ProductImageMetadata | null;
}

export function isCloudinaryImageUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.port === "" &&
      !url.username &&
      !url.password &&
      url.pathname.split("/").includes("image") &&
      url.pathname.split("/").includes("upload")
    );
  } catch {
    return false;
  }
}

/** Existing API data allowed absolute web URLs; keep those visible during migration. */
function isLegacyWebImageUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.port === "" &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

/** Exact dummy-product paths are generated from the preserved 180-row manifest. */
export function getDummyProductImagePath(identity: { id?: string | null; sku?: string | null }): string | null {
  if (identity.sku && bySku[identity.sku]) return bySku[identity.sku]!;
  if (identity.id && byProductId[identity.id]) return byProductId[identity.id]!;
  return null;
}

/** Cloudinary first, verified available local image second, safe neutral fallback last. */
export function resolveProductImage(source: ProductImageSource): string {
  if (source.imageAsset?.provider === "cloudinary" && isCloudinaryImageUrl(source.imageAsset.url)) {
    return source.imageAsset.url;
  }
  const uploaded = source.images?.find(isCloudinaryImageUrl);
  if (uploaded) return uploaded;
  const localDummy = getDummyProductImagePath(source);
  if (localDummy) {
    return availableDummyImagePaths.has(localDummy) ? localDummy : PRODUCT_IMAGE_FALLBACK;
  }
  return source.images?.find(isLegacyWebImageUrl) ?? PRODUCT_IMAGE_FALLBACK;
}

export function resolveProductImages(source: ProductImageSource): string[] {
  const cloudinaryImages = [
    ...(source.imageAsset?.provider === "cloudinary" && isCloudinaryImageUrl(source.imageAsset.url)
      ? [source.imageAsset.url]
      : []),
    ...(source.images ?? []).filter(isCloudinaryImageUrl),
  ];
  const uniqueCloudinaryImages = [...new Set(cloudinaryImages)];
  if (uniqueCloudinaryImages.length) return uniqueCloudinaryImages;
  const local = getDummyProductImagePath(source);
  if (local) return availableDummyImagePaths.has(local) ? [local] : [];
  return (source.images ?? []).filter(isLegacyWebImageUrl);
}
