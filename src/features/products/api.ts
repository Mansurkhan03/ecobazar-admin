import type { ProductPayload } from "./productPayload";
import { request, itemPath } from "../../api";
import type {
  Variant,
  ProductRecord,
  ProductImage,
  CategoryOption,
  StockResult,
} from "./product.types";
interface Product extends ProductRecord {
  id: number;
  name: string;
  price: number;
  currency: string;
  variants: Variant[];
  images: ProductImage[];
}
export const getProduct = (id: string | number) =>
  request<Product>(itemPath("products", id));
export const getCategories = () =>
  request<CategoryOption[]>("/admin/category-options");
export const saveProduct = (
  id: number | string | null | undefined,
  body: ProductPayload,
) =>
  id != null
    ? request<Product>(itemPath("products", id), "PATCH", body)
    : request<Product>("/admin/products", "POST", body);
export function uploadImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  return request<ProductImage>("/admin/media", "POST", body);
}
export const adjustStock = (id: number, body: unknown, key: string) =>
  request<StockResult>(
    "/admin/variants/" + id + "/adjust-stock",
    "POST",
    body,
    key,
  );
