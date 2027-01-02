<script setup lang="ts">
import "../media.css";
import MediaUploader from "../../../shared/media/MediaUploader.vue";
import type { ProductImage } from "../product.types";
defineProps<{ violations: Record<string, string> }>();
const images = defineModel<ProductImage[]>({ required: true });
const emit = defineEmits<{
  upload: [files: File[]];
  move: [index: number, step: -1 | 1];
}>();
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
    <MediaUploader
      multiple
      @select="
        if (images.length < 24 && !images.some((i) => i.id === $event.id))
          images.push($event);
      "
      @upload="emit('upload', $event)"
    />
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
