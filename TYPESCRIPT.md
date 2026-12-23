# Admin TypeScript migration

The strict pagination path combines route restoration, API page validation,
page clamping after deletes and typed change events from PageControls.
Pass a row type to `usePagination<T>` when migrating a list.

The editor builds its draft from the allowed fields in `src/resources.ts`.
The request state, field violations and navigation guards are shared by the
schema and product forms. Product drafts can hold an empty numeric input.
The payload maps a cleared low-stock threshold to null and omits stock for
persisted products and variants.

## Remaining JavaScript by dependency

Paths are relative to `src`. Move the list consumers first, then the order
actions and finally the shell.

| Area | Modules | Vue scripts |
| --- | --- | --- |
| Lists and record navigation | — | shared/components/Records.vue, Directory.vue, Inventory.vue, PromoCodes.vue, Dashboard.vue |
| Order and return actions | features/orders/composables/useOrderActions.js | features/orders/components/OrderActions.vue, features/orders/components/OrderSummary.vue, features/orders/components/ShipmentEditor.vue, features/orders/components/PaymentHistory.vue, features/orders/components/AfterSale.vue |
| Order pages | — | features/orders/OrderListPage.vue, features/orders/OrderDetailPage.vue, features/orders/ReturnsPage.vue |
| Shell and routing | main.js | App.vue |

## Verification

Run `npm run typecheck` for each group. The compiler includes
`tests/types/contracts.ts`. Removing either expected-error directive should
produce TS2339 for `stock` on a variant or `count` on a page. If the types become
too broad to reject these fields, the unused directive fails the check.

Run `npm run check` and `npm test` before committing. JavaScript stays enabled
during migration. The remaining 2 modules and 14 Vue scripts are outside strict
coverage until converted.

## Generated API declarations

Use the parent recursive checkout with Node 22. Run
`npm ci --prefix ../api/tools/openapi --ignore-scripts` from this client,
then `npm run api:generate` and `npm run api:check`. Commit generated/shop.d.ts.
Edit the shared OpenAPI source in `../api/docs/responses.yml` and keep local
form drafts and error wrappers separate from response types.
