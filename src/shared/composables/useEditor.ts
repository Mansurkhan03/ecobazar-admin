import { ref, computed } from "vue";
import { schemas } from "../../resources";
import { useUnsavedChanges } from "./useUnsavedChanges";
import { useRequestState } from "./useRequestState";
import type { Resource, EditorRecord, FormState, Field } from "../../resources";
import { requestError } from "../requestError";
export function useEditor<T>(
  resource: Resource,
  record: EditorRecord,
  emit: (event: "saved") => void,
  serialize: (form: FormState) => T,
) {
  const { busy, error, run } = useRequestState();
  const violations = ref<Record<string, string>>({});
  const fields: Field[] = schemas[resource],
    form = ref<FormState>(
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
  async function save(write: (payload: T) => Promise<unknown>) {
    if (busy.value) return;
    violations.value = {};
    await run(async () => {
      try {
        await write(payload());
      } catch (e) {
        violations.value = requestError(e).fields ?? {};
        throw e;
      }
      initial.value = JSON.stringify(payload());
    });
    if (!error.value) emit("saved");
  }
  return { form, fields, violations, busy, error, run, save };
}
