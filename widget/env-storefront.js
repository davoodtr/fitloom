// Environment for the store itself: the agent server serves this file, then the shared core,
// as one widget.js. Storage stays in the shopper's browser. 10% of shoppers do not see the agent,
// so the store can compare the two groups.
(() => {
  const CONFIG = window.__FIT_AGENT_CONFIG__ || {};
  const SERVER = String(CONFIG.server || '').replace(/\/$/, '');
  const PREFIX = 'fitAgent:';
  const memory = {};

  const read = (key) => {
    if (key in memory) return memory[key];
    try {
      return JSON.parse(localStorage.getItem(PREFIX + key) || 'null');
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      memory[key] = value; // Large try-on images can exceed browser storage; keep them for this page.
    }
  };

  // A visit (session) ends after 30 minutes without activity.
  function sessionId() {
    const now = Date.now();
    let s = read('session');
    if (!s || now - s.last > 30 * 60 * 1000) s = { id: Math.random().toString(36).slice(2) + now.toString(36), start: now };
    s.last = now;
    write('session', s);
    return s.id;
  }

  // Before the merchant launches, only staff see Fitloom: ?fit_agent=on opens a preview for this tab.
  // A preview counts nothing and tags no cart, so staff visits never enter the store's numbers.
  const force = new URLSearchParams(location.search).get('fit_agent');
  let preview = false;
  if (CONFIG.live === false) {
    try {
      if (force === 'on') sessionStorage.setItem('fitAgentPreview', '1');
      preview = sessionStorage.getItem('fitAgentPreview') === '1';
    } catch {}
    if (!preview) return;
  }

  // Comparison group: decided once per browser. ?fit_agent=on or ?fit_agent=off forces it for demos.
  let group = read('group');
  if (force === 'on') group = 'agent';
  if (force === 'off') group = 'holdout';
  if (group !== 'agent' && group !== 'holdout') {
    group = Math.random() * 100 < Number(CONFIG.holdoutPercent ?? 10) ? 'holdout' : 'agent';
  }
  write('group', group);

  // A visitor is one browser: a random ID that links visits for the store's own analytics.
  // It carries no name, email or fit profile.
  function visitorId() {
    let v = read('visitor');
    if (!v) {
      v = Math.random().toString(36).slice(2) + Date.now().toString(36);
      write('visitor', v);
    }
    return v;
  }

  const sid = sessionId();
  const vid = visitorId();
  const controls = CONFIG.controls || {};
  // Button text test: when the merchant sets a second text, each browser keeps text A or text B.
  let variant = null;
  if (controls.copyTestB) {
    variant = read('variant');
    if (variant !== 'a' && variant !== 'b') variant = Math.random() < 0.5 ? 'a' : 'b';
    write('variant', variant);
  }
  const profileListeners = [];

  window.FitAgentEnv = {
    kind: preview ? 'preview' : 'storefront',
    group: preview ? 'agent' : group,
    controls,
    variant,
    sessionId: sid,
    visitorId: vid,
    api: async (path, body) => {
      try {
        const res = await fetch(`${SERVER}/api/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...body, _shop: location.host, _session: sid }),
        });
        const data = await res.json().catch(() => ({}));
        return res.ok ? { ok: true, data } : { ok: false, error: data.error || `Server error ${res.status}` };
      } catch {
        return { ok: false, error: 'The assistant is not reachable right now.' };
      }
    },
    get: (key) => Promise.resolve(read(key)),
    set: (values) => {
      Object.entries(values).forEach(([k, v]) => write(k, v));
      if ('profile' in values) profileListeners.forEach((fn) => fn());
      return Promise.resolve();
    },
    clear: () => {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(PREFIX) && !/^fitAgent:(group|session|visitor|variant)$/.test(k))
        .forEach((k) => localStorage.removeItem(k));
      Object.keys(memory).forEach((k) => delete memory[k]);
      return Promise.resolve();
    },
    onProfileChange: (fn) => profileListeners.push(fn),
    onToggle: () => {},
    track: (event, props = {}) => {
      if (preview) return;
      const payload = JSON.stringify({ shop: location.host, session: sid, visitor: vid, group, source: 'storefront', event, props, page: location.pathname, ts: Date.now() });
      try {
        if (!navigator.sendBeacon || !navigator.sendBeacon(`${SERVER}/api/events`, new Blob([payload], { type: 'text/plain' }))) {
          fetch(`${SERVER}/api/events`, { method: 'POST', body: payload, keepalive: true }).catch(() => {});
        }
      } catch {}
    },
  };
})();
