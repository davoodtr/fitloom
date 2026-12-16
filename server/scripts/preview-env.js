// Test environment for the store mirror (store-mirror.ts) in a browser preview. It uses the
// chrome.* stand-ins in preview-shim.js for storage and server calls, and has no comparison group.
(() => {
  const profileListeners = [];
  const toggleListeners = [];
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.profile) profileListeners.forEach((fn) => fn());
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'togglePanel') toggleListeners.forEach((fn) => fn());
  });

  let sessionId = sessionStorage.getItem('fitAgentSession');
  if (!sessionId) {
    sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem('fitAgentSession', sessionId);
  }
  const send = (path, body) =>
    new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'api', path, body }, (reply) =>
        resolve(reply || { ok: false, error: chrome.runtime.lastError?.message || 'No answer from the extension.' })
      );
    });

  window.FitAgentEnv = {
    kind: 'extension',
    group: 'agent',
    // Test controls: set window.__FIT_AGENT_CONTROLS__ before this file loads to try a merchant setting.
    controls: window.__FIT_AGENT_CONTROLS__ || {},
    variant: null,
    sessionId,
    api: (path, body) => send(path, { ...body, _shop: location.host, _session: sessionId }),
    get: (key) => chrome.storage.local.get(key).then((o) => o[key]),
    set: (values) => chrome.storage.local.set(values),
    clear: () => chrome.storage.local.clear(),
    onProfileChange: (fn) => profileListeners.push(fn),
    onToggle: (fn) => toggleListeners.push(fn),
    track: (event, props = {}) => {
      send('events', { shop: location.host, session: sessionId, group: 'agent', source: 'extension', event, props, page: location.pathname, ts: Date.now() });
    },
  };
})();
