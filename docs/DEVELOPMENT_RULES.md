# Development Rules — Fresh Fly

1. **Inspect before modifying** — read the relevant code/docs first; verify stack facts from `package.json`, not assumptions.
2. **Reuse existing components** — extend shared UI/utilities before creating new ones.
3. **Avoid unnecessary dependencies** — justify any new package (need, size, maintenance) in the change description.
4. **Avoid duplicated business logic** — one service-level home per rule (pricing, stock, status transitions, authorization).
5. **Keep frontend/backend separate** — client renders + calls API; server owns data, prices, payments, AI keys.
6. **Validate all backend input** — schema-validate body/query/params; reject over-posted fields.
7. **Never trust frontend role information** — roles/permissions decided server-side from the authenticated session.
8. **Enforce resource ownership on the server** — every store/product/order/cart access checks owner (esp. Store Manager scoping).
9. **Never expose secrets** — server-env only; never commit `.env`, log/print keys, DB URIs, or tokens; never put backend secrets in frontend env.
10. **Keep API responses consistent** — one envelope + error format everywhere (BACKEND_ARCHITECTURE.md).
11. **Write meaningful tests** — auth/RBAC/ownership, validation, cart/order/payment flows; no theatre tests.
12. **Avoid unrelated refactoring** — smallest change that satisfies the task.
13. **Do not break existing functionality** — run the existing test/build checks before finishing a change.
14. **Use descriptive Git commit messages** — what + why; single repo at `FreshFly/` root, no nested repos.
15. **Update documentation when architecture changes** — API/schema/auth/payment/AI changes land with doc updates in the same change.
16. **Scope guardrails** — only Stitch Steps 1–20 are approved UI; don't invent Steps 21–47; no redesigns of approved screens; brand is Fresh Fly.
17. **Use the installed stack as-is** — MERN + Better Auth (see AGENTS.md/README.md); consult the installed version's official docs before changing auth/adapter config; don't swap libraries or add duplicates for the same job without justification recorded in docs.
