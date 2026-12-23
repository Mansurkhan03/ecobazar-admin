import type { Schemas } from "../../shared/api/types";
import type { EditorRecord } from "../../resources";
export type Product = Schemas["AdminProduct"];
export type Variant = Schemas["Variant"];
export type ProductImage = Schemas["Media"];
export type CategoryOption = Schemas["Category"];
export type StockResult = Schemas["StockAdjustment"];
export interface ProductRecord extends EditorRecord {
  images?: ProductImage[];
  variants?: Variant[];
}
export type VariantDraft = Omit<
  Partial<Variant>,
  "lowStockThreshold" | "price" | "stockQuantity"
> & {
  lowStockThreshold?: number | "" | null;
  price?: number | "";
  stockQuantity?: number | "";
};
