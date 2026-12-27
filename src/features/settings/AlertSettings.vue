<script setup lang="ts">
import { ref } from "vue";
import { request } from "../../api";
import { useRequestState } from "../../shared/composables/useRequestState";
import type { Schemas } from "../../shared/api/types";
type Settings = Schemas["AlertSettings"];
const settings = ref<Settings>();
const { busy, error, notice, run } = useRequestState();
function load(save = false) {
  run(async () => {
    settings.value = await request<Settings>(
      "/admin/alerts",
      save ? "PATCH" : "GET",
      save ? { topics: settings.value?.topics } : undefined,
    );
    if (save) notice.value = "Changes saved.";
  });
}
function toggle(event: Event) {
  if ((event.target as HTMLDetailsElement).open && !settings.value) load();
}
</script>
<template>
  <details class="card" @toggle="toggle">
    <summary>{{ $tr("Telegram alerts") }}</summary>
    <p v-if="error" role="alert">
      {{ $tr(error) }} <button @click="load()">{{ $tr("Reload") }}</button>
    </p>
    <p v-if="notice" role="status">{{ $tr(notice) }}</p>
    <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
    <template v-if="settings">
      <p v-if="!settings.configured">
        {{
          $tr(
            "Configure the bot, chat and admin URL on the server to enable delivery.",
          )
        }}
      </p>
      <p>
        {{ $tr("Queued") }} {{ settings.pending }} ·
        {{ $tr("Failed deliveries") }} {{ settings.failed }}
      </p>
      <div class="topics">
        <label v-for="topic in settings.available" :key="topic"
          ><input
            type="checkbox"
            v-model="settings.topics"
            :value="topic"
            :disabled="busy"
          />{{ $tr(topic === "low_stock" ? "Low stock" : topic) }}</label
        >
      </div>
      <button :disabled="busy" @click="load(true)">
        {{ $tr("Save alerts") }}
      </button>
    </template>
  </details>
</template>
<style scoped>
details {
  margin-bottom: 1rem;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
.topics {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-block: 1rem;
}
label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
input {
  width: auto;
}
</style>
