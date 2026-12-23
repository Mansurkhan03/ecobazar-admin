import type { FormState } from "../../resources";
import type { ProductImage, VariantDraft } from "./product.types";
export type ProductPayload = ReturnType<typeof productPayload>;
export function productPayload(
  id: number | null | undefined,
  form: FormState,
  images: ProductImage[],
  variants: VariantDraft[],
) {
  const body = { ...form };
  const imageIds = images.map((i) => i.id);
  if (id != null) delete body.stock;
  const packs = variants.map((v) => ({
    id: v.id,
    isDefault: v.isDefault,
    sku: v.sku?.trim() || undefined,
    label: v.label?.trim() || undefined,
    price: v.isDefault ? undefined : v.price,
    stockQuantity: v.id || v.isDefault ? undefined : v.stockQuantity,
    lowStockThreshold: v.lowStockThreshold === "" ? null : v.lowStockThreshold,
    isActive: v.isActive,
  }));
  return { ...body, imageIds, variants: packs };
}
