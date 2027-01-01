import { request } from "../../api";
import type { Schemas } from "../api/types";
export type Media = Schemas["Media"];
export async function uploadImage(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    !file.size ||
    file.size > 5000000
  )
    throw Error("Choose a JPEG, PNG or WebP image up to 5 MB.");
  const body = new FormData();
  body.append("file", file);
  return request<Media>("/admin/media", "POST", body);
}
