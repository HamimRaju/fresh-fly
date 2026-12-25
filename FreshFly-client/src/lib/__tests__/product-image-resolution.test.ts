import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  getDummyProductImagePath,
  DUMMY_PRODUCT_IMAGE_MAPPING_COUNT,
  DUMMY_PRODUCT_IMAGE_AVAILABLE_COUNT,
  PRODUCT_IMAGE_FALLBACK,
  resolveProductImage,
  resolveProductImages,
} from "../product-image-resolution";

const cloudinaryUrl =
  "https://res.cloudinary.com/freshfly/image/upload/v123/freshfly/products/rice.webp";

describe("dummy image manifest mapping", () => {
  it("maps every existing dummy SKU and product id to a unique category path", () => {
    expect(DUMMY_PRODUCT_IMAGE_MAPPING_COUNT).toBe(180);
    const first = getDummyProductImagePath({
      sku: "FFDEMO-V1-0001",
      id: "6b2d771300e85037dddfda13",
    });
    const last = getDummyProductImagePath({
      sku: "FFDEMO-V1-0180",
      id: "6b2d771a00e85037dddfdaac",
    });
    expect(first).toBe("/images/products/staples-and-grains/FFDEMO-V1-0001.webp");
    expect(last).toMatch(/^\/images\/products\/.+\/FFDEMO-V1-0180\.webp$/);
    expect(getDummyProductImagePath({ sku: "unknown" })).toBeNull();
  });

  it("uses a valid Cloudinary asset before a dummy mapping and otherwise falls back locally", () => {
    expect(DUMMY_PRODUCT_IMAGE_AVAILABLE_COUNT).toBe(1);
    expect(resolveProductImage({
      id: "6b2d771300e85037dddfda13",
      sku: "FFDEMO-V1-0001",
      images: ["/images/products/ignored.webp"],
      imageAsset: { provider: "cloudinary", url: cloudinaryUrl },
    })).toBe(cloudinaryUrl);

    expect(resolveProductImage({ sku: "FFDEMO-V1-0001", images: ["https://placehold.co/600x600"] }))
      .toBe(PRODUCT_IMAGE_FALLBACK);
    expect(resolveProductImages({ sku: "FFDEMO-V1-0001", images: ["https://placehold.co/600x600"] }))
      .toEqual([]);
    expect(resolveProductImage({ sku: "FFDEMO-V1-0015" }))
      .toBe("/images/products/fresh-produce/FFDEMO-V1-0015.webp");
    expect(existsSync(resolve(
      process.cwd(),
      "public",
      "images/products/fresh-produce/FFDEMO-V1-0015.webp",
    ))).toBe(true);
  });

  it("preserves previously supported web URLs for unmapped products and uses an empty final fallback", () => {
    expect(resolveProductImage({ sku: "REAL-SKU", images: ["https://example.test/grocery.jpg"] }))
      .toBe("https://example.test/grocery.jpg");
    expect(resolveProductImage({ sku: "REAL-SKU", images: ["http://legacy.example/grocery.jpg"] }))
      .toBe("http://legacy.example/grocery.jpg");
    expect(resolveProductImage({ images: ["javascript:alert(1)"] })).toBe(PRODUCT_IMAGE_FALLBACK);
    expect(resolveProductImage({ images: ["https://res.cloudinary.com.attacker.test/image/upload/x.webp"] }))
      .toBe("https://res.cloudinary.com.attacker.test/image/upload/x.webp");
  });
});
