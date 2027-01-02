// Only these fields may be included in an edit request.
export type Field = [
  keyof FormState,
  string,
  (
    | "checkbox"
    | "category"
    | "textarea"
    | "number"
    | "zone"
    | "slug"
    | "optional"
    | "currency"
    | "email"
    | "tel"
    | "payments"
  )?,
];
export const schemas = {
  categories: [
    ["name", "Name"],
    ["visible", "Visible", "checkbox"],
    ["slug", "Slug", "optional"],
    ["sortOrder", "Display order", "number"],
    ["isFeatured", "Show on homepage", "checkbox"],
  ],
  products: [
    ["name", "Product name"],
    ["categoryId", "Category", "category"],
    ["description", "Description", "textarea"],
    ["tags", "Tags (comma separated)", "optional"],
    ["price", "Price (minor units)", "number"],
    ["currency", "Currency code"],
    ["stock", "Stock quantity", "number"],
    ["unit", "Sales unit"],
    ["published", "Published", "checkbox"],
  ],
  "delivery-zones": [
    ["name", "Zone name"],
    ["code", "Zone code"],
    ["sortOrder", "Display order", "number"],
    ["isActive", "Active", "checkbox"],
  ],
  delivery: [
    ["name", "Delivery method"],
    ["fee", "Fee (minor units)", "number"],
    ["currency", "Currency code"],
    ["deliveryZoneId", "Delivery zone", "zone"],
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
    ["storeAddress", "Store address", "optional"],
    ["currency", "Store currency", "currency"],
    ["contactEmail", "Contact email", "email"],
    ["contactPhone", "Contact phone", "tel"],
    ["paymentMethods", "Enabled payment methods", "payments"],
  ],
} satisfies Record<string, Field[]>;
export type Resource = keyof typeof schemas;
export interface FormState {
  name?: string;
  visible?: boolean;
  isFeatured?: boolean;
  categoryId?: number | "";
  description?: string;
  tags?: string;
  price?: number | "";
  currency?: string;
  stock?: number | "";
  unit?: string;
  published?: boolean;
  code?: string;
  sortOrder?: number | "";
  isActive?: boolean;
  fee?: number | "";
  deliveryZoneId?: number | null;
  enabled?: boolean;
  slug?: string;
  title?: string;
  body?: string;
  storeName?: string;
  storeAddress?: string;
  contactEmail?: string;
  contactPhone?: string;
  paymentMethods?: string[];
}
export interface EditorRecord extends FormState {
  image?: import("./shared/media/api").Media | null;
  id?: number | null;
  availablePaymentMethods?: { id: string; name: string }[];
}
export interface FieldProps {
  record: EditorRecord;
  fields: Field[];
  violations: Record<string, string>;
  readonlyFields?: string[];
}
export const titles = {
  dashboard: "Overview",
  products: "Products",
  "promo-codes": "Promo codes",
  inventory: "Inventory",
  categories: "Categories",
  orders: "Orders",
  returns: "Returns",
  reviews: "Reviews",
  "delivery-zones": "Delivery zones",
  delivery: "Delivery methods",
  content: "Store pages",
  homepage: "Homepage",
  news: "News",
  testimonials: "Client Testimonials",
  media: "Media library",
  settings: "Store settings",
  customers: "Customers",
  "audit-logs": "Audit log",
  staff: "Staff / Roles",
};
export const filters = {
  returns: ["requested", "approved", "rejected", "received", "completed"],
  products: ["published", "unpublished"],
  categories: ["visible", "hidden"],
  "delivery-zones": ["active", "inactive"],
  delivery: ["enabled", "disabled"],
  content: ["published", "draft"],
  reviews: ["pending", "approved", "rejected"],
};
