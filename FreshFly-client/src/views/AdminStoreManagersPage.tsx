"use client";

/**
 * Admin Store Managers (Step 03E) — users with role=store_manager from
 * GET /api/v1/admin/users?role=store_manager. Store assignment itself is
 * managed on the Stores page (PATCH /admin/stores/:id { managerId } keeps
 * the user's storeId in sync server-side); role/status changes here go
 * through PATCH /admin/users/:id. There is no separate applications queue
 * endpoint, so the previous mock application workflow was removed.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAdminUsers, updateAdminUser, type AdminUserDto } from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import {
  AdminPageHeader, AdminStatusBadge, ConfirmDialog, FeedbackBanner, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";

function statusLabel(status: string) { return status === "suspended" ? "Suspended" : "Active"; }
function fmtDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function AdminStoreManagersPage() {
  const [managers, setManagers] = useState<AdminUserDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [confirm, setConfirm] = useState<{ user: AdminUserDto; patch: { role?: string; status?: string }; label: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items, meta } = await fetchAdminUsers({ role: "store_manager", page: 1, limit: 100 }, controller.signal);
        if (!cancelled) { setManagers(items); setTotal(meta.total); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setManagers([]); setError(err instanceof Error ? err.message : "Couldn’t load store managers.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  async function apply(user: AdminUserDto, patch: { role?: string; status?: string }) {
    try {
      const updated = await updateAdminUser(user.id, patch);
      setManagers((prev) => (prev ?? []).filter((u) => u.id !== updated.id || updated.role === "store_manager").map((u) => (u.id === updated.id ? updated : u)));
      setFeedback({ kind: "success", text: `${updated.name} updated.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this manager." });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Store Managers"
        title="Store Managers"
        description="Accounts with the store-manager role. Assign or change a manager’s store from the Stores page."
        actions={<Link href="/admin/stores" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-forest">Manage Stores</Link>}
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load store managers" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : managers == null ? (
        <div aria-busy="true" aria-label="Loading store managers" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : managers.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">
          No store-manager accounts yet. Promote a user from Users &amp; Customers, then assign a store.
        </p>
      ) : (
        <section aria-label="Store managers" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
          <p className="border-b border-line px-4 py-2 text-xs text-muted">{total} store-manager account{total === 1 ? "" : "s"}</p>
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                <th className="px-4 py-3 font-semibold">Manager</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Assigned Store ID</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {managers.map((u) => (
                <tr key={u.id} className="hover:bg-cream">
                  <td className="px-4 py-3">
                    <p className="font-medium text-forest">{u.name}</p>
                    <p className="text-xs text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                  </td>
                  <td className="px-4 py-3"><AdminStatusBadge value={statusLabel(u.status)} /></td>
                  <td className="px-4 py-3 text-xs text-muted tabular-nums">{u.storeId ?? "Not assigned"}</td>
                  <td className="px-4 py-3 text-muted tabular-nums">{fmtDate(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {u.status === "suspended" ? (
                        <Button variant="outline" size="sm" onClick={() => setConfirm({ user: u, patch: { status: "active" }, label: "Reactivate this manager?" })}>Reactivate</Button>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => setConfirm({ user: u, patch: { status: "suspended" }, label: "Suspend this manager?" })}>Suspend</Button>
                      )}
                      <Button
                        variant="ghost" size="sm"
                        onClick={() => setConfirm({ user: u, patch: { role: "customer" }, label: "Demote this manager to Customer?" })}
                      >
                        Demote to Customer
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.label ?? "Confirm"}
        description="This change takes effect immediately, revokes the user’s other sessions, and is audited."
        confirmLabel="Confirm"
        destructive={confirm?.patch.status === "suspended" || confirm?.patch.role === "customer"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          const { user, patch } = confirm;
          setConfirm(null);
          void apply(user, patch);
        }}
      />
    </div>
  );
}
