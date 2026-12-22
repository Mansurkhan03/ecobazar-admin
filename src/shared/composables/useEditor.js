import { ref, computed } from "vue";
import { schemas } from "../../resources";
import { useUnsavedChanges } from "./useUnsavedChanges";
import { useRequestState } from "./useRequestState";
export function useEditor(resource, record, emit, serialize = (form) => form) {
  const { busy, error, run } = useRequestState();
  const violations = ref({});
  const fields = schemas[resource],
    form = ref(
      Object.fromEntries(
        fields.map(([key, , type]) => [
          key,
          type === "zone"
            ? (record[key] ?? null)
            : (record[key] ??
              (type === "checkbox"
                ? false
                : type === "payments"
                  ? []
                  : type === "number"
                    ? 0
                    : "")),
        ]),
      ),
    );
  const payload = () => serialize(form.value);
  const initial = ref(JSON.stringify(payload()));
  const dirty = computed(() => JSON.stringify(payload()) !== initial.value);
  useUnsavedChanges(dirty, busy);
  async function save(write) {
    if (busy.value) return;
    violations.value = {};
    await run(async () => {
      try {
        await write(payload());
      } catch (e) {
        violations.value = e.fields || {};
        throw e;
      }
      initial.value = JSON.stringify(payload());
    });
    if (!error.value) emit("saved");
  }
  return { form, fields, violations, busy, error, run, save };
}
