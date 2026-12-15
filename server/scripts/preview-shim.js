// Test stand-in for the Chrome extension APIs, used only with the store mirror in a browser preview.
// It holds a sample fit profile (no real person) and talks to the local agent server directly.
(() => {
  const data = {
    profile: {
      heightCm: 165,
      chestCm: 92,
      waistCm: 76,
      hipsCm: 100,
      insideLegCm: 74,
      usualSizes: 'UK 12 at most high-street brands',
      fit: 'regular',
      skinTone: 'medium',
      undertone: 'warm',
      photo:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    },
  };
  window.chrome = {
    runtime: {
      lastError: null,
      sendMessage(message, callback) {
        if (message.type !== 'api') return callback && callback();
        fetch(`http://localhost:8787/api/${message.path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(message.body || {}),
        })
          .then(async (res) => {
            const body = await res.json().catch(() => ({}));
            callback(res.ok ? { ok: true, data: body } : { ok: false, error: body.error || `Server error ${res.status}` });
          })
          .catch(() => callback({ ok: false, error: 'The agent server is not running. Start it with: npm start' }));
      },
      onMessage: { addListener() {} },
    },
    storage: {
      local: {
        get(keys) {
          const out = {};
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => {
            if (k in data) out[k] = data[k];
          });
          return Promise.resolve(out);
        },
        set(values) {
          Object.assign(data, values);
          return Promise.resolve();
        },
        clear() {
          Object.keys(data).forEach((k) => delete data[k]);
          return Promise.resolve();
        },
      },
      onChanged: { addListener() {} },
    },
  };
})();
