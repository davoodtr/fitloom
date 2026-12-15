// Passes the panel's requests to the agent server, so the store page never sees the keys.
const DEFAULT_SERVER = 'http://localhost:8787';

async function serverUrl() {
  const { serverUrl: saved } = await chrome.storage.local.get('serverUrl');
  return (saved || DEFAULT_SERVER).replace(/\/$/, '');
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'api') {
    (async () => {
      try {
        const res = await fetch(`${await serverUrl()}/api/${message.path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(message.body || {}),
        });
        const data = await res.json().catch(() => ({}));
        sendResponse(res.ok ? { ok: true, data } : { ok: false, error: data.error || `Server error ${res.status}` });
      } catch {
        sendResponse({ ok: false, error: 'The agent server is not running. Start it with: npm start' });
      }
    })();
    return true; // Keeps the channel open for the async answer.
  }
  if (message.type === 'openOptions') {
    chrome.runtime.openOptionsPage();
  }
  return false;
});

// The toolbar button opens or closes the panel on the current store tab.
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) chrome.tabs.sendMessage(tab.id, { type: 'togglePanel' }).catch(() => {});
});
