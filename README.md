# EcoBazar · Admin dashboard

Store staff use this Vue 3 application to publish products, adjust stock and handle orders. It runs separately from the customer storefront and shares the same Symfony API.

[Storefront](https://github.com/Mansurkhan03/ecobazar-app) · [Commerce API](https://github.com/Mansurkhan03/ecobazar-api) · [Admin dashboard](https://github.com/Mansurkhan03/ecobazar-admin)

## Start the dashboard

1. Start the [commerce API and provision an owner](https://github.com/Mansurkhan03/ecobazar-api#run-locally). There is no shared demo account.
2. Set `VITE_API_URL=http://localhost:8507/api` in `.env.local` when using the default local API.
3. From the repository root, use Node.js 22 and npm to start Vite.

```sh
npm ci
npm run dev
```

Alternatively, run `docker compose up dev`. Open [localhost:5174](http://localhost:5174) and sign in with the account you created. To check the connection, publish a stocked product in a visible category and look for it in the API-connected storefront.

## Explore the code

| Workflow | Implementation |
| --- | --- |
| Review store activity | [Dashboard](src/Dashboard.vue) |
| Manage stock | [Inventory](src/Inventory.vue) and [stock adjustments](src/StockAdjustment.vue) |
| Handle orders after checkout | [Shipment editor](src/ShipmentEditor.vue), [payment history](src/PaymentHistory.vue) and [after-sales tools](src/AfterSale.vue) |
| Connect to the backend | [API client](src/api.js) and [server contract](https://github.com/Mansurkhan03/ecobazar-api/blob/main/docs/admin-contract.md) |

Run `npm run check` to lint, verify formatting and build. For browser tests, run `npx playwright install chromium` once and then `npm test`.

## Connection and staff access

Copy .env.example to .env.local and set VITE_API_URL to the Symfony API base before development or build. The default /api requires a same-origin reverse proxy. For a different origin configure API CORS for this frontend, Authorization, the documented HTTP methods and file uploads. The bundle contains public configuration only.

Sign in with a backend-provisioned administrator. The application uses the storefront's login and logout endpoints, then reads roles and capabilities from /me. ROLE_ADMIN retains full access. Catalog, order and finance managers can sign in with their assigned permissions. Tokens stay in the current browser tab. Each privileged endpoint must independently enforce the role. An expired session removes the protected workspace. A forbidden action displays an access error. There is no default password or built-in production demo.

Sign out closes the workspace immediately, cancels pending requests and clears credentials, permissions and refund retry keys from this tab. POST /auth/logout uses the outgoing bearer token with a four-second timeout. If revocation cannot be confirmed, the token may remain valid on the server until expiry. After signing back in, check the order ledger before retrying an interrupted refund.

## Record navigation

Admin uses hash routes for static hosting. Bookmark lists such as `#/products?search=apple&status=published&page=2`, individual records such as `#/products/42`, or creation forms such as `#/products/new`. The same pattern covers categories, delivery methods, store pages and promo codes. Orders and reviews have read and action views. Returns open their owning order for inspection and refunds. Staff roles stay inline, customers and audit entries stay in their directories, and settings is a singleton.

Legacy list URLs with `?id=42` redirect to the corresponding detail path. Applied filters and pagination belong to the list history entry. Back and Cancel restore the originating list. A standalone bookmark falls back to the resource list.

## Pagination

Records, directories and inventory movements use one-based pages. Search, filter, section and page size changes start at page 1. Default page sizes are 20 records, 25 directory entries and 50 movements. The API returns the matching total before slicing. After a successful deletion, Admin uses the previous matching count minus one to choose the nearest valid page. If the server reports that the page has disappeared, Admin corrects the URL and retries once with the same filters and page size. Page 1 uses the list URL without a page parameter. Only a zero total displays the empty state. A second inconsistent response shows a retryable error.

## Operator workflows

Use Overview to choose a reporting period. Each chart exposes the date or product, numerical value and currency beside its bar. In Categories and Products, search and filter records, choose Create new or Edit, then save. Product prices and fees are integer minor units of the supplied ISO currency. Use stock and publication controls to manage availability. Upload images, reorder previews and save the complete ordered selection. Delivery changes affect checkout quotes and leave historical orders intact.

Open an order to see its stored items, customer, delivery fee and payment state. Confirm an available fulfillment action to apply it. A conflict reloads the order. In Reviews, select a server-permitted moderation action. Store settings accepts only supported payment methods and public contact details. Store pages previews plain text and supports the same slugs used by the customer frontend.

## Proposed API contract

The workspace contains the storefront client and backend plan. Confirm these Admin JSON operations with the backend implementation. Resource paths below are relative to VITE_API_URL.

- POST /auth/login with email and password returns token. GET /me returns roles and display name. POST /auth/logout invalidates the bearer token. Unauthorized credentials or expired sessions return 401, insufficient privileges return 403. Validation errors return detail and violations with propertyPath and message.
- GET /admin/{categories,products,orders,reviews,delivery,content} accepts q, status, page and limit, returning items and total. GET the resource URL plus /{id} for detail. Include canDelete only when permitted. POST creates, PATCH edits, DELETE removes. Return validation or conflict details for referenced category deletion. Field names, data types and operation-specific writable inputs are listed in src/resources.js. Omit category hierarchy until the domain defines it.
- GET /admin/category-options returns all selectable id/name pairs. POST /admin/media takes multipart file and returns id/url for a staged image. On save products accept ordered imageIds. The API validates image content and size, atomically replaces associations, and cleans up abandoned uploads. Published products project to the customer API with category name and ordered image URLs.
- Order lists and details display number (the existing reference). Confirming ship on a packing order triggers the customer tracking email after the change commits.
- Order detail includes number, reference, customerName, customerEmail, items (id, name, quantity, line amount), currency, total, deliveryMethod, deliveryFee, address, paymentStatus, optional tracking, status, version and allowedTransitions. POST /admin/orders/{id}/transitions accepts transition and version. Return 409 when stale. The server enforces transitions and inventory effects. All monetary and address fields are purchase snapshots.
- Reviews include productName, author, rating, comment, status, allowedDecisions and canDelete. POST /admin/reviews/{id}/moderation accepts decision. The server updates public review visibility and rating summaries together.
- Delivery methods define fee, currency, serviceArea and enabled. Confirm area syntax with the store owner. GET /admin/settings returns the editable settings plus availablePaymentMethods (id/name options). PATCH sends enabled IDs and public details only. Content uses slug/title/body/published and feeds GET /content/{slug} for published pages.
- GET /admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD requires the administration capability (ROLE_ADMIN). The inclusive UTC range defaults to the last 30 days including today. All amounts are integer minor units in the selected store currency (tiyin for UZS).
  - Both the summary and each daily series entry report grossRevenue, refundedAmount and netRevenue. Gross counts non-cancelled paid orders on collection, using the final discounted total including delivery. Payme reversals cancel the sale and are excluded. Refunds count only completed records on their completion date, including partial refunds of earlier sales.
  - Net is gross minus completed refunds. It can be negative. A refund-only day appears in the series even without orders. The legacy revenue field aliases netRevenue for older dashboards.
  - The response includes timezone, currency, orders, units, series (date, orders and amounts) and products (id, name, units). Order and unit counts use non-cancelled placements, and product rankings use original quantities. Returns do not alter those counts.
- Payment providers, delivery regions, currency, order transitions, refund policy, content publication rules and reporting timezone require backend/business configuration. Keep provider credentials in backend settings.

## Verification and release

Run npm run check and npm test. Install Chromium with npx playwright install chromium, or point CHROME_BIN at an installed Chrome. Browser tests intercept HTTP requests with deterministic fixtures. CI runs lint, formatting, build and browser tests. Docker Compose uses the frontend template's separate dev and generate services with isolated dependencies and an Admin-specific port/project. Build with docker compose --profile build run --rm generate. Serve dist over HTTPS from the Admin host. Set the URL at build time and retain the previous artifact and compatible API configuration for rollback.

For staging, provision Admin and ordinary test accounts, deploy a compatible API and both frontend artifacts, and verify direct protected calls return 401/403 for unauthorized callers. Create a category and product, change images and unpublish it. Check public catalog and direct product visibility. Moderate a review and inspect the public rating. Change a delivery fee during checkout and require reconfirmation while preserving a past receipt. Compare dashboard totals with known orders including cancellations/refunds. Verify settings and published policies from the storefront. Capture deployment versions and promote the tested bundle. If a release fails, restore the previous bundle against its matching API.

Shared project requirements and implementation plans are preserved in the ecobazar-api repository under docs/project/ and plans/. Copy .env.example to .env.local for local public configuration.

Enable Payme alongside cash under Store settings once the UZS cashier is configured on the server. In Orders → View, compare the provider ID, merchant transaction, tiyin and UTC timestamps against Payme. Refunds must originate in the merchant cabinet before shipment. The order refreshes on reopening.

Use Orders to enter shipment tracking and update it while shipped. Returns opens a status-filtered inspection queue. Approve or reject, then inspect each returned line. Only resellable lines go back into stock. Refunds record payments settled outside Admin. Pending records reserve the balance until completed or failed. Payme settlements require the external reference.

## Staff and audit

Role edits stay in memory per account while you filter or paginate within Staff. Save roles applies only that account's changes. Reverting the selection disables Save. Leaving Staff with unsaved changes prompts for confirmation. Signing out discards all drafts.

In Staff / Roles, search by exact registered email, verify the account holder independently and grant only the roles needed. Catalog covers products, variants, inventory and promotions. Orders covers fulfillment, returns and customer contacts. Finance covers order review, payments, refunds, promotions and audit history. Roles combine. Only super-admins can change roles, configure the shop or access the overview. Clearing all staff roles restores customer-only access. Changes invalidate existing sessions.

Audit log supports actor email or ID, action, entity type and ID, and inclusive UTC dates. Expand Before → After to inspect each change. Sensitive fields are omitted or masked.

## Retrying stock adjustments

If the connection drops, use Retry adjustment in the same dialog. Admin reuses the original Idempotency-Key and displays the current stock after confirmation. Check Movement history before starting a new adjustment if the outcome is uncertain. Cancel closes the dialog without undoing a committed movement.

## Retrying refunds

If confirmation is interrupted, use Retry refund to check the same payment. Review the order ledger before cancelling an uncertain attempt. Cancel clears the draft and does not reverse a committed payment. A pending or completed refund reserves its linked return. Give separate order-only payments with identical amounts and reasons distinct settlement references.
