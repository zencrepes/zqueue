import { verifyApiKey } from './verifyApiKey.js';

// A made-up secret for these tests only.
const SECRET = 'test-api-key-0123456789';

describe('verifyApiKey', () => {
  it('accepts the configured secret', () => {
    expect(verifyApiKey(SECRET, SECRET)).toBe(true);
  });

  it('rejects another value of the same length', () => {
    expect(verifyApiKey('test-api-key-9876543210', SECRET)).toBe(false);
  });

  it('rejects a value of another length', () => {
    expect(verifyApiKey(`${SECRET}x`, SECRET)).toBe(false);
  });

  it('rejects a missing header', () => {
    expect(verifyApiKey(undefined, SECRET)).toBe(false);
  });

  it('rejects an empty header', () => {
    expect(verifyApiKey('', SECRET)).toBe(false);
  });

  it('rejects everything while the secret is empty, the empty header too', () => {
    expect(verifyApiKey(SECRET, '')).toBe(false);
    expect(verifyApiKey('', '')).toBe(false);
  });
});
