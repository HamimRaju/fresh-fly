"use client";

/** Admin Users & Customers (Step 03E) — GET/PATCH /api/v1/admin/users. */
import { useEffect, useState } from "react";
import {
  fetchAdminUser, fetchAdminUsers, updateAdminUser, type AdminUserDto,
} from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import {
  AdminPageHeader, AdminStatusBadge, ConfirmDialog, DetailRow, Drawer, DrawerSection,
  FeedbackBanner, Pagination, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const ROLE_LABELS: Record<string, string> = {
  customer: "Customer", store_manager: "Store Manager", admin: "Admin",
};

function roleLabel(role: string) { return ROLE_LABELS[role] ?? role; }
function statusLabel(status: string) { return status === "suspended" ? "Suspended" : "Active"; }
function fmtDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [detail, setDetail] = useState<AdminUserDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmUser, setConfirmUser] = useState<{ user: AdminUserDto; role?: string; status?: string } | null>(null);
  const PAGE_LIMIT = 20;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items, meta } = await fetchAdminUsers(
          { q: query.trim() || undefined, role: role || undefined, status: status || undefined, page, limit: PAGE_LIMIT },
          controller.signal,
        );
        if (!cancelled) { setUsers(items); setTotal(meta.total); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setUsers([]); setError(err instanceof Error ? err.message : "Couldn’t load users.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [query, role, status, page, retryNonce]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      setDetail(await fetchAdminUser(id));
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t load this user." });
    } finally {
      setDetailLoading(false);
    }
  }

  async function applyUpdate(user: AdminUserDto, patch: { role?: string; status?: string }) {
    try {
      const updated = await updateAdminUser(user.id, patch);
      setUsers((prev) => (prev ?? []).map((u) => (u.id === updated.id ? updated : u)));
      if (detail?.id === updated.id) setDetail(updated);
      setFeedback({ kind: "success", text: `${updated.name} updated (${roleLabel(updated.role)}, ${statusLabel(updated.status)}).` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this user." });
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Users & Customers"
        title="Users & Customers"
        description="All platform accounts. Role/status changes are enforced and audited server-side."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Search and filter users" className="flex flex-col gap-3 rounded-md border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <input
          type="search" value={query} aria-label="Search users by name or email"
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Search by name or email…"
          className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
        />
        <select value={role} aria-label="Filter by role" onChange={(e) => { setRole(e.target.value); setPage(1); }} className={cx(selectClasses, "lg:w-44")}>
          <option value="">All Roles</option>
          <option value="customer">Customer</option>
          <option value="store_manager">Store Manager</option>
          <option value="admin">Admin</option>
        </select>
        <select value={status} aria-label="Filter by status" onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={cx(selectClasses, "lg:w-40")}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load users" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : users == null ? (
        <div aria-busy="true" aria-label="Loading users" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : users.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">No users match these filters.</p>
      ) : (
        <>
          <section aria-label="Users" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest">{u.name}</p>
                      <p className="text-xs text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                    </td>
                    <td className="px-4 py-3"><AdminStatusBadge value={roleLabel(u.role)} /></td>
                    <td className="px-4 py-3"><AdminStatusBadge value={statusLabel(u.status)} /></td>
                    <td className="px-4 py-3 text-muted tabular-nums">{fmtDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => { void openDetail(u.id); }}>View</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} label="Users pagination" />
        </>
      )}

      <Drawer open={detail !== null || detailLoading} title={detail ? detail.name : "User details"} onClose={() => setDetail(null)}>
        {detailLoading || !detail ? (
          <SectionSkeleton />
        ) : (
          <>
            <DrawerSection title="Account">
              <DetailRow label="Email">{detail.email}</DetailRow>
              <DetailRow label="Phone">{detail.phone ?? "—"}</DetailRow>
              <DetailRow label="Role">{roleLabel(detail.role)}</DetailRow>
              <DetailRow label="Status">{statusLabel(detail.status)}</DetailRow>
              <DetailRow label="Email verified">{detail.emailVerified ? "Yes" : "No"}</DetailRow>
              <DetailRow label="Assigned store">{detail.storeId ?? "—"}</DetailRow>
              <DetailRow label="Joined">{fmtDate(detail.createdAt)}</DetailRow>
              <DetailRow label="Last updated">{fmtDate(detail.updatedAt)}</DetailRow>
            </DrawerSection>
            <DrawerSection title="Change role / status">
              <p className="text-sm text-muted">Changes apply immediately (other sessions are revoked server-side) and are audited. You cannot change your own account.</p>
              <div className="mt-3 flex flex-col gap-3">
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-ink">Role</span>
                  <select
                    className={cx(selectClasses, "w-full")} value={detail.role}
                    onChange={(e) => setConfirmUser({ user: detail, role: e.target.value })}
                  >
                    <option value="customer">Customer</option>
                    <option value="store_manager">Store Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-ink">Status</span>
                  <select
                    className={cx(selectClasses, "w-full")} value={detail.status}
                    onChange={(e) => setConfirmUser({ user: detail, status: e.target.value })}
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </label>
              </div>
            </DrawerSection>
          </>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmUser !== null}
        title="Apply this change?"
        description={confirmUser ? `${confirmUser.user.name}: ${confirmUser.role ? `role → ${roleLabel(confirmUser.role)}` : `status → ${statusLabel(confirmUser.status ?? "")}`}. This takes effect immediately and is audited.` : undefined}
        confirmLabel="Apply Change"
        onCancel={() => setConfirmUser(null)}
        onConfirm={() => {
          if (!confirmUser) return;
          const { user, role: r, status: s } = confirmUser;
          setConfirmUser(null);
          void applyUpdate(user, { ...(r ? { role: r } : {}), ...(s ? { status: s } : {}) });
        }}
      />
    </div>
  );
}
