<script setup lang="ts">
import { ref } from "vue";
import { request } from "../../api";
import { useRequestState } from "../../shared/composables/useRequestState";
const props = defineProps<{ filters?: Record<string, string> }>();
const emit = defineEmits(["saved"]);
import type { Schemas } from "../../shared/api/types";
type Preview = Schemas["CatalogImport"];
const preview = ref<Preview>();
const { busy, error, notice, run } = useRequestState();
const format = ref("xlsx");
const picker = ref<HTMLInputElement>();
let upload: { format: string; file: string } | undefined;
function download(template: boolean) {
  run(async () => {
    const query = new URLSearchParams({
      format: format.value,
      ...(template ? { template: "1" } : props.filters),
    });
    const data = await request<Schemas["CatalogFile"]>(
      "/admin/catalog/export?" + query,
    );
    const a = document.createElement("a");
    a.href = "data:application/octet-stream;base64," + data.file;
    a.download = (template ? "template" : "products") + "." + format.value;
    a.click();
  });
}
function select() {
  preview.value = undefined;
  upload = undefined;
  const file = picker.value?.files?.[0];
  if (!file) return;
  run(async () => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !["csv", "xlsx"].includes(ext) || file.size > 562500)
      throw Error("Choose a CSV or XLSX file up to 562 KB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    upload = { format: ext, file: btoa(binary) };
    preview.value = await request<Preview>(
      "/admin/catalog/import",
      "POST",
      upload,
    );
  });
}
function apply() {
  if (!preview.value || preview.value.errors.length || !upload) return;
  const revision = preview.value.revision;
  run(async () => {
    preview.value = undefined;
    if (picker.value) picker.value.value = "";
    const result = await request<Preview>("/admin/catalog/import", "POST", {
      ...upload,
      revision,
    });
    if (!result.applied) {
      preview.value = result;
      return;
    }
    notice.value = "Import complete.";
    emit("saved");
  });
}
</script>
<template>
  <details class="card transfer">
    <summary>{{ $tr("Import and export products") }}</summary>
    <p>
      {{
        $tr(
          "Use category IDs and prices in minor units. New SKUs create drafts. Limit 500 rows.",
        )
      }}
    </p>
    <div class="actions">
      <select
        v-model="format"
        :aria-label="$tr('File format')"
        :disabled="busy"
      >
        <option value="xlsx">Excel (.xlsx)</option>
        <option value="csv">CSV</option>
      </select>
      <button class="secondary" :disabled="busy" @click="download(true)">
        {{ $tr("Download template") }}
      </button>
      <button :disabled="busy || !filters" @click="download(false)">
        {{ $tr("Export filtered products") }}
      </button>
    </div>
    <label
      >{{ $tr("Preview import")
      }}<input
        ref="picker"
        type="file"
        accept=".csv,.xlsx"
        :disabled="busy"
        @change="select"
    /></label>
    <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
    <p v-if="error" role="alert">{{ $tr(error) }}</p>
    <p v-if="notice" role="status">{{ $tr(notice) }}</p>
    <template v-if="preview">
      <ul v-if="preview.errors.length" role="alert">
        <li v-for="item in preview.errors" :key="item.row">
          {{ $tr("Row") }} {{ item.row }} · {{ item.field }}
        </li>
      </ul>
      <div class="actions" v-else>
        <span
          >{{ $tr("New drafts") }} {{ preview.created }} · {{ $tr("Updates") }}
          {{ preview.updated }}</span
        >
        <button @click="apply" :disabled="busy">
          {{ $tr("Confirm import") }}
        </button>
      </div>
    </template>
  </details>
</template>
<style scoped>
.transfer {
  margin-bottom: 1rem;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
input,
select {
  max-width: 100%;
  min-width: 0;
}
label {
  display: grid;
  margin-block: 1rem;
  gap: 0.4rem;
}
ul {
  max-height: 12rem;
  overflow: auto;
}
</style>
