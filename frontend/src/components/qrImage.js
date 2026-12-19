/**
 * Save a QR (data URL) to the device. On touch devices that can share files, this opens the share sheet,
 * where "Lưu hình ảnh" puts it in the photo library; elsewhere the PNG is downloaded.
 * Returns 'shared' | 'downloaded' | 'cancelled'.
 */
export async function saveQrImage(dataUrl, fileName) {
  const name = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], name, { type: 'image/png' });
    // Only phones/tablets: desktop browsers also share files, but there "save" should just download.
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    if (touch && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'shared';
    }
  } catch (e) {
    if (e?.name === 'AbortError') return 'cancelled';
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return 'downloaded';
}

/** Read a QR code from an image file (photo library, screenshot). Resolves to the decoded text, or '' if none found. */
export async function readQrFromFile(file) {
  const [{ default: jsQR }, bitmap] = await Promise.all([import('jsqr'), createImageBitmap(file)]);
  // Try the photo at a workable size first, then smaller: phone photos are large and jsQR is faster on fewer pixels.
  for (const max of [1200, 800, 1600]) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, w, h);
    const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
    if (found?.data) return found.data;
  }
  return '';
}
