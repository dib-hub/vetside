export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Checks the file's first bytes, because a name or type can say anything. */
export async function isUsableImage(file: Blob): Promise<boolean> {
  if (file.size > MAX_FILE_BYTES) return false;
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  return start.startsWith("\x89PNG\r\n\x1a\n") || start.startsWith("\xff\xd8\xff") || /^RIFF[^]{4}WEBP$/.test(start);
}
