"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Paperclip, TriangleAlert } from "lucide-react";
import { cx } from "../../lib/cx";
import { Button } from "../ui/Button";
import { Input, Textarea } from "../ui/Input";
import { Select } from "../ui/Select";
import { SUPPORT_CATEGORY_OPTIONS, type SupportCategory, type SupportTicket } from "../../lib/support-data";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".pdf"];

/**
 * Submit-a-request form (Phase-1 simulated submit).
 * TODO(phase-2): POST /api/support/requests with the attachment upload;
 * the server must validate again and never trust the client email field.
 */
export function SupportForm({
  category,
  onCategoryChange,
  defaultEmail,
  onSubmitted,
}: {
  category: SupportCategory;
  onCategoryChange: (c: SupportCategory) => void;
  defaultEmail?: string;
  onSubmitted: (ticket: SupportTicket) => void;
}) {
  const [subject, setSubject] = useState("");
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [message, setMessage] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [successRef, setSuccessRef] = useState("");

  function validate() {
    const next: Record<string, string> = {};
    if (subject.trim().length < 3) next.subject = "Please enter a subject.";
    if (!EMAIL_RE.test(email.trim())) next.email = "Please enter a valid email address.";
    if (message.trim().length < 10) next.message = "Please enter a message describing your request.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setStatus("submitting");
    // Simulated network round-trip (Phase-1 demo data).
    window.setTimeout(() => {
      const ref = `#SUP-${1085 + Math.floor(Math.random() * 400)}`;
      setSuccessRef(ref);
      setStatus("success");
      onSubmitted({
        id: ref,
        subject: subject.trim(),
        category,
        date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
        status: "Open",
        note: "Our support team will follow up by email shortly.",
      });
      setSubject("");
      setOrderId("");
      setMessage("");
      setAttachmentName("");
    }, 450);
  }

  function handleAttachment(file: File | undefined) {
    if (!file) return;
    const okExt = ALLOWED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext));
    if (!okExt || file.size > MAX_ATTACHMENT_BYTES) {
      setErrors((prev) => ({ ...prev, attachment: "Attachment must be a PNG, JPG, or PDF up to 5MB." }));
      setAttachmentName("");
      return;
    }
    setErrors((prev) => ({ ...prev, attachment: "" }));
    setAttachmentName(file.name);
  }

  return (
    <section id="support-form" aria-label="Submit a support request" className="scroll-mt-28 rounded-lg border border-line bg-white shadow-sm">
      <div className="border-b border-line px-5 py-4">
        <h2 className="font-headline text-headline-sm text-forest">Submit a Support Request</h2>
        <p className="text-sm text-muted">Tell us what happened and our team will follow up by email.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 px-5 py-5">
        {status === "success" && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-brand/30 bg-softlime px-4 py-3 text-sm text-forest">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
            <span>
              <strong>Support request submitted.</strong> Reference {successRef} — your request has been logged and will be reviewed shortly.
            </span>
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-error">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Unable to submit request — please check your connection and try submitting again.
          </p>
        )}

        <Input label="Subject" required id="sup-subject" value={subject}
          onChange={(e) => setSubject(e.target.value)} error={errors.subject}
          placeholder="Briefly describe your issue" />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Support Category" id="sup-category" value={category}
            onChange={(e) => onCategoryChange(e.target.value as SupportCategory)}>
            {SUPPORT_CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Input label="Related Order ID (optional)" id="sup-order-id" value={orderId}
            onChange={(e) => setOrderId(e.target.value)} placeholder="e.g. #FF-2026-1041" className="tabular-nums" />
        </div>

        <Input label="Email Address" required id="sup-email" type="email" value={email}
          onChange={(e) => setEmail(e.target.value)} error={errors.email} />

        <Textarea label="Message" required id="sup-message" rows={4} value={message}
          onChange={(e) => setMessage(e.target.value)} error={errors.message}
          placeholder="Include any helpful details…" />

        <div>
          <p id="attachment-label" className="text-sm font-medium text-neutral-900">
            Attachment <span className="font-normal text-neutral-500">(optional)</span>
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">PNG, JPG, or PDF up to 5MB</p>
          <label htmlFor="sup-attachment"
            className={cx(
              "mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm transition-colors hover:border-brand focus-within:outline-2 focus-within:outline-brand",
              errors.attachment ? "border-red-400 bg-red-50 text-error" : "border-neutral-300 bg-cream/60 text-ink",
            )}>
            <Paperclip className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="truncate">{attachmentName || "Choose File"}</span>
            <input id="sup-attachment" type="file" accept=".png,.jpg,.jpeg,.pdf" className="sr-only"
              aria-labelledby="attachment-label"
              onChange={(e) => handleAttachment(e.target.files?.[0])} />
          </label>
          {errors.attachment && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors.attachment}</p>}
        </div>

        <Button type="submit" loading={status === "submitting"} className="self-start px-5">
          {status === "submitting" ? (
            <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Submitting…</>
          ) : (
            "Submit Request"
          )}
        </Button>
        <p className="text-xs text-muted">Demo form — submissions stay on this page until the support API lands in Phase 2.</p>
      </form>
    </section>
  );
}
