import { request, itemPath } from "../../api";
import type { Variant } from "./product.types";
interface Product {
  id: number;
  name: string;
  price: number;
  currency: string;
  variants: Variant[];
  images: { id: number; url: string }[];
}
export const getProduct = (id: string | number) =>
  request<Product>(itemPath("products", id));
export const getCategories = () => request("/admin/category-options");
export const saveProduct = (id: number | string | null, body: unknown) =>
  id != null
    ? request<Product>(itemPath("products", id), "PATCH", body)
    : request<Product>("/admin/products", "POST", body);
export function uploadImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  return request("/admin/media", "POST", body);
}
export const adjustStock = (id: number, body: unknown, key: string) =>
  request("/admin/variants/" + id + "/adjust-stock", "POST", body, key);
