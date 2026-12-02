import { transformError } from './transformError.js';

const meta = {
  id: 'an-id',
  timestamp: '2026-12-02T12:00:00.000Z',
  version: '2.3.0',
};

describe('transformError', () => {
  it('mirrors the id into the body and carries the metadata', () => {
    const document = transformError(
      { message: 'boom', stack: 'Error: boom\n    at x', context: 'MyService' },
      meta,
    );
    expect(document.id).toBe('an-id');
    expect(document.body).toEqual({
      id: 'an-id',
      timestamp: '2026-12-02T12:00:00.000Z',
      context: 'MyService',
      message: 'boom',
      stack: 'Error: boom\n    at x',
      version: '2.3.0',
    });
  });

  it('omits an absent stack and defaults the context', () => {
    const document = transformError({ message: 'boom' }, meta);
    expect(document.body).not.toHaveProperty('stack');
    expect(document.body.context).toBe('unknown');
  });
});
