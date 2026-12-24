"use client";

/**
 * Profile & Account Settings (Step 03C) — real backend integration:
 *   GET   /api/v1/users/me                       (own profile DTO)
 *   PATCH /api/v1/users/me                       (name/phone/image only)
 *   POST  /api/v1/users/me/password              (current + new, 8–128 chars)
 *   GET/POST/PATCH/DELETE /api/v1/users/me/addresses (+ POST /:id/default)
 * The server is the source of truth: every query is scoped to the session
 * user, addresses are customer-only, and strict validators reject unknown
 * fields — so email/DOB/gender-style fields with no backend counterpart are
 * not shown as editable. Account Preferences below have no backend endpoint
 * yet and remain local-only UI state (documented in the Step 03C report);
 * the previous demo account-deletion action was removed (no such endpoint).
 */
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  BadgeCheck, Camera, Eye, EyeOff, MapPin, Pencil, Plus, Trash2,
} from "lucide-react";
import { useSession } from "../lib/auth-client";
import { CITIES } from "../lib/customer-data";
import {
  buildCreateAddressBody, buildProfilePatch, buildUpdateAddressBody, changePassword,
  createAddress, deleteAddress, fetchAddresses, fetchProfile, isValidServerBdPhone,
  setDefaultAddress, updateAddress, updateProfile, normalizeBdPhone,
  type AddressDto, type ProfileDto,
} from "../lib/profile-api";
import { ApiClientError } from "../lib/api-client";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { CustomerToast } from "../components/customer/CustomerToast";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Input, Textarea } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Modal } from "../components/ui/Modal";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { buttonClasses } from "../lib/button-classes";
import { cx } from "../lib/cx";

const selectClasses =
  "block h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:outline-2 focus:outline-neutral-900 disabled:bg-neutral-50 disabled:text-neutral-400";

interface ProfileForm {
  name: string;
  phone: string;
  photoUrl: string;
}

const EMPTY_ADDRESS_FORM = {
  label: "Home",
  name: "",
  phone: "",
  apartment: "",
  street: "",
  area: "",
  city: "Dhaka",
  postalCode: "",
  notes: "",
};

type AddressForm = typeof EMPTY_ADDRESS_FORM;

