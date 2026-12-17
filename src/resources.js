// Only these fields may be included in an edit request.
export const schemas = {
  categories: [
    ["name", "Name"],
    ["visible", "Visible", "checkbox"],
  ],
  products: [
    ["name", "Product name"],
    ["categoryId", "Category", "category"],
    ["description", "Description", "textarea"],
    ["price", "Price (minor units)", "number"],
    ["currency", "Currency code"],
    ["stock", "Stock quantity", "number"],
    ["unit", "Sales unit"],
    ["published", "Published", "checkbox"],
  ],
  delivery: [
    ["name", "Delivery method"],
    ["fee", "Fee (minor units)", "number"],
    ["currency", "Currency code"],
    ["serviceArea", "Service area"],
    ["enabled", "Enabled", "checkbox"],
  ],
  content: [
    ["slug", "Storefront page", "slug"],
    ["title", "Page title"],
    ["body", "Page text", "textarea"],
    ["published", "Published", "checkbox"],
  ],
  settings: [
    ["storeName", "Store name"],
    ["contactEmail", "Contact email", "email"],
    ["contactPhone", "Contact phone", "tel"],
    ["paymentMethods", "Enabled payment methods", "payments"],
  ],
};
export const titles = {
  dashboard: "Overview",
  products: "Products",
  "promo-codes": "Promo codes · Promo-kodlar",
  inventory: "Inventory · Ombor",
  categories: "Categories",
  orders: "Orders",
  returns: "Returns",
  reviews: "Reviews",
  delivery: "Delivery methods",
  content: "Store pages",
  settings: "Store settings",
  customers: "Customers",
  "audit-logs": "Audit log · O‘zgarishlar jurnali",
  staff: "Staff / Roles · Xodimlar va rollar",
};
export const filters = {
  returns: ["requested", "approved", "rejected", "received", "completed"],
  products: ["published", "unpublished"],
  categories: ["visible", "hidden"],
  delivery: ["enabled", "disabled"],
  content: ["published", "draft"],
  reviews: ["pending", "approved", "rejected"],
};
