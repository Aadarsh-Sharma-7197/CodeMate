export function toUint8Array(blob) {
  if (!blob) return null;
  if (blob instanceof Uint8Array) return blob;
  if (Buffer.isBuffer(blob)) return new Uint8Array(blob);
  if (blob.buffer) return new Uint8Array(blob.buffer);
  return new Uint8Array(blob);
}
