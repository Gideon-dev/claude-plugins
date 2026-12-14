## Integration status

`packages/integration-status` (`__SCOPE__/integration-status`) holds every app's modules (screens with a status: connected / partial / ready / blocked / no-backend) and every backend or product ask (where, what, why). `pnpm status:doc` generates `docs/api-integration-status.md` from it and `pnpm lint` fails while that doc is stale or a status has fallen behind its own reasons. Each app serves the same data at `/integration-status`, a 404 unless `INTEGRATION_STATUS_PAGE=on`.

- Log on every wiring change: a screen wired (module → connected, or → partial with the reason in `asks` or `pending`), endpoints found (→ ready), a backend bug/gap/contract mismatch/security issue found or re-checked (new or updated ask with where/what/why and dates), a product question that blocks a screen (`audience: 'product'`).
- An ask moves open → claimed (`claimed` date: the backend says it is fixed) → fixed (`fixed` date: someone checked it on the test backend). Never mark it fixed on someone's word, and never delete it.
- Also log what was checked by hand: when a `pending` check is confirmed, remove it and promote the module.
- If `packages/integration-status/smoke` exists: write a probe for each new ask and a smoke for each wired screen, run `pnpm status:smoke`, change the statuses it calls for, then `pnpm status:smoke --record`. No tokens, passwords or response bodies in checks or data.
- With every change: bump `UPDATED` in `src/data/apps.ts`, run `pnpm status:doc`. Never edit the markdown by hand.
- Commit the log separately, right after the wiring commit: `docs(integration-status): log the <thing> checks`, naming the ask ids added, updated or fixed in the body.
