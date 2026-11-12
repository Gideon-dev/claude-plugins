## Integration status

`packages/integration-status` (`__SCOPE__/integration-status`) holds every app's modules (screens with a status: connected / ready / blocked / no-backend) and every backend or product ask (where, what, why). `pnpm status:doc` generates `docs/api-integration-status.md` from it and `pnpm lint` fails while that doc is stale. Each app serves the same data at `/integration-status`, a 404 unless `INTEGRATION_STATUS_PAGE=on`.

- Log on every wiring change: a screen wired (module → connected), endpoints found (→ ready), a backend bug/gap/contract mismatch/security issue found or re-checked (new or updated ask with where/what/why and dates), an ask fixed (`status: 'fixed'`, `fixed` date; never delete it), a product question that blocks a screen (`audience: 'product'`).
- With every change: bump `UPDATED` in `src/report.ts`, run `pnpm status:doc`. Never edit the markdown by hand.
- Commit the log separately, right after the wiring commit: `docs(integration-status): log the <thing> checks`, naming the ask ids added, updated or fixed in the body.
