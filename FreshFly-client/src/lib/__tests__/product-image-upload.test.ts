import { afterEach, describe, expect, it, vi } from "vitest";
import { apiEndpoints } from "../api-endpoints";
import { uploadManagerProductImage } from "../manager-api";
import type { ProductDto } from "../catalogue";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductForm, EMPTY_PRODUCT_FORM } from "../../components/manager/ProductForm";
import { ProductImage } from "../../components/product/ProductImage";

afterEach(() => vi.unstubAllGlobals());

const product = {
  id: "507f1f77bcf86cd799439011",
  name: "Rice",
  images: ["https://res.cloudinary.com/freshfly/image/upload/rice.webp"],
} as ProductDto;

describe("manager product image API upload", () => {
  it("renders a product image fallback and the secure manager upload control", () => {
    const fallback = renderToStaticMarkup(createElement(ProductImage, { src: "", alt: "Rice" }));
    expect(fallback).toContain("role=\"img\"");
    expect(fallback).toContain("Product photo unavailable");

    const form = renderToStaticMarkup(createElement(ProductForm, {
      values: { ...EMPTY_PRODUCT_FORM, name: "Rice" },
      onChange: () => undefined,
      categories: [],
      showStockQty: true,
      submitLabel: "Create Product",
      busy: false,
      submitError: null,
      onSubmit: () => undefined,
    }));
    expect(form).toContain("type=\"file\"");
    expect(form).toContain("accept=\"image/jpeg,image/png,image/webp\"");
    expect(form).toContain("up to 5 MB");
  });

  it("sends a credentialed multipart request and reports upload progress", async () => {
    let request: Record<string, unknown> = {};
    class FakeXHR {
      upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
      status = 200;
      responseText = "";
      timeout = 0;
      withCredentials = false;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open(method: string, url: string) { request.method = method; request.url = url; }
      send(body: FormData) {
        request.body = body;
        request.withCredentials = this.withCredentials;
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent);
        this.responseText = JSON.stringify({ success: true, data: product });
        this.onload?.();
      }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXHR);
    const progress: number[] = [];
    const file = new File(["photo"], "rice.webp", { type: "image/webp" });
    const result = await uploadManagerProductImage(product.id, file, (value) => progress.push(value));

    expect(request.method).toBe("POST");
    expect(String(request.url)).toContain(apiEndpoints.storeManager.productImages(product.id));
    expect(request.withCredentials).toBe(true);
    expect((request.body as FormData).get("image")).toBe(file);
    expect(progress).toEqual([50, 100]);
    expect(result.id).toBe(product.id);
  });

  it("surfaces API errors without exposing transport internals", async () => {
    class FailedXHR {
      upload = { onprogress: null as ((event: ProgressEvent) => void) | null };
      status = 503;
      responseText = JSON.stringify({
        success: false,
        error: { code: "SERVICE_UNAVAILABLE", message: "Cloudinary image uploads are not configured." },
      });
      timeout = 0;
      withCredentials = false;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onabort: (() => void) | null = null;
      open() {}
      send() { this.onload?.(); }
    }
    vi.stubGlobal("XMLHttpRequest", FailedXHR);
    await expect(uploadManagerProductImage(product.id, new File(["x"], "x.png", { type: "image/png" })))
      .rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", status: 503 });
  });
});
