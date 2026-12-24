"use client";

/**
 * Admin Settings (Step 03E) — only server-backed settings:
 *   GET/PATCH /api/v1/users/me            (own admin profile: name/phone/image)
 *   POST      /api/v1/users/me/password   (own password)
 *   GET/PATCH /api/v1/admin/delivery-config (fees poisha + coverage areas)
 *   GET       /api/v1/admin/audit-logs    (recent admin activity)
 * There is no general platform-settings or session-management endpoint, so
 * the previous mock notification/session/preference panels were removed.
 */
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  fetchAuditLogs, fetchDeliveryConfig, updateDeliveryConfig, type AuditLogDto, type DeliverySettingsDto,
} from "../lib/admin-api";
import {
  buildProfilePatch, changePassword, fetchProfile, isValidServerBdPhone,
  normalizeBdPhone, updateProfile, type ProfileDto,
} from "../lib/profile-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka, takaToPoisha } from "../lib/catalogue";
import { signOut } from "../lib/auth-client";
import {
  AdminPageHeader, FeedbackBanner, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { cx } from "../lib/cx";

function fmtDateTime(value: string | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function AdminSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [delivery, setDelivery] = useState<DeliverySettingsDto | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [standardFeeTaka, setStandardFeeTaka] = useState("");
  const [expressFeeTaka, setExpressFeeTaka] = useState("");
  const [coverageText, setCoverageText] = useState("");
  const [deliveryBusy, setDeliveryBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [dto, cfg, logs] = await Promise.all([
          fetchProfile(controller.signal),
          fetchDeliveryConfig(controller.signal),
          fetchAuditLogs({ page: 1, limit: 20 }, controller.signal),
        ]);
        if (cancelled) return;
        setProfile(dto);
        setName(dto.name ?? "");
        setPhone(dto.phone ? normalizeBdPhone(dto.phone) : "");
        setImageUrl(dto.image ?? "");
        setDelivery(cfg);
        setStandardFeeTaka(cfg.standardFeePoisha == null ? "" : String(poishaToTaka(cfg.standardFeePoisha)));
        setExpressFeeTaka(cfg.expressFeePoisha == null ? "" : String(poishaToTaka(cfg.expressFeePoisha)));
        setCoverageText(cfg.coverageAreas.join("\n"));
        setAuditLogs(logs.items);
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load settings.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  async function onSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (phone.trim() && !isValidServerBdPhone(phone)) {
      setFeedback({ kind: "error", text: "Enter a valid Bangladesh phone number (01XXXXXXXXX or +8801XXXXXXXXX), or leave it blank to clear." });
      return;
    }
    const patch = buildProfilePatch(profile, { name, phone, photoUrl: imageUrl });
    if (!patch) {
      setFeedback({ kind: "success", text: "No changes to save." });
      return;
    }
    setProfileBusy(true);
    try {
      const updated = await updateProfile(patch);
      setProfile(updated);
      setName(updated.name ?? "");
      setPhone(updated.phone ? normalizeBdPhone(updated.phone) : "");
      setImageUrl(updated.image ?? "");
      setFeedback({ kind: "success", text: "Profile saved." });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t save your profile." });
    } finally {
      setProfileBusy(false);
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setFeedback({ kind: "error", text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword === currentPassword) {
      setFeedback({ kind: "error", text: "New password must differ from your current password." });
      return;
    }
    setPasswordBusy(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setFeedback({ kind: "success", text: "Password updated. Other sessions were signed out." });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update your password." });
    } finally {
      setPasswordBusy(false);
    }
  }

  async function onSaveDelivery(e: FormEvent) {
    e.preventDefault();
    setDeliveryBusy(true);
    try {
      const body: Partial<DeliverySettingsDto> = {
        standardFeePoisha: standardFeeTaka.trim() ? takaToPoisha(Number(standardFeeTaka)) : null,
        expressFeePoisha: expressFeeTaka.trim() ? takaToPoisha(Number(expressFeeTaka)) : null,
        coverageAreas: coverageText.split("\n").map((s) => s.trim()).filter(Boolean),
      };
      const updated = await updateDeliveryConfig(body);
      setDelivery(updated);
      setFeedback({ kind: "success", text: "Delivery settings saved." });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t save delivery settings." });
    } finally {
      setDeliveryBusy(false);
    }
  }

  async function onSignOut() {
    try { await signOut(); } catch { /* already signed out */ }
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader crumb="Settings" title="Settings" description="Your admin profile, delivery configuration, and recent admin activity." />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load settings" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !profile || !delivery ? (
        <div aria-busy="true" aria-label="Loading settings" className="flex flex-col gap-4"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <>
          <section aria-label="Admin profile" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <h2 className="font-headline text-headline-sm text-forest">Admin Profile</h2>
            <p className="mt-1 text-sm text-muted">{profile.email} · {profile.role}</p>
            <form onSubmit={onSaveProfile} noValidate className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              <Input label="Phone Number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX (blank clears)" autoComplete="tel" />
              <Input label="Profile Photo URL" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
              <div className="flex items-end justify-end gap-2">
                <Button type="submit" variant="primary" disabled={profileBusy} aria-busy={profileBusy}>
                  {profileBusy ? "Saving…" : "Save Profile"}
                </Button>
              </div>
            </form>

            <form onSubmit={onChangePassword} noValidate className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-5 md:grid-cols-2">
              <Input label="Current Password" type="password" required value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
              <Input label="New Password" type="password" required value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password"
                hint="8–128 characters, different from current." />
              <div className="flex items-end justify-end gap-2 md:col-span-2">
                <Button type="submit" variant="outline" disabled={passwordBusy} aria-busy={passwordBusy}>
                  {passwordBusy ? "Updating…" : "Update Password"}
                </Button>
              </div>
            </form>
          </section>

          <section aria-label="Delivery configuration" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <h2 className="font-headline text-headline-sm text-forest">Delivery Configuration</h2>
            <p className="mt-1 text-sm text-muted">
              Fees are stored in poisha server-side (entered here in taka). Leave a fee blank to disable it (null).
              Coverage areas gate checkout delivery; empty means no restriction configured yet (fail-closed behaviour is server-defined).
            </p>
            <form onSubmit={onSaveDelivery} noValidate className="mt-5 flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Input label="Standard Fee (৳)" inputMode="decimal" value={standardFeeTaka}
                  onChange={(e) => setStandardFeeTaka(e.target.value)} placeholder="Blank = not configured" />
                <Input label="Express Fee (৳)" inputMode="decimal" value={expressFeeTaka}
                  onChange={(e) => setExpressFeeTaka(e.target.value)} placeholder="Blank = not configured" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coverage-areas">Coverage Areas (one per line)</Label>
                <textarea
                  id="coverage-areas" rows={4} value={coverageText}
                  onChange={(e) => setCoverageText(e.target.value)}
                  placeholder={"Dhaka\nGulshan\nBanani"}
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
                />
                <p className="text-xs text-muted">Currently configured: {delivery.coverageAreas.length ? delivery.coverageAreas.join(", ") : "none"}</p>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" disabled={deliveryBusy} aria-busy={deliveryBusy}>
                  {deliveryBusy ? "Saving…" : "Save Delivery Settings"}
                </Button>
              </div>
            </form>
          </section>

          <section aria-label="Recent admin activity" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-headline-sm text-forest">Recent Admin Activity</h2>
              <Button variant="outline" size="sm" onClick={() => { void onSignOut(); }}>Sign Out</Button>
            </div>
            {!auditLogs || auditLogs.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No audited admin actions recorded yet.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line text-sm">
                {auditLogs.map((log, i) => (
                  <li key={String(log._id ?? i)} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                    <span>
                      <span className="font-medium text-forest">{typeof log.action === "string" ? log.action : "action"}</span>
                      <span className="text-muted">
                        {" "}· {typeof log.targetType === "string" ? log.targetType : ""}{typeof log.targetId === "string" ? ` ${log.targetId}` : ""}
                      </span>
                    </span>
                    <span className="text-xs text-muted tabular-nums">{fmtDateTime(typeof log.createdAt === "string" ? log.createdAt : undefined)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className={cx("mt-3 text-xs text-muted")}>Audit rows are written by the server for admin mutations (users, orders, catalogue, delivery config).</p>
          </section>
        </>
      )}
    </div>
  );
}
