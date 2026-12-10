// GitHub's projects_v2_item `edited` event sends changes.field_value.from/to
// as an object for single_select and iteration fields, but as a bare string or
// number for text, number and date fields. OpenSearch maps a path as either
// object or concrete value, never both, so a bare value is wrapped into
// { value: "<string>" } before it reaches the index.
const wrapConcreteValue = (value: unknown): unknown =>
  value !== null && value !== undefined && typeof value !== 'object'
    ? { value: String(value) }
    : value;

export const normalizeFieldValueChanges = (
  payload: Record<string, unknown>,
): Record<string, unknown> => {
  const changes = payload.changes;
  if (typeof changes !== 'object' || changes === null) {
    return payload;
  }
  const fieldValue = (changes as Record<string, unknown>).field_value;
  if (typeof fieldValue !== 'object' || fieldValue === null) {
    return payload;
  }
  const fields = fieldValue as Record<string, unknown>;
  const from = wrapConcreteValue(fields.from);
  const to = wrapConcreteValue(fields.to);
  if (from === fields.from && to === fields.to) {
    return payload;
  }
  return {
    ...payload,
    changes: {
      ...(changes as Record<string, unknown>),
      field_value: { ...fields, from, to },
    },
  };
};
