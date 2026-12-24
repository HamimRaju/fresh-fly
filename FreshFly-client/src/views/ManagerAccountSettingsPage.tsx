"use client";

/**
 * Manager Account Settings (Step 03E) — own profile via
 * GET/PATCH /api/v1/users/me and password via POST /api/v1/users/me/password
 * (the same any-signed-in-role profile contract used by customer/admin
 * settings). Notification preferences have no backend endpoint and were
 * removed rather than kept as local-only mock toggles.
 */
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  buildProfilePatch, changePassword, fetchProfile, isValidServerBdPhone,
  normalizeBdPhone, updateProfile, type ProfileDto,
} from "../lib/profile-api";
import { ApiClientError } from "../lib/api-client";
import { signOut } from "../lib/auth-client";
import { FeedbackBanner, ManagerPageHeader, type Feedback } from "../components/manager/manager-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

export function ManagerAccountSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileDto | null>(null);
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

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const dto = await fetchProfile(controller.signal);
        if (cancelled) return;
        setProfile(dto);
        setName(dto.name ?? "");
        setPhone(dto.phone ? normalizeBdPhone(dto.phone) : "");
        setImageUrl(dto.image ?? "");
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load your profile.");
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

  async function onSignOut() {
    try { await signOut(); } catch { /* already signed out */ }
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "Account Settings" }]}
        title="Account Settings"
        description="Your manager account profile and password. Store details live under My Store."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load your profile" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !profile ? (
        <div aria-busy="true" aria-label="Loading settings" className="flex flex-col gap-4"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <>
          <section aria-label="Profile" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <h2 className="font-headline text-headline-sm text-forest">Profile</h2>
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
          </section>

          <section aria-label="Password" className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <h2 className="font-headline text-headline-sm text-forest">Password</h2>
            <form onSubmit={onChangePassword} noValidate className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input label="Current Password" type="password" required value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
              <Input label="New Password" type="password" required value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password"
                hint="8–128 characters, different from current." />
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 md:col-span-2">
                <Button type="button" variant="outline" onClick={() => { void onSignOut(); }}>Sign Out</Button>
                <Button type="submit" variant="primary" disabled={passwordBusy} aria-busy={passwordBusy}>
                  {passwordBusy ? "Updating…" : "Update Password"}
                </Button>
              </div>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
