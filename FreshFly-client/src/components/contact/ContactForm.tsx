"use client";

import { useRef, useState, type FormEvent } from "react";
import { Icon } from "../ui/Icon";
import { CONTACT_SUBJECTS } from "./data";

/**
 * Contact form (client-validated) from the Stitch design.
 * Phase-1: no backend yet — a simulated send shows the designed spinner and
 * success states. TODO(phase-2): POST /api/contact (see docs/API_DOCUMENTATION.md).
 * The Stitch "state preview" toggle buttons are superseded by real validation.
 */

const inputClass =
  "w-full h-12 px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-body-md placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors duration-state-change";

interface FormValues {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

const EMPTY_FORM: FormValues = { fullName: "", email: "", phone: "", subject: "", message: "" };

type FormErrors = Partial<Record<keyof FormValues, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.fullName.trim()) errors.fullName = "Please enter your full name.";
  if (!EMAIL_RE.test(values.email.trim())) errors.email = "Please enter a valid email address.";
  if (!values.subject) errors.subject = "Please choose a subject for your message.";
  if (values.message.trim().length < 10) errors.message = "Please write at least 10 characters so we can assist you.";
  return errors;
}

export function ContactForm() {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLSelectElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const set = (key: keyof FormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setSent(false);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setSent(false);

    if (Object.keys(nextErrors).length > 0) {
      // Focus the first invalid field in visual order.
      const firstRef = nextErrors.fullName
        ? nameRef
        : nextErrors.email
          ? emailRef
          : nextErrors.subject
            ? subjectRef
            : messageRef;
      firstRef.current?.focus();
      return;
    }

    setSending(true);
    // Phase-1 mock send: brief spinner, then the designed success banner.
    window.setTimeout(() => {
      setSending(false);
      setSent(true);
      setValues(EMPTY_FORM);
    }, 900);
  };

  return (
    <section id="contact-form" className="border-y border-outline-variant bg-surface-container py-section">
      <div className="mx-auto max-w-5xl px-gutter-md md:px-gutter-xl">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-lg md:p-gutter-xl">
          {/* Form header */}
          <div className="flex flex-col justify-between gap-gutter-md border-b border-outline-variant pb-gutter-lg md:flex-row md:items-end">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-primary">MESSAGE CENTER</span>
              <h2 className="font-headline text-headline-lg-mobile text-deep-forest-green md:text-display-md">
                Send Us a Message
              </h2>
              <p className="font-body text-body-md text-pretty text-on-surface-variant">
                Tell us how we can help. We&#39;ll be happy to hear from you.
              </p>
            </div>
          </div>

          {/* Success feedback banner */}
          {sent && (
            <div
              role="status"
              className="mt-gutter-lg flex items-start gap-gutter-sm rounded-xl border border-primary/30 bg-primary-container p-gutter-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
                <Icon name="check_circle" className="text-title-md" />
              </span>
              <div className="flex-1">
                <p className="font-headline text-title-md text-deep-forest-green">Message Sent Successfully</p>
                <p className="font-body text-body-sm text-pretty text-on-primary-container">
                  Thank you for reaching out to FreshFly. Our support team has received your inquiry and will reply
                  shortly.
                </p>
              </div>
            </div>
          )}

          {/* Error summary banner */}
          {Object.keys(errors).length > 0 && (
            <div
              role="alert"
              className="mt-gutter-lg flex items-start gap-gutter-sm rounded-xl border border-error/40 bg-surface p-gutter-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-error text-white">
                <Icon name="error" className="text-title-md" />
              </span>
              <div className="flex-1">
                <p className="font-headline text-title-md text-error">Please check the highlighted fields</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Full name, a valid email address, a subject, and a message of at least 10 characters are required.
                </p>
              </div>
            </div>
          )}

          {/* Contact form fields */}
          <form onSubmit={onSubmit} noValidate className="mt-gutter-lg grid grid-cols-1 gap-gutter-md md:grid-cols-2">
            {/* Full name */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-name" className="font-label text-label-lg text-deep-forest-green">
                Full Name <span className="text-error" aria-hidden="true">*</span>
              </label>
              <input
                ref={nameRef}
                id="contact-name"
                name="fullName"
                type="text"
                required
                placeholder="e.g. Nadia Rahman"
                value={values.fullName}
                onChange={set("fullName")}
                aria-invalid={!!errors.fullName}
                aria-describedby={errors.fullName ? "error-name" : undefined}
                className={inputClass}
              />
              {errors.fullName && (
                <p id="error-name" role="alert" className="font-body text-body-sm text-error">
                  {errors.fullName}
                </p>
              )}
            </div>

            {/* Email address */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-email" className="font-label text-label-lg text-deep-forest-green">
                Email Address <span className="text-error" aria-hidden="true">*</span>
              </label>
              <input
                ref={emailRef}
                id="contact-email"
                name="email"
                type="email"
                required
                placeholder="e.g. nadia@example.com"
                value={values.email}
                onChange={set("email")}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "error-email" : undefined}
                className={inputClass}
              />
              {errors.email && (
                <p id="error-email" role="alert" className="font-body text-body-sm text-error">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Phone number (optional) */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-phone" className="font-label text-label-lg text-deep-forest-green">
                Phone Number <span className="font-body text-body-sm text-on-surface-variant">(optional)</span>
              </label>
              <input
                id="contact-phone"
                name="phone"
                type="tel"
                placeholder="e.g. +880 1712 000 000"
                value={values.phone}
                onChange={set("phone")}
                className={inputClass}
              />
            </div>

            {/* Subject dropdown */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-subject" className="font-label text-label-lg text-deep-forest-green">
                Subject <span className="text-error" aria-hidden="true">*</span>
              </label>
              <select
                ref={subjectRef}
                id="contact-subject"
                name="subject"
                required
                value={values.subject}
                onChange={set("subject")}
                aria-invalid={!!errors.subject}
                aria-describedby={errors.subject ? "error-subject" : undefined}
                className={inputClass}
              >
                <option value="">Select a topic...</option>
                {CONTACT_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {errors.subject && (
                <p id="error-subject" role="alert" className="font-body text-body-sm text-error">
                  {errors.subject}
                </p>
              )}
            </div>

            {/* Message */}
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="contact-message" className="font-label text-label-lg text-deep-forest-green">
                  Message <span className="text-error" aria-hidden="true">*</span>
                </label>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {values.message.length} / 500
                </span>
              </div>
              <textarea
                ref={messageRef}
                id="contact-message"
                name="message"
                rows={5}
                maxLength={500}
                required
                placeholder="Share your order details, delivery question, or feedback..."
                value={values.message}
                onChange={set("message")}
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? "error-message" : undefined}
                className="w-full resize-y rounded-xl border border-outline-variant bg-surface p-4 font-body text-body-md text-on-surface transition-colors duration-state-change placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {errors.message && (
                <p id="error-message" role="alert" className="font-body text-body-sm text-error">
                  {errors.message}
                </p>
              )}
            </div>

            {/* Submit & privacy reassurance */}
            <div className="flex flex-col justify-between gap-gutter-md pt-2 sm:flex-row sm:items-center md:col-span-2">
              <div className="flex items-center gap-2 text-on-surface-variant">
                <Icon name="lock" className="shrink-0 text-title-md text-primary" />
                <p className="font-body text-body-sm">
                  Your details are kept private and used only to respond to your request.
                </p>
              </div>

              <button
                type="submit"
                disabled={sending}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-primary px-8 text-on-primary shadow-md transition-transform duration-state-change hover:-translate-y-0.5 hover:bg-deep-forest-green active:scale-95 disabled:pointer-events-none disabled:opacity-70 sm:w-auto"
              >
                {sending ? (
                  <Icon name="progress_activity" className="animate-spin text-title-md" />
                ) : null}
                <span className="font-label text-label-lg">Send Message</span>
                <Icon name="send" className="text-title-md" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
