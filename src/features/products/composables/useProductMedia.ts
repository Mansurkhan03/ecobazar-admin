import { ref } from "vue";
import { uploadImage } from "../../../shared/media/api";
import type { ProductRecord } from "../product.types";
export function useProductMedia(record: ProductRecord) {
  const images = ref([...(record.images || [])]);
  async function upload(files: File[]) {
    for (const file of files) images.value.push(await uploadImage(file));
  }
  function move(i: number, step: -1 | 1) {
    const next = images.value.slice();
    [next[i], next[i + step]] = [next[i + step], next[i]];
    images.value = next;
  }
  return { images, upload, move };
}
