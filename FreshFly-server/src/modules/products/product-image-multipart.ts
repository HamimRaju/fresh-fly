import multer from "multer";
import { ApiError } from "../../common/api-error.js";
import { MAX_PRODUCT_IMAGE_BYTES } from "./product-image.validator.js";

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PRODUCT_IMAGE_BYTES,
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(ApiError.validation("Use a JPEG, PNG, or WebP product image."));
      return;
    }
    callback(null, true);
  },
});

export const parseProductImageMultipart = parser.single("image");
