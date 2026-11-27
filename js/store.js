/* Benefit Notice: browser storage on this device only. Every access is wrapped,
 * because storage can be blocked (private windows, strict settings). The app
 * still works without it; answers just are not remembered. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else (root.BN = root.BN || {}).store = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const PREFIX = 'benefit-notice:v1:';

  function backend() {
    try { return root && root.localStorage ? root.localStorage : null; } catch (e) { return null; }
  }

  function load(key, fallback) {
    try {
      const ls = backend();
      const raw = ls && ls.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  /** Returns false when nothing was saved (storage blocked, missing or full),
   * so the page can tell the person their answers will not be kept. */
  function save(key, value) {
    try { const ls = backend(); if (!ls) return false; ls.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  function clearAll() {
    try {
      const ls = backend();
      if (!ls) return;
      const keys = [];
      for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.indexOf(PREFIX) === 0) keys.push(k); }
      keys.forEach((k) => ls.removeItem(k));
    } catch (e) { /* ignore */ }
  }

  return { load, save, clearAll, PREFIX };
});
