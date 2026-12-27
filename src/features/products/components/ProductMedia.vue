<script setup lang="ts">
import "../media.css";
import type { ProductImage } from "../product.types";
defineProps<{ violations: Record<string, string> }>();
const images = defineModel<ProductImage[]>({ required: true });
const emit = defineEmits<{
  upload: [files: File[]];
  move: [index: number, step: -1 | 1];
}>();
function upload(event: Event) {
  if (!(event.target instanceof HTMLInputElement) || !event.target.files)
    return;
  const files = Array.from(event.target.files);
  event.target.value = "";
  emit("upload", files);
}
</script>
<template>
  <section>
    <h3>{{ $tr("Product images") }}</h3>
    <ol class="media">
      <li v-for="(image, i) in images" :key="image.id">
        <img :src="image.url" :alt="'Product preview ' + (i + 1)" /><button
          type="button"
          :disabled="!i"
          @click="emit('move', i, -1)"
        >
          {{ $tr("Earlier") }}</button
        ><button
          type="button"
          :disabled="i === images.length - 1"
          @click="emit('move', i, 1)"
        >
          {{ $tr("Later") }}</button
        ><button type="button" @click="images.splice(i, 1)">
          {{ $tr("Remove") }}
        </button>
      </li>
    </ol>
    <label
      >{{ $tr("Add images")
      }}<input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        @change="upload"
    /></label>
    <p>
      {{
        $tr(
          "Replace an image by adding its replacement, moving it into position and removing the original before saving.",
        )
      }}
    </p>
    <small role="alert">{{ $tr(violations.imageIds) }}</small>
  </section>
</template>
