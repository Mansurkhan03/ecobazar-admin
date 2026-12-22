import { ref } from "vue";
import { uploadImage } from "../api";
export function useProductMedia(record) {
  const images = ref([...(record.images || [])]);
  async function upload(files) {
    for (const file of files) images.value.push(await uploadImage(file));
  }
  function move(i, step) {
    const next = images.value.slice();
    [next[i], next[i + step]] = [next[i + step], next[i]];
    images.value = next;
  }
  return { images, upload, move };
}
