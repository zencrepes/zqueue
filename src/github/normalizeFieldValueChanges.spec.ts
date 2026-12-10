import { normalizeFieldValueChanges } from './normalizeFieldValueChanges.js';

describe('normalizeFieldValueChanges', () => {
  it('wraps a bare string change into an object', () => {
    const payload = {
      action: 'edited',
      changes: {
        field_value: {
          field_name: 'Notes',
          field_type: 'text',
          from: 'old text',
          to: 'new text',
        },
      },
    };
    const normalized = normalizeFieldValueChanges(payload);
    expect(normalized.changes).toEqual({
      field_value: {
        field_name: 'Notes',
        field_type: 'text',
        from: { value: 'old text' },
        to: { value: 'new text' },
      },
    });
  });

  it('wraps a bare number change as a string', () => {
    const payload = {
      changes: { field_value: { field_type: 'number', from: null, to: 42 } },
    };
    const normalized = normalizeFieldValueChanges(payload);
    expect(normalized.changes).toEqual({
      field_value: { field_type: 'number', from: null, to: { value: '42' } },
    });
  });

  it('leaves object changes untouched', () => {
    const payload = {
      changes: {
        field_value: {
          field_type: 'single_select',
          from: null,
          to: { id: 'abc', name: 'Done', color: 'GREEN' },
        },
      },
    };
    expect(normalizeFieldValueChanges(payload)).toBe(payload);
  });

  it('leaves null and absent changes untouched', () => {
    const cleared = {
      changes: { field_value: { field_type: 'date', from: null, to: null } },
    };
    expect(normalizeFieldValueChanges(cleared)).toBe(cleared);
    const noFieldValue = { changes: { title: { from: 'a', to: 'b' } } };
    expect(normalizeFieldValueChanges(noFieldValue)).toBe(noFieldValue);
    const noChanges = { action: 'created' };
    expect(normalizeFieldValueChanges(noChanges)).toBe(noChanges);
  });

  it('does not mutate the original payload', () => {
    const payload = {
      changes: { field_value: { field_type: 'text', from: null, to: 'x' } },
    };
    normalizeFieldValueChanges(payload);
    expect(payload.changes.field_value.to).toBe('x');
  });
});
