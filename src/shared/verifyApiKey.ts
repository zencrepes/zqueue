import { timingSafeEqual } from 'node:crypto';

// Verifies the static api key of a sender that cannot sign the request body,
// such as an EventBridge API destination. An empty secret rejects every
// request.
export const verifyApiKey = (
  received: string | undefined,
  secret: string,
): boolean => {
  if (secret === '' || received === undefined || received === '') {
    return false;
  }
  const receivedBuffer = Buffer.from(received, 'utf8');
  const secretBuffer = Buffer.from(secret, 'utf8');
  return (
    receivedBuffer.length === secretBuffer.length &&
    timingSafeEqual(receivedBuffer, secretBuffer)
  );
};
