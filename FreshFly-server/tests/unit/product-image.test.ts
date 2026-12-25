import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import "../setup.js";

const { ApiError } = await import("../../src/common/api-error.js");
const { cloudinaryConfiguration, isManagedProductImage, uploadWithCloudinaryAdapter } = await import(
  "../../src/integrations/cloudinary/cloudinary.js"
);
const {
  loadManagerProductImageTarget,
  persistProductImageReplacement,
  replacePrimaryImage,
} = await import("../../src/modules/products/product-image-upload.js");
const {
  MAX_PRODUCT_IMAGE_BYTES,
  validateProductImage,
} = await import("../../src/modules/products/product-image.validator.js");
const { requireStoreManager } = await import("../../src/middlewares/authorize.js");

const productId = "507f1f77bcf86cd799439011";
const storeId = "507f1f77bcf86cd799439012";
const oldAsset = {
  provider: "cloudinary" as const,
  url: "https://res.cloudinary.com/freshfly/image/upload/v1/freshfly/products/507f1f77bcf86cd799439012/507f1f77bcf86cd799439011/11111111-1111-4111-8111-111111111111.webp",
  publicId: `freshfly/products/${storeId}/${productId}/11111111-1111-4111-8111-111111111111`,
  format: "webp" as const,
  width: 256,
  height: 256,
  bytes: 1200,
  createdAt: new Date("2026-12-20T00:00:00.000Z"),
};
const newAsset = {
  ...oldAsset,
  url: "https://res.cloudinary.com/freshfly/image/upload/v1/freshfly/products/507f1f77bcf86cd799439012/507f1f77bcf86cd799439011/22222222-2222-4222-8222-222222222222.webp",
  publicId: `freshfly/products/${storeId}/${productId}/22222222-2222-4222-8222-222222222222`,
  createdAt: new Date("2026-12-25T00:00:00.000Z"),
};
const existing = {
  id: productId,
  storeId,
  images: [oldAsset.url, "https://res.cloudinary.com/freshfly/image/upload/second.webp"],
  imageAsset: oldAsset,
  updatedAt: new Date("2026-12-20T00:00:00.000Z"),
};

async function raster(width = 256, height = 256, format: "png" | "jpeg" | "webp" = "png") {
  const image = sharp({
    create: { width, height, channels: 3, background: { r: 90, g: 130, b: 40 } },
  });
  return format === "png" ? image.png().toBuffer() : format === "jpeg" ? image.jpeg().toBuffer() : image.webp().toBuffer();
}

describe("Cloudinary configuration and managed asset identifiers", () => {
  it("is disabled when all server variables are absent and never returns credentials in errors", () => {
    assert.equal(
      cloudinaryConfiguration({
        CLOUDINARY_CLOUD_NAME: undefined,
        CLOUDINARY_API_KEY: undefined,
        CLOUDINARY_API_SECRET: undefined,
      }),
      null,
    );
    assert.throws(
      () =>
        cloudinaryConfiguration({
          CLOUDINARY_CLOUD_NAME: "fixture-cloud",
          CLOUDINARY_API_KEY: undefined,
          CLOUDINARY_API_SECRET: "fixture-secret",
        }),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 503 &&
        !error.message.includes("fixture-secret"),
    );
    assert.deepEqual(
      cloudinaryConfiguration({
        CLOUDINARY_CLOUD_NAME: "fixture-cloud",
        CLOUDINARY_API_KEY: "fixture-key",
        CLOUDINARY_API_SECRET: "fixture-secret",
      }),
      { cloudName: "fixture-cloud", apiKey: "fixture-key", apiSecret: "fixture-secret" },
    );
  });

  it("only identifies UUID assets inside the controlled FreshFly product folder as deletable", () => {
    assert.equal(isManagedProductImage(oldAsset), true);
    assert.equal(isManagedProductImage({ ...oldAsset, publicId: "other-account/asset" }), false);
  });

  it("mocks a successful provider upload and validates its secure delivery metadata", async () => {
    let receivedOptions: Record<string, unknown> | undefined;
    let receivedBuffer: Buffer | undefined;
    const file = {
      buffer: Buffer.from("validated-image"),
      format: "webp" as const,
      width: 256,
      height: 128,
      bytes: 15,
    };
    const configuration = { cloudName: "freshfly", apiKey: "fixture-key", apiSecret: "fixture-secret" };
    const folder = `freshfly/products/${storeId}/${productId}`;
    const publicId = "33333333-3333-4333-8333-333333333333";
    const upload = uploadWithCloudinaryAdapter(
      {
        upload_stream(options, callback) {
          receivedOptions = options;
          return {
            end(buffer) {
              receivedBuffer = buffer;
              callback(null, {
                secure_url: `https://res.cloudinary.com/freshfly/image/upload/v7/${folder}/${publicId}.webp`,
                public_id: `${folder}/${publicId}`,
                width: 256,
                height: 128,
              });
            },
          };
        },
      },
      configuration,
      file,
      folder,
      publicId,
    );
    const result = await upload;
    assert.equal(receivedBuffer, file.buffer);
    assert.equal(receivedOptions?.overwrite, false);
    assert.equal(receivedOptions?.resource_type, "image");
    assert.equal(result.publicId, `${folder}/${publicId}`);
    assert.equal(result.format, "webp");
    assert.equal(result.width, 256);
  });

  it("handles mocked provider authentication failures and rejects unsafe response URLs", async () => {
    const file = { buffer: Buffer.from("x"), format: "png" as const, width: 1, height: 1, bytes: 1 };
    const configuration = { cloudName: "freshfly", apiKey: "fixture-key", apiSecret: "fixture-secret" };
    const authFailure = {
      upload_stream: (_options: Record<string, unknown>, callback: (error: unknown) => void) => ({
        end: () => callback(new Error("mock 401 — detail must not escape")),
      }),
    };
    await assert.rejects(
      () => uploadWithCloudinaryAdapter(authFailure, configuration, file, "freshfly/products/x", "id"),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 503 &&
        !error.message.includes("mock 401"),
    );
    const unsafeResponse = {
      upload_stream: (_options: Record<string, unknown>, callback: (error: unknown, result?: unknown) => void) => ({
        end: () => callback(null, {
          secure_url: "https://attacker.example/image.webp",
          public_id: "freshfly/products/x/id",
          width: 1,
          height: 1,
        } as never),
      }),
    };
    await assert.rejects(
      () => uploadWithCloudinaryAdapter(unsafeResponse, configuration, file, "freshfly/products/x", "id"),
      (error: unknown) => error instanceof ApiError && error.status === 503,
    );
  });
});

