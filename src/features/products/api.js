import { request, itemPath } from "../../api";
export const getProduct = (id) => request(itemPath("products", id));
export const getCategories = () => request("/admin/category-options");
export const saveProduct = (id, body) =>
  id != null
    ? request(itemPath("products", id), "PATCH", body)
    : request("/admin/products", "POST", body);
export function uploadImage(file) {
  const body = new FormData();
  body.append("file", file);
  return request("/admin/media", "POST", body);
}
export const adjustStock = (id, body, key) =>
  request("/admin/variants/" + id + "/adjust-stock", "POST", body, key);
