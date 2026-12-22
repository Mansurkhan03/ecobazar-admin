<script setup>
defineProps({ violations: Object });
const images = defineModel({ type: Array, required: true });
const emit = defineEmits(["upload", "move"]);
function upload(event) {
  const files = Array.from(event.target.files);
  event.target.value = "";
  emit("upload", files);
}
</script>
<template>
  <section>
    <h3>Product images</h3>
    <ol class="media">
      <li v-for="(image, i) in images" :key="image.id">
        <img :src="image.url" :alt="'Product preview ' + (i + 1)" /><button
          type="button"
          :disabled="!i"
          @click="emit('move', i, -1)"
        >
          Earlier</button
        ><button
          type="button"
          :disabled="i === images.length - 1"
          @click="emit('move', i, 1)"
        >
          Later</button
        ><button type="button" @click="images.splice(i, 1)">Remove</button>
      </li>
    </ol>
    <label
      >Add images<input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        @change="upload"
    /></label>
    <p>
      Replace an image by adding its replacement, moving it into position and
      removing the original before saving.
    </p>
    <small role="alert">{{ violations.imageIds }}</small>
  </section>
</template>
