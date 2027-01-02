<script setup lang="ts">
import { ref, onMounted } from "vue";
import { request } from "../../api";
import { uploadImage, type Media } from "./api";
defineProps<{ picker?: boolean }>();
defineEmits<{ select: [media: Media] }>();
const items = ref<Media[]>([]),
  page = ref(1),
  total = ref(0),
  busy = ref(false),
  error = ref("");
async function run(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await action();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
async function load(n: number) {
  const data = await request<{ items: Media[]; total: number }>(
    "/admin/media?page=" + n,
  );
  items.value = data.items;
  total.value = data.total;
  page.value = n;
}
onMounted(() => run(() => load(1)));
async function pin(image: Media, inLibrary: boolean) {
  const result = await request<Media>("/admin/media/" + image.id, "PATCH", {
    inLibrary,
  });
  Object.assign(image, result);
}
function upload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file)
    run(async () => {
      const media = await uploadImage(file);
      await pin(media, true);
      await load(1);
    });
}
</script>
<template>
  <section class="library" :aria-busy="busy">
    <template v-if="!picker">
      <label
        >{{ $tr("Upload image")
        }}<input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          :disabled="busy"
          @change="upload"
      /></label>
      <p>{{ $tr("Pinned files stay in the library even when unused.") }}</p>
    </template>
    <p v-if="error" role="alert">{{ $tr(error) }}</p>
    <p v-if="!busy && !items.length && !error">{{ $tr("No images yet") }}</p>
    <div class="tiles">
      <article v-for="image in items" :key="image.id">
        <img
          :src="image.url"
          :srcset="image.sources?.webp"
          sizes="150px"
          loading="lazy"
          alt=""
        />
        <button
          v-if="picker"
          type="button"
          class="secondary"
          @click="$emit('select', image)"
        >
          {{ $tr("Select") }} #{{ image.id }}
        </button>
        <button
          v-else
          type="button"
          :disabled="busy"
          :class="{ secondary: !image.inLibrary }"
          @click="run(() => pin(image, !image.inLibrary))"
        >
          {{ $tr(image.inLibrary ? "Unpin" : "Pin") }} #{{ image.id }}
        </button>
      </article>
    </div>
    <footer v-if="total > 24">
      <button
        type="button"
        :disabled="busy || page === 1"
        @click="run(() => load(page - 1))"
      >
        ← {{ $tr("Previous") }}</button
      >{{ page }} / {{ Math.ceil(total / 24)
      }}<button
        type="button"
        :disabled="busy || page * 24 >= total"
        @click="run(() => load(page + 1))"
      >
        {{ $tr("Next") }} →
      </button>
    </footer>
  </section>
</template>
<style scoped>
.library {
  padding: 12px 0;
  min-width: 0;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(136px, 100%), 1fr));
  gap: 12px;
  margin-block: 14px;
}
article {
  border: 1px solid var(--border-soft);
  border-radius: 14px;
  padding: 8px;
  display: grid;
  gap: 10px;
  background: var(--surface);
  min-width: 0;
}
img {
  width: 100%;
  height: 110px;
  object-fit: contain;
  background: white;
  border-radius: 8px;
}
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
button {
  font-size: 13px;
  padding: 8px;
}
</style>