function formatDate(value: string | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatAddressLine(a: AddressDto): string {
  return [a.street, a.apartment, a.area, a.city, a.postalCode].filter(Boolean).join(", ");
}

const ROLE_LABELS: Record<string, string> = {
  customer: "Customer",
  store_manager: "Store Manager",
  admin: "Admin",
};

export function ProfilePage() {
  const { data: session, isPending: sessionPending } = useSession();
  const signedIn = Boolean(session?.user);

  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [isCustomer, setIsCustomer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const [form, setForm] = useState<ProfileForm>({ name: "", phone: "", photoUrl: "" });
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Partial<Record<keyof ProfileForm, string>>>({});
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState<AddressForm>({ ...EMPTY_ADDRESS_FORM });
  const [makeDefault, setMakeDefault] = useState(false);
  const [addressErrors, setAddressErrors] = useState<Partial<Record<keyof AddressForm, string>>>({});
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressActionError, setAddressActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [passwordErrors, setPasswordErrors] = useState<Partial<typeof passwords>>({});
  const [passwordSubmitError, setPasswordSubmitError] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  const [prefs, setPrefs] = useState({
    orderUpdates: true,
    promotions: false,
    availability: true,
    language: "English",
  });

  const applyProfile = useCallback((dto: ProfileDto) => {
    setProfile(dto);
    setForm({
      name: dto.name ?? "",
      phone: dto.phone ? normalizeBdPhone(dto.phone) : "",
      photoUrl: dto.image ?? "",
    });
  }, []);

  const reloadAddresses = useCallback(async (signal?: AbortSignal) => {
    const list = await fetchAddresses(signal);
    setAddresses(list);
  }, []);

  /* Load own profile, then the address book for customers only. */
  useEffect(() => {
    if (sessionPending) return;
    if (!signedIn) {
      // oxlint-disable-next-line react/set-state-in-effect -- session resolved signed-out is an external state change
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const dto = await fetchProfile(controller.signal);
        if (cancelled) return;
        applyProfile(dto);
        const customer = dto.role === "customer";
        setIsCustomer(customer);
        if (customer) {
          await reloadAddresses(controller.signal);
        } else {
          setAddresses([]);
        }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setLoadError(err instanceof Error ? err.message : "Couldn’t load your profile. Please retry.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [sessionPending, signedIn, retryNonce, applyProfile, reloadAddresses]);

  const initials = form.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "FF";
  const memberSince = formatDate(profile?.createdAt);
  const lastUpdated = formatDate(profile?.updatedAt);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const next: Partial<Record<keyof ProfileForm, string>> = {};
    if (!form.name.trim()) next.name = "Full name is required.";
    else if (form.name.trim().length > 100) next.name = "Full name is too long (100 characters max).";
    if (form.phone.trim() && !isValidServerBdPhone(form.phone)) {
      next.phone = "Enter a valid Bangladesh phone number (01XXXXXXXXX or +8801XXXXXXXXX).";
    }
    if (form.photoUrl.trim()) {
      try {
        const url = new URL(form.photoUrl.trim());
        if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("scheme");
        if (form.photoUrl.trim().length > 2048) throw new Error("length");
      } catch {
        next.photoUrl = "Please enter a valid http(s) photo URL.";
      }
    }
    setProfileErrors(next);
    setProfileSaveError(null);
    if (Object.keys(next).length > 0) return;

    const patch = buildProfilePatch(profile, form);
    if (!patch) {
      setEditing(false);
      setToast("No changes to save.");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateProfile(patch);
      applyProfile(updated);
      setEditing(false);
      setToast("Changes saved.");
    } catch (err) {
      setProfileSaveError(err instanceof Error ? err.message : "Couldn’t save your changes. Please retry.");
    } finally {
      setSavingProfile(false);
    }
  }

  function cancelProfileEdit() {
    if (profile) {
      applyProfile(profile);
    }
    setProfileErrors({});
    setProfileSaveError(null);
    setEditing(false);
  }

  function openAddAddress() {
    setEditingAddressId(null);
    setAddressForm({ ...EMPTY_ADDRESS_FORM });
    setMakeDefault(false);
    setAddressErrors({});
    setAddressActionError(null);
    setAddressModalOpen(true);
  }

  function openEditAddress(a: AddressDto) {
    setEditingAddressId(a.id);
    setAddressForm({
      label: a.label ?? "Other",
      name: a.name,
      phone: a.phone,
      apartment: a.apartment ?? "",
      street: a.street,
      area: a.area ?? "",
      city: a.city,
      postalCode: a.postalCode ?? "",
      notes: a.notes ?? "",
    });
    setMakeDefault(false);
    setAddressErrors({});
    setAddressActionError(null);
    setAddressModalOpen(true);
  }

  async function saveAddress(e: FormEvent) {
    e.preventDefault();
    const f = addressForm;
    const next: Partial<Record<keyof AddressForm, string>> = {};
    if (!f.name.trim()) next.name = "Recipient name is required.";
    if (!f.street.trim()) next.street = "Street address is required.";
    if (!f.city.trim()) next.city = "City is required.";
    if (!isValidServerBdPhone(f.phone)) next.phone = "Enter a valid Bangladesh phone number (01XXXXXXXXX or +8801XXXXXXXXX).";
    if (f.postalCode.trim().length > 20) next.postalCode = "Postal code is too long.";
    setAddressErrors(next);
    if (Object.keys(next).length > 0) return;

    setAddressBusy(true);
    setAddressActionError(null);
    try {
      if (editingAddressId) {
        await updateAddress(editingAddressId, buildUpdateAddressBody(f));
      } else {
        await createAddress(buildCreateAddressBody(f, makeDefault));
      }
      await reloadAddresses();
      setAddressModalOpen(false);
      setToast(editingAddressId ? "Address updated." : "Address saved.");
    } catch (err) {
      setAddressActionError(err instanceof Error ? err.message : "Couldn’t save this address. Please retry.");
    } finally {
      setAddressBusy(false);
    }
  }

  async function onSetDefault(id: string) {
    setAddressBusy(true);
    setAddressActionError(null);
    try {
      await setDefaultAddress(id);
      await reloadAddresses();
      setToast("Default address updated.");
    } catch (err) {
      setAddressActionError(err instanceof Error ? err.message : "Couldn’t update the default address.");
    } finally {
      setAddressBusy(false);
    }
  }

  async function onDeleteAddress(id: string) {
    setAddressBusy(true);
    setAddressActionError(null);
    try {
      await deleteAddress(id);
      await reloadAddresses();
      setConfirmDeleteId(null);
      setToast("Address deleted.");
    } catch (err) {
      setAddressActionError(err instanceof Error ? err.message : "Couldn’t delete this address.");
    } finally {
      setAddressBusy(false);
    }
  }

  async function updatePassword(e: FormEvent) {
    e.preventDefault();
    const next: Partial<typeof passwords> = {};
    if (!passwords.current) next.current = "Please enter your current password.";
    if (passwords.next.length < 8) next.next = "New password must be at least 8 characters.";
    else if (passwords.next.length > 128) next.next = "New password is too long (128 characters max).";
    else if (passwords.next === passwords.current) next.next = "New password must differ from your current password.";
    if (passwords.confirm !== passwords.next) next.confirm = "Passwords do not match.";
    setPasswordErrors(next);
    setPasswordSubmitError(null);
    if (Object.keys(next).length > 0) return;

    setPasswordBusy(true);
    try {
      await changePassword({ currentPassword: passwords.current, newPassword: passwords.next });
      setPasswords({ current: "", next: "", confirm: "" });
      setToast("Password updated. Other sessions were signed out.");
    } catch (err) {
      setPasswordSubmitError(err instanceof Error ? err.message : "Couldn’t update your password. Please retry.");
    } finally {
      setPasswordBusy(false);
    }
  }

  const setField = (key: keyof ProfileForm) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <CustomerShell>
      <div className="flex flex-col gap-6">
        <section className="flex flex-col justify-between gap-3 border-b border-line pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">My Profile</h1>
            <p className="mt-1 text-muted">Manage your personal information and account preferences.</p>
          </div>
          {lastUpdated && <p className="text-sm text-muted">Last updated {lastUpdated}</p>}
        </section>

        {toast && <CustomerToast message={toast} onDismiss={() => setToast(null)} />}

        {sessionPending || (signedIn && loading) ? (
          <div aria-busy="true" aria-label="Loading profile" className="flex flex-col gap-6">
            <SectionSkeleton />
            <SectionSkeleton />
            <SectionSkeleton />
          </div>
        ) : !signedIn ? (
          <EmptyState
            title="Sign in to view your profile"
            description="Your profile and saved delivery addresses are tied to your FreshFly account."
            action={<Link href="/login" className={buttonClasses("primary")}>Sign In</Link>}
          />
        ) : loadError || !profile ? (
          <ErrorState
            title="Couldn’t load your profile"
            message={loadError ?? "No profile data was returned. Please retry."}
            onRetry={() => setRetryNonce((n) => n + 1)}
          />
        ) : (
          <>
            {/* Identity card */}
            <section aria-label="Account summary" className="flex flex-col gap-4 rounded-md border border-line bg-white p-5 shadow-sm sm:flex-row sm:items-center md:p-6">
              <div className="relative shrink-0">
                {form.photoUrl.trim() ? (
                  <img src={form.photoUrl} alt={form.name} className="size-20 rounded-full object-cover" />
                ) : (
                  <span className="flex size-20 items-center justify-center rounded-full bg-forest text-xl font-bold text-white" aria-hidden="true">
                    {initials}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Edit profile photo"
                  className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full bg-accent text-forest shadow-sm transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-forest"
                >
                  <Camera className="size-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2 font-headline text-headline-sm text-forest">
                  {profile.name}
                  <BadgeCheck className="size-5 text-brand" aria-hidden="true" />
                  <Badge variant={profile.emailVerified ? "success" : "warning"}>
                    {profile.emailVerified ? "Email verified" : "Email not verified"}
                  </Badge>
                </h2>
                <p className="mt-1 truncate text-sm text-muted">{profile.email}</p>
                <p className="mt-0.5 text-sm text-muted">
                  Account type: <span className="font-medium text-forest">{ROLE_LABELS[profile.role] ?? profile.role}</span>
                  {memberSince && <> · Member since {memberSince}</>}
                </p>
              </div>
            </section>

            {/* Personal information */}
            <section aria-label="Personal information" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h2 className="font-headline text-headline-sm text-forest">Personal Information</h2>
                  <p className="mt-0.5 text-sm text-muted">Keep your contact details accurate for smooth grocery deliveries.</p>
                </div>
                {!editing && (
                  <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                    <Pencil className="size-4" aria-hidden="true" /> Edit Information
                  </Button>
                )}
              </div>

              <form onSubmit={saveProfile} noValidate>
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    label="Full Name"
                    required
                    value={form.name}
                    onChange={setField("name")}
                    disabled={!editing}
                    error={editing ? profileErrors.name : undefined}
                    autoComplete="name"
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    value={profile.email}
                    disabled
                    hint="Email can’t be changed here — contact support if you need a different sign-in email."
                    autoComplete="email"
                  />
                  <Input
                    label="Phone Number"
                    type="tel"
                    value={form.phone}
                    onChange={setField("phone")}
                    disabled={!editing}
                    error={editing ? profileErrors.phone : undefined}
                    placeholder="01XXXXXXXXX"
                    autoComplete="tel"
                  />
                  <Input
                    label="Profile Photo URL"
                    type="url"
                    value={form.photoUrl}
                    onChange={setField("photoUrl")}
                    disabled={!editing}
                    error={editing ? profileErrors.photoUrl : undefined}
                    placeholder="https://…"
                  />
                </div>

                {profileSaveError && (
                  <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-error">
                    {profileSaveError}
                  </p>
                )}

                {editing && (
                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                    <Button variant="outline" onClick={cancelProfileEdit} disabled={savingProfile}>
                      Cancel Changes
                    </Button>
                    <Button type="submit" variant="primary" disabled={savingProfile} aria-busy={savingProfile}>
                      {savingProfile ? "Saving…" : "Save Changes"}
                    </Button>
                  </div>
                )}
              </form>
            </section>

            {/* Delivery addresses */}
            <section aria-label="Delivery addresses" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h2 className="font-headline text-headline-sm text-forest">Delivery Addresses</h2>
                  <p className="mt-0.5 text-sm text-muted">Saved Bangladesh delivery locations for faster checkout.</p>
                </div>
                {isCustomer && (
                  <Button variant="outline" size="sm" onClick={openAddAddress} disabled={addressBusy}>
                    <Plus className="size-4" aria-hidden="true" /> Add New Address
                  </Button>
                )}
              </div>

              {addressActionError && (
                <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-error">
                  {addressActionError}
                </p>
              )}

              {!isCustomer ? (
                <p className="py-8 text-center text-sm text-muted">
                  Saved delivery addresses are available for customer accounts. Your account type is{" "}
                  <span className="font-medium text-forest">{ROLE_LABELS[profile.role] ?? profile.role}</span>.
                </p>
              ) : addresses.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <MapPin className="size-10 text-muted" aria-hidden="true" />
                  <p className="font-semibold text-forest">No saved delivery addresses</p>
                  <p className="max-w-sm text-sm text-muted">Add your home or office address in Bangladesh to speed up grocery checkout.</p>
                  <Button variant="primary" size="sm" onClick={openAddAddress} className="mt-2">
                    <Plus className="size-4" aria-hidden="true" /> Add Address
                  </Button>
                </div>
              ) : (
                <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {addresses.map((a) => (
                    <li key={a.id} className="rounded-md border border-line bg-cream p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-forest">{a.label ?? "Address"}</span>
                        {a.isDefault && <Badge variant="success">Default</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {a.name} · {a.phone}
                      </p>
                      <p className="text-sm text-forest">{formatAddressLine(a)}</p>
                      {a.notes && <p className="mt-0.5 text-sm text-muted">{a.notes}</p>}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => openEditAddress(a)} disabled={addressBusy}>Edit</Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={addressBusy}
                          onClick={() => setConfirmDeleteId(a.id)}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                        </Button>
                        {!a.isDefault && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={addressBusy}
                            onClick={() => { void onSetDefault(a.id); }}
                          >
                            Set as Default
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Security */}
            <section aria-label="Security and password" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h2 className="font-headline text-headline-sm text-forest">Security &amp; Password</h2>
                  <p className="mt-0.5 text-sm text-muted">Update your password regularly to keep your account secure.</p>
                </div>
                <Link href="/forgot-password" className="shrink-0 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
                  Forgot Password?
                </Link>
              </div>

              <form onSubmit={updatePassword} noValidate>
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <PasswordField
                    id="current-password"
                    label="Current Password"
                    value={passwords.current}
                    onChange={(v) => setPasswords((p) => ({ ...p, current: v }))}
                    error={passwordErrors.current}
                    visible={showPasswords}
                    onToggle={() => setShowPasswords((s) => !s)}
                    autoComplete="current-password"
                  />
                  <PasswordField
                    id="new-password"
                    label="New Password"
                    value={passwords.next}
                    onChange={(v) => setPasswords((p) => ({ ...p, next: v }))}
                    error={passwordErrors.next}
                    hint="Use 8–128 characters, different from your current password."
                    visible={showPasswords}
                    onToggle={() => setShowPasswords((s) => !s)}
                    autoComplete="new-password"
                  />
                  <PasswordField
                    id="confirm-password"
                    label="Confirm New Password"
                    value={passwords.confirm}
                    onChange={(v) => setPasswords((p) => ({ ...p, confirm: v }))}
                    error={passwordErrors.confirm}
                    visible={showPasswords}
                    onToggle={() => setShowPasswords((s) => !s)}
                    autoComplete="new-password"
                  />
                </div>
                {passwordSubmitError && (
                  <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-error">
                    {passwordSubmitError}
                  </p>
                )}
                <div className="mt-5 flex justify-end border-t border-line pt-4">
                  <Button type="submit" variant="primary" disabled={passwordBusy} aria-busy={passwordBusy}>
                    {passwordBusy ? "Updating…" : "Update Password"}
                  </Button>
                </div>
              </form>
            </section>

            {/* Preferences — local-only until a preferences API exists (see report). */}
            <section aria-label="Account preferences" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
              <h2 className="font-headline text-headline-sm text-forest">Account Preferences</h2>
              <p className="mt-0.5 text-sm text-muted">Choose how FreshFly communicates with you.</p>

              <div className="mt-5 flex flex-col divide-y divide-line">
                <PreferenceToggle
                  title="Order update notifications"
                  description="Receive SMS and email alerts when your groceries are packed and dispatched."
                  checked={prefs.orderUpdates}
                  onChange={(v) => setPrefs((p) => ({ ...p, orderUpdates: v }))}
                />
                <PreferenceToggle
                  title="Promotional email preferences"
                  description="Weekly seasonal harvest highlights and member-only offers."
                  checked={prefs.promotions}
                  onChange={(v) => setPrefs((p) => ({ ...p, promotions: v }))}
                />
                <PreferenceToggle
                  title="Product availability notifications"
                  description="Get notified when out-of-stock wishlist items return."
                  checked={prefs.availability}
                  onChange={(v) => setPrefs((p) => ({ ...p, availability: v }))}
                />
              </div>

              <div className="mt-5 max-w-sm space-y-1.5">
                <Label htmlFor="preferred-language">Preferred language</Label>
                <select
                  id="preferred-language"
                  value={prefs.language}
                  onChange={(e) => setPrefs((p) => ({ ...p, language: e.target.value }))}
                  className={selectClasses}
                >
                  <option>English</option>
                  <option>বাংলা (Bengali)</option>
                </select>
                <p className="text-xs text-neutral-500">Language used for receipts and order updates.</p>
              </div>
            </section>
          </>
        )}
      </div>

      {/* Address modal */}
      <Modal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        title={editingAddressId ? "Edit Delivery Address" : "Add Delivery Address"}
      >
        <form onSubmit={saveAddress} noValidate className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="addr-label">Address Label</Label>
              <select
                id="addr-label"
                value={addressForm.label}
                onChange={(e) => setAddressForm((f) => ({ ...f, label: e.target.value }))}
                className={selectClasses}
              >
                {["Home", "Office", "Other"].map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
            <Input
              label="Recipient Name"
              required
              value={addressForm.name}
              onChange={(e) => setAddressForm((f) => ({ ...f, name: e.target.value }))}
              error={addressErrors.name}
              autoComplete="name"
            />
            <Input
              label="Phone Number"
              required
              type="tel"
              value={addressForm.phone}
              onChange={(e) => setAddressForm((f) => ({ ...f, phone: e.target.value }))}
              error={addressErrors.phone}
              placeholder="01XXXXXXXXX"
              autoComplete="tel"
            />
            <div className="space-y-1.5">
              <Label htmlFor="addr-city">City</Label>
              <select
                id="addr-city"
                value={addressForm.city}
                onChange={(e) => setAddressForm((f) => ({ ...f, city: e.target.value }))}
                className={selectClasses}
              >
                {CITIES.map((c) => <option key={c}>{c}</option>)}
                {!CITIES.includes(addressForm.city as (typeof CITIES)[number]) && addressForm.city && (
                  <option>{addressForm.city}</option>
                )}
              </select>
            </div>
            <Input
              label="Street Address"
              required
              value={addressForm.street}
              onChange={(e) => setAddressForm((f) => ({ ...f, street: e.target.value }))}
              error={addressErrors.street}
              autoComplete="street-address"
            />
            <Input
              label="Apartment / Floor / House"
              value={addressForm.apartment}
              onChange={(e) => setAddressForm((f) => ({ ...f, apartment: e.target.value }))}
              placeholder="Optional"
            />
            <Input
              label="Area / Locality"
              value={addressForm.area}
              onChange={(e) => setAddressForm((f) => ({ ...f, area: e.target.value }))}
              placeholder="Optional — e.g. Dhanmondi"
            />
            <Input
              label="Postal Code"
              inputMode="numeric"
              value={addressForm.postalCode}
              onChange={(e) => setAddressForm((f) => ({ ...f, postalCode: e.target.value }))}
              error={addressErrors.postalCode}
              placeholder="Optional"
              autoComplete="postal-code"
            />
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="addr-notes">Delivery Notes</Label>
              <Textarea
                id="addr-notes"
                value={addressForm.notes}
                onChange={(e) => setAddressForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
                placeholder="Optional — e.g. Please call upon arrival"
              />
              {addressErrors.notes && <p role="alert" className="text-sm text-red-600">{addressErrors.notes}</p>}
            </div>
            {!editingAddressId && (
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink sm:col-span-2">
                <input
                  type="checkbox"
                  checked={makeDefault}
                  onChange={(e) => setMakeDefault(e.target.checked)}
                  className="size-4 rounded border-line accent-forest"
                />
                Set as my default address
              </label>
            )}
          </div>
          {addressActionError && (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-error">
              {addressActionError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setAddressModalOpen(false)} disabled={addressBusy}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={addressBusy} aria-busy={addressBusy}>
              {addressBusy ? "Saving…" : "Save Address"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete-address confirm */}
      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete this address?"
        description="This saved delivery address will be removed from your account. If it is your default, another address will become the default."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDeleteId(null)} disabled={addressBusy}>Cancel</Button>
            <Button
              variant="danger"
              disabled={addressBusy}
              onClick={() => { if (confirmDeleteId) void onDeleteAddress(confirmDeleteId); }}
            >
              {addressBusy ? "Deleting…" : "Delete"}
            </Button>
          </>
        }
      />
    </CustomerShell>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  visible,
  onToggle,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  visible: boolean;
  onToggle: () => void;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cx(
            "block h-10 w-full rounded-lg border bg-white px-3 pr-10 text-sm text-neutral-900 focus:outline-2",
            error ? "border-red-500 focus:outline-red-600" : "border-neutral-300 focus:outline-neutral-900",
          )}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          aria-pressed={visible}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted transition-colors hover:text-forest focus-visible:outline-2 focus-visible:outline-forest"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-neutral-500">{hint}</p>
      ) : null}
    </div>
  );
}

function PreferenceToggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div>
        <p className="text-sm font-semibold text-forest">{title}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest",
          checked ? "bg-brand" : "bg-neutral-300",
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
            checked ? "left-[22px]" : "left-0.5",
          )}
        />
      </button>
    </div>
  );
}
