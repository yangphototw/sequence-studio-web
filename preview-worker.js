/* Receives transferred pixels only. Original sources remain on the main thread. */
'use strict';
self.onmessage = async event => {
  const { id, bitmap, width, height } = event.data;
  async function raster(edge) {
    const scale = Math.min(1, edge / Math.max(width, height));
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    try {
      const context = canvas.getContext('2d', { alpha: true });
      if (!context) throw new Error('Offscreen canvas unavailable');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      try { return await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 }); }
      catch (_) { return await canvas.convertToBlob({ type: 'image/png' }); }
    } finally { canvas.width = canvas.height = 0; }
  }
  try {
    if (!bitmap || !(width > 0 && height > 0)) throw new Error('Invalid preview pixels');
    const canvasBlob = Math.max(width, height) > 1536 ? await raster(1536) : null;
    const thumbBlob = await raster(256);
    self.postMessage({ id, canvasBlob, thumbBlob });
  } catch (error) { self.postMessage({ id, error: error.message || 'Preview encoding failed' }); }
  finally { bitmap?.close(); }
};