describe("product upload authorization and store scoping", () => {
  it("allows only an authenticated store-manager role through the route role gate", () => {
    let error: unknown;
    requireStoreManager(
      { authUser: { role: "admin" } } as never,
      {} as never,
      (nextError?: unknown) => { error = nextError; },
    );
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 403);

    error = undefined;
    requireStoreManager(
      { authUser: { role: "store_manager", storeId } } as never,
      {} as never,
      (nextError?: unknown) => { error = nextError; },
    );
    assert.equal(error, undefined);
  });

  it("scopes the product lookup to the server-assigned store and hides foreign products", async () => {
    let query: [string, string] | undefined;
    await assert.rejects(
      () =>
        loadManagerProductImageTarget("another-store", productId, async (id, assignedStore) => {
          query = [id, assignedStore];
          return null;
        }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    );
    assert.deepEqual(query, [productId, "another-store"]);
    await assert.rejects(
      () => loadManagerProductImageTarget(null, productId, async () => null),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    );
  });
});

describe("uploaded image validation", () => {
  it("accepts decoded JPEG, PNG, and WebP files when declared MIME matches", async () => {
    for (const [format, mime] of [
      ["jpeg", "image/jpeg"],
      ["png", "image/png"],
      ["webp", "image/webp"],
    ] as const) {
      const file = await raster(256, 256, format);
      const validated = await validateProductImage(file, mime);
      assert.equal(validated.format, format);
      assert.equal(validated.width, 256);
      assert.equal(validated.height, 256);
    }
  });

  it("rejects MIME spoofing, unsupported formats, malformed content, and undersized images", async () => {
    const png = await raster();
    await assert.rejects(() => validateProductImage(png, "image/jpeg"), ApiError);
    await assert.rejects(() => validateProductImage(Buffer.from("<svg></svg>"), "image/svg+xml"), ApiError);
    await assert.rejects(() => validateProductImage(Buffer.from("not an image"), "image/png"), ApiError);
    await assert.rejects(async () => validateProductImage(await raster(32, 32), "image/png"), ApiError);
  });

  it("enforces upload byte and dimension limits", async () => {
    await assert.rejects(
      () => validateProductImage(Buffer.alloc(MAX_PRODUCT_IMAGE_BYTES + 1), "image/png"),
      (error: unknown) => error instanceof ApiError && error.status === 413,
    );
    await assert.rejects(async () => validateProductImage(await raster(6001, 64), "image/png"), ApiError);
  });
});

describe("replacement persistence and safe cleanup", () => {
  it("persists new URL and metadata before deleting an unreferenced previous asset", async () => {
    const deleted: string[] = [];
    let persistedImages: string[] = [];
    let persistedAsset: typeof newAsset | undefined;
    const saved = await persistProductImageReplacement(existing, newAsset, {
      persist: async (images, asset) => {
        persistedImages = images;
        persistedAsset = asset;
        return { images, imageAsset: asset };
      },
      isReferenced: async () => false,
      deleteAsset: async (asset) => { deleted.push(asset.publicId); },
    });
    assert.deepEqual(persistedImages, [newAsset.url, existing.images[1]]);
    assert.deepEqual(persistedAsset, newAsset);
    assert.equal(saved.imageAsset?.url, newAsset.url);
    assert.deepEqual(deleted, [oldAsset.publicId]);
  });

  it("retains a previous image when another record references it", async () => {
    const deleted: string[] = [];
    await persistProductImageReplacement(existing, newAsset, {
      persist: async (images, asset) => ({ images, imageAsset: asset }),
      isReferenced: async () => true,
      deleteAsset: async (asset) => { deleted.push(asset.publicId); },
    });
    assert.deepEqual(deleted, []);
  });

  it("removes a newly uploaded orphan if persistence fails and does not mask the DB error", async () => {
    const deleted: string[] = [];
    await assert.rejects(
      () =>
        persistProductImageReplacement(existing, newAsset, {
          persist: async () => { throw new Error("mock persistence failure"); },
          isReferenced: async () => false,
          deleteAsset: async (asset) => { deleted.push(asset.publicId); },
        }),
      /mock persistence failure/,
    );
    assert.deepEqual(deleted, [newAsset.publicId]);
  });

  it("preserves secondary product photos when replacing the primary", () => {
    assert.deepEqual(
      replacePrimaryImage([oldAsset.url, newAsset.url, "https://example.test/third.jpg"], newAsset.url),
      [newAsset.url, "https://example.test/third.jpg"],
    );
  });
});
