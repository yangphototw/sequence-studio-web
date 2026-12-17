/* Small rendering primitives shared by the DOM editor. */
(function (root) {
  'use strict';

  function createScheduler({ requestFrame, cancelFrame, flush }) {
    let pending = 0;
    let frame = null;
    let flushing = false;

    function schedule() {
      if (pending && frame === null && !flushing) frame = requestFrame(run);
    }

    function run() {
      frame = null;
      const mask = pending;
      pending = 0;
      if (!mask) return;
      flushing = true;
      try {
        flush(mask);
      } finally {
        flushing = false;
        schedule();
      }
    }

    return {
      invalidate(mask) {
        pending |= mask;
        schedule();
      },
      flushNow() {
        if (flushing) return;
        if (frame !== null) cancelFrame(frame);
        frame = null;
        run();
      },
      cancel() {
        if (frame !== null) cancelFrame(frame);
        frame = null;
        pending = 0;
      },
      get pending() { return pending; }
    };
  }

  function itemBounds(item) {
    if (item.clipPolygon?.length) {
      const radians = (item.rotation || 0) * Math.PI / 180, c = Math.cos(radians), s = Math.sin(radians);
      const cx = item.x + item.w / 2, cy = item.y + item.h / 2;
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (const [u,v] of item.clipPolygon) {
        const x = (u-.5)*item.w, y = (v-.5)*item.h, px = cx+x*c-y*s, py = cy+x*s+y*c;
        left = Math.min(left,px);right = Math.max(right,px);top = Math.min(top,py);bottom = Math.max(bottom,py);
      }
      return {left,right,top,bottom};
    }
    const radians = (item.rotation || 0) * Math.PI / 180;
    const c = Math.abs(Math.cos(radians));
    const s = Math.abs(Math.sin(radians));
    const halfWidth = (item.w * c + item.h * s) / 2;
    const halfHeight = (item.w * s + item.h * c) / 2;
    const centerX = item.x + item.w / 2;
    const centerY = item.y + item.h / 2;
    return {
      left: centerX - halfWidth, right: centerX + halfWidth,
      top: centerY - halfHeight, bottom: centerY + halfHeight
    };
  }

  function createSceneIndex({ pageWidth = 1080 } = {}) {
    if (!Number.isFinite(pageWidth) || pageWidth <= 0) throw Error('Invalid page width');
    const assetsById = new Map();
    const itemsById = new Map();
    const recordsById = new Map();
    const buckets = new Map();
    const broadItems = [];
    let defaultHeight = Infinity;

    function rebuild(project) {
      assetsById.clear();
      itemsById.clear();
      recordsById.clear();
      buckets.clear();
      broadItems.length = 0;
      defaultHeight = project.height || Infinity;
      for (const asset of project.assets) assetsById.set(asset.id, asset);
      project.items.forEach((item, order) => {
        const bounds = itemBounds(item);
        const record = { item, order, bounds };
        itemsById.set(item.id, item);
        recordsById.set(item.id, record);
        const first = Math.floor(bounds.left / pageWidth);
        const last = Math.floor(bounds.right / pageWidth);
        // Malformed/extreme geometry cannot cause an unbounded bucket loop.
        if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last < first || last - first > 128) {
          broadItems.push(record);
          return;
        }
        for (let page = first; page <= last; page++) {
          if (!buckets.has(page)) buckets.set(page, []);
          buckets.get(page).push(record);
        }
      });
    }

    function visibleItems(left, right, { selectedId, dragId, top = 0, bottom = defaultHeight } = {}) {
      const candidates = new Set(broadItems);
      const first = Math.floor(left / pageWidth);
      const last = Math.floor(right / pageWidth);
      if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && last >= first && last - first <= 128) {
        for (let page = first; page <= last; page++) {
          for (const record of buckets.get(page) || []) candidates.add(record);
        }
      } else {
        for (const record of recordsById.values()) candidates.add(record);
      }
      for (const id of [selectedId, dragId]) {
        const record = recordsById.get(id);
        if (record) candidates.add(record);
      }
      return [...candidates].filter(({ item, bounds }) =>
        item.id === selectedId || item.id === dragId ||
        (bounds.right > left && bounds.left < right && bounds.bottom > top && bounds.top < bottom)
      ).sort((a, b) => a.order - b.order).map(record => record.item);
    }

    return {
      rebuild, visibleItems, assetsById, itemsById,
      getAsset: id => assetsById.get(id),
      getItem: id => itemsById.get(id)
    };
  }

  const api = { createScheduler, createSceneIndex, itemBounds };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.StudioRenderCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
