/* Transient, bounded previews. Original assets remain the export/project source. */
(function(root){
  'use strict';

  function createStudioPreviewCache(env = root, options = {}) {
    const MAX_ENTRIES = 24;
    const entries = new Map();
    const queue = [];
    let running = false;
    let generation = 0;
    let worker = null, workerURL = null, workerTask = null, workerSequence = 0, workerDisabled = false;

    function stopWorker(error = new Error('Preview worker cancelled')) {
      const task = workerTask; workerTask = null;
      if (task) { env.clearTimeout(task.timer); task.reject(error); }
      if (worker) { worker.onmessage = worker.onerror = worker.onmessageerror = null; worker.terminate(); worker = null; }
      if (workerURL) { env.URL.revokeObjectURL(workerURL); workerURL = null; }
    }
    function getWorker() {
      if (worker) return worker;
      if (env.STUDIO_PREVIEW_WORKER_SOURCE) {
        workerURL = env.URL.createObjectURL(new env.Blob([env.STUDIO_PREVIEW_WORKER_SOURCE], { type: 'text/javascript' }));
      }
      worker = new env.Worker(workerURL || 'preview-worker.js');
      worker.onmessage = event => {
        const task = workerTask, result = event.data;
        if (!task || result?.id !== task.id) return;
        workerTask = null; env.clearTimeout(task.timer);
        if (result.error || !result.thumbBlob || (task.large && !result.canvasBlob)) task.reject(new Error(result.error || 'Invalid preview worker response'));
        else task.resolve(result);
      };
      worker.onerror = worker.onmessageerror = () => { workerDisabled = true; stopWorker(new Error('Preview worker failed')); };
      return worker;
    }
    async function workerRaster(job, image) {
      if (workerDisabled || !env.Worker || !env.OffscreenCanvas || !env.createImageBitmap) return false;
      let bitmap;
      try {
        bitmap = await env.createImageBitmap(image);
        if (!current(job)) return true;
        const target = getWorker(), id = ++workerSequence;
        const result = await new Promise((resolve, reject) => {
          const timer = env.setTimeout(() => { workerDisabled = true; stopWorker(new Error('Preview worker timed out')); }, options.workerTimeout || 15000);
          workerTask = { id, job, timer, resolve, reject, large: Math.max(job.entry.width, job.entry.height) > 1536 };
          try { target.postMessage({ id, bitmap, width: job.entry.width, height: job.entry.height }, [bitmap]); bitmap = null; }
          catch (error) { stopWorker(error); }
        });
        if (!current(job)) return true;
        if (result.canvasBlob) { const url = env.URL.createObjectURL(result.canvasBlob); job.urls.add(url); job.entry.canvasUrl = url; }
        const url = env.URL.createObjectURL(result.thumbBlob); job.urls.add(url); job.entry.thumbUrl = url;
        return true;
      } catch (error) {
        if (!current(job)) return true;
        workerDisabled = true; stopWorker(error);
        return !current(job);
      } finally { bitmap?.close(); }
    }

    const current = job => !job.cancelled && job.generation === generation && entries.get(job.key) === job;
    const touch = job => { entries.delete(job.key); entries.set(job.key, job); };
    function release(job) {
      job.cancelled = true;
      if (workerTask?.job === job) stopWorker();
      job.image = null;
      const queuedIndex = queue.indexOf(job);
      if (queuedIndex !== -1) queue.splice(queuedIndex, 1);
      for (const url of job.urls) env.URL.revokeObjectURL(url);
      job.urls.clear();
      job.entry.canvasUrl = job.entry.src;
      job.entry.thumbUrl = job.entry.src;
      job.entry.ready = false;
      // Clear/eviction settles queued callers even if a browser decode is pending.
      job.resolve(job.entry);
    }
    function trim() {
      while (entries.size > MAX_ENTRIES) {
        const [key, job] = entries.entries().next().value;
        entries.delete(key);
        release(job);
      }
    }
    function lookup(asset, kind = 'canvas') {
      const job = entries.get(asset.id);
      if (!job || job.entry.src !== asset.src) return asset.src;
      touch(job);
      return kind === 'thumb' || kind === 'library' ? job.entry.thumbUrl : job.entry.canvasUrl;
    }
    function decode(src) {
      return new Promise((resolve, reject) => {
        const image = new env.Image();
        image.decoding = 'async';
        image.onload = async () => {
          image.onload = image.onerror = null;
          try {
            if (image.decode) await image.decode();
            resolve(image);
          } catch (error) { reject(error); }
        };
        image.onerror = () => {
          image.onload = image.onerror = null;
          reject(new Error('Unable to decode preview image'));
        };
        image.src = src;
      });
    }
    async function raster(job, image, edge) {
      const { width, height } = job.entry;
      const scale = Math.min(1, edge / Math.max(width, height));
      const canvas = env.document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      try {
        const context = canvas.getContext('2d', { alpha: true });
        if (!context || !canvas.toBlob) throw new Error('Image previews are unsupported');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85));
        if (!blob && current(job)) blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!current(job)) return job.entry.src;
        if (!blob) throw new Error('Unable to encode preview image');
        const url = env.URL.createObjectURL(blob);
        job.urls.add(url);
        return url;
      } finally {
        // Release backing pixel memory as soon as encoding finishes.
        canvas.width = canvas.height = 0;
      }
    }
    async function run(job) {
      let image = job.image;
      const ownedImage = !image;
      job.image = null;
      try {
        if (!env.document || !env.Image || !env.URL?.createObjectURL || !env.URL?.revokeObjectURL) {
          throw new Error('Image previews are unsupported');
        }
        if (!image) image = await decode(job.entry.src);
        if (!current(job)) return;
        const width = Number(job.entry.width) || image.naturalWidth || image.width;
        const height = Number(job.entry.height) || image.naturalHeight || image.height;
        if (!(width > 0 && height > 0)) throw new Error('Invalid preview image dimensions');
        job.entry.width = width;
        job.entry.height = height;
        if (!await workerRaster(job, image)) {
          if (Math.max(width, height) > 1536) job.entry.canvasUrl = await raster(job, image, 1536);
          if (!current(job)) return;
          job.entry.thumbUrl = await raster(job, image, 256);
        }
        if (!current(job)) return;
        job.entry.ready = true;
        job.resolve(job.entry);
        try { options.onReady?.(job.asset); }
        catch (error) { env.console?.warn?.('Preview ready callback failed', error); }
      } catch (error) {
        if (current(job)) {
          entries.delete(job.key);
          release(job);
          env.console?.warn?.('Image preview unavailable; using original image', error);
        }
      } finally {
        if (ownedImage && image) image.src = '';
      }
    }
    async function drain() {
      if (running) return;
      running = true;
      try {
        while (queue.length) {
          const job = queue.shift();
          if (current(job)) await run(job);
        }
      } finally { running = false; }
    }
    function prepare(asset, decodedImage) {
      const key = asset.id;
      const existing = entries.get(key);
      if (existing && existing.entry.src === asset.src) { touch(existing); return existing.promise; }
      if (existing) { entries.delete(key); release(existing); }
      const entry = {
        id: asset.id, src: asset.src, canvasUrl: asset.src, thumbUrl: asset.src,
        width: asset.width, height: asset.height, ready: false
      };
      const job = { key, entry, asset, generation, urls: new Set(), image: decodedImage, cancelled: false };
      job.promise = new Promise(resolve => { job.resolve = resolve; });
      entries.set(key, job);
      trim();
      queue.push(job);
      void drain();
      return job.promise;
    }
    function clear() {
      generation++;
      stopWorker(); workerDisabled = false;
      for (const job of entries.values()) release(job);
      entries.clear();
      queue.length = 0;
    }
    function prune(liveAssets) {
      if (!liveAssets) { clear(); return; }
      const live = new Map(Array.from(liveAssets, asset => [asset.id, asset.src]));
      for (const [key, job] of entries) {
        if (!live.has(key) || live.get(key) !== job.entry.src) { entries.delete(key); release(job); }
      }
    }
    // Explicit prepares are allowed during busy UI work; the caller schedules them.
    return { lookup, prepare, prune, reset: prune, clear };
  }

  root.createStudioPreviewCache = createStudioPreviewCache;
})(typeof window === 'undefined' ? globalThis : window);
