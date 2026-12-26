// Web Crypto copies the input synchronously before starting its async digest.
self.onmessage = async ({ data: buffer }: MessageEvent<ArrayBuffer>) => {
  try {
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    self.postMessage({buffer, hash}, {transfer: [buffer]});
  } catch {
    self.postMessage({buffer}, {transfer: [buffer]});
  }
};
export {};
