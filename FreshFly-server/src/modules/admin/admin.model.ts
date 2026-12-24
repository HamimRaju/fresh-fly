import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "../../common/model-registry.js";

const adminAuditSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, required: true, index: true },
    action: { type: String, required: true, maxlength: 100 },
    targetType: { type: String, required: true, maxlength: 50 },
    targetId: { type: String, required: true, maxlength: 100 },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: true, collection: "adminauditlogs" },
);

adminAuditSchema.index({ createdAt: -1, _id: -1 });
adminAuditSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export type AdminAuditDoc = InferSchemaType<typeof adminAuditSchema>;

export function getAdminAuditModel() {
  return getModel<AdminAuditDoc>("AdminAuditLog", (conn) =>
    conn.model<AdminAuditDoc>("AdminAuditLog", adminAuditSchema),
  );
}
