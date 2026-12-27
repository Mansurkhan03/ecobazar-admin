<script setup lang="ts">
import { ref } from "vue";
import { request } from "../../api";
import { useRequestState } from "../../shared/composables/useRequestState";
interface EventRow {
  time: number;
  kind: string;
  id: string;
  release: string;
  client: string;
  status: number;
  ms: number;
  route: string;
}
const events = ref<EventRow[]>([]);
const { run, busy, error } = useRequestState();
function load() {
  run(async () => {
    events.value = (
      await request<{ items: EventRow[] }>("/admin/monitoring")
    ).items;
  });
}
</script>
<template>
  <details
    class="card"
    @toggle="($event.target as HTMLDetailsElement).open && load()"
  >
    <summary>{{ $tr("System events · 15 minutes") }}</summary>
    <button class="secondary" :disabled="busy" @click="load">
      {{ $tr("Reload") }}
    </button>
    <p v-if="error" role="alert">{{ $tr(error) }}</p>
    <p v-else-if="busy" role="status">{{ $tr("Loading…") }}</p>
    <p v-else-if="!events.length">{{ $tr("No recent incidents") }}</p>
    <ol v-else>
      <li v-for="row in events" :key="row.id">
        <strong
          >{{ new Date(row.time * 1000).toLocaleTimeString() }} · {{ row.kind }}
          {{ row.status || "" }} {{ row.ms ? row.ms + " ms" : "" }}</strong
        >
        <div>API {{ row.release }} · {{ row.client }} · {{ row.route }}</div>
        <code>{{ row.id }}</code>
      </li>
    </ol>
  </details>
</template>
<style scoped>
details {
  margin-top: 1rem;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
ol {
  max-height: 24rem;
  overflow: auto;
  padding: 0;
  list-style: none;
}
li {
  border-bottom: 1px solid #ddd;
  padding: 0.75rem 0;
}
</style>
