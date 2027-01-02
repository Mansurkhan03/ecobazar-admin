<script setup lang="ts">
import MediaLibrary from "./MediaLibrary.vue";
import { ref } from "vue";
import { ImagePlus, X } from "@lucide/vue";
import type { Media } from "./api";
const props = defineProps<{
  multiple?: boolean;
  image?: Media | null;
  legacy?: string;
  disabled?: boolean;
}>();
const emit = defineEmits<{
  upload: [files: File[]];
  remove: [];
  select: [media: Media];
}>();
const picking = ref(false);
const dragging = ref(false),
  invalid = ref(false);
function receive(files?: FileList | null) {
  dragging.value = false;
  if (!files?.length || props.disabled) return;
  invalid.value = !props.multiple && files.length > 1;
  if (!invalid.value) emit("upload", Array.from(files));
}
function choose(event: Event) {
  const input = event.target as HTMLInputElement;
  receive(input.files);
  input.value = "";
}
</script>
<template>
  <div class="uploader">
    <div class="preview" v-if="image || legacy">
      <img
        v-if="
          image ||
          legacy?.startsWith('https://') ||
          legacy?.startsWith('http://')
        "
        :src="image?.url || legacy"
        :srcset="image?.sources?.webp"
        sizes="128px"
        alt=""
        referrerpolicy="no-referrer"
      />
      <span v-else>{{ legacy }}</span>
      <button
        type="button"
        class="secondary"
        :disabled="disabled"
        @click="emit('remove')"
      >
        <X :size="16" /> {{ $tr("Remove") }}
      </button>
    </div>
    <label
      :class="{ dragging }"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="receive($event.dataTransfer?.files)"
    >
      <ImagePlus :size="24" />{{
        $tr(
          multiple
            ? "Add images"
            : image || legacy
              ? "Replace image"
              : "Upload image",
        )
      }}
      <input
        type="file"
        :aria-label="
          $tr(
            multiple
              ? 'Add images'
              : image || legacy
                ? 'Replace image'
                : 'Upload image',
          )
        "
        accept="image/jpeg,image/png,image/webp"
        :multiple="multiple"
        :disabled="disabled"
        @change="choose"
      />
      <small
        >{{ $tr("Drop files here or click to select") }} · JPEG, PNG, WebP · 5
        MB · 10 MP</small
      >
    </label>
    <button
      type="button"
      class="secondary"
      :aria-expanded="picking"
      :disabled="disabled"
      @click="picking = !picking"
    >
      {{ $tr("Media library") }}
    </button>
    <MediaLibrary
      v-if="picking && !disabled"
      picker
      @select="
        emit('select', $event);
        picking = false;
      "
    />
    <p role="alert" v-if="invalid">{{ $tr("Select one image.") }}</p>
  </div>
</template>
<style scoped>
.uploader {
  min-width: 0;
  margin-block: 12px;
}
.uploader label {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 20px;
  border: 1px dashed var(--accent);
  border-radius: 12px;
  color: var(--accent);
  overflow: hidden;
}
label:hover,
label.dragging,
label:focus-within {
  background: var(--hover);
  outline: 2px solid var(--accent);
}
.uploader input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
small {
  color: var(--muted);
}
.preview,
.preview button {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.preview {
  margin-bottom: 10px;
  overflow-wrap: anywhere;
}
img {
  width: 128px;
  height: 98px;
  object-fit: contain;
  border-radius: 8px;
  background: white;
}
</style>
