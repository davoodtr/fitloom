// Fit profile: saved only in this browser (chrome.storage.local).
const $ = (id) => document.getElementById(id);
const FIELDS = ['heightCm', 'chestCm', 'waistCm', 'hipsCm', 'insideLegCm', 'usualSizes', 'fit'];
let profile = {};
let photo = '';
let skinTone = '';

function markSwatch() {
  document.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s.dataset.v === skinTone));
}
function refreshDetect() {
  $('detect').disabled = !($('consent').checked && photo);
}

async function load() {
  const saved = await chrome.storage.local.get(['profile', 'serverUrl']);
  profile = saved.profile || {};
  photo = profile.photo || '';
  skinTone = profile.skinTone || '';
  FIELDS.forEach((f) => {
    if (profile[f] != null && profile[f] !== '') $(f).value = profile[f];
  });
  if (photo) $('preview').src = photo;
  markSwatch();
  const undertone = document.querySelector(`input[name="undertone"][value="${profile.undertone || 'not sure'}"]`);
  if (undertone) undertone.checked = true;
  $('serverUrl').value = saved.serverUrl || '';
  refreshDetect();
}

// Shrinks the photo to 1024 px on its long side before it is saved.
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => reject(new Error('This file is not an image.'));
    img.src = URL.createObjectURL(file);
  });
}

$('photo').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  photo = await shrink(file);
  $('preview').src = photo;
  refreshDetect();
});
document.querySelectorAll('.swatch').forEach((swatch) =>
  swatch.addEventListener('click', () => {
    skinTone = swatch.dataset.v;
    markSwatch();
  })
);
$('consent').addEventListener('change', refreshDetect);

$('detect').addEventListener('click', async () => {
  $('detect-note').textContent = 'Looking at your photo...';
  try {
    const server = ($('serverUrl').value.trim() || 'http://localhost:8787').replace(/\/$/, '');
    const res = await fetch(`${server}/api/tone`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ photo, consent: true }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server error');
    skinTone = data.skinTone;
    markSwatch();
    const undertone = document.querySelector(`input[name="undertone"][value="${data.undertone}"]`);
    if (undertone) undertone.checked = true;
    $('detect-note').textContent = `Suggested: ${data.skinTone}, ${data.undertone} undertone. ${data.note || ''} Change it if it looks wrong, then save.`;
  } catch (error) {
    $('detect-note').textContent = `Could not suggest a tone: ${error.message}`;
  }
});

$('save').addEventListener('click', async () => {
  const next = {
    ...profile,
    photo,
    skinTone,
    undertone: document.querySelector('input[name="undertone"]:checked')?.value || 'not sure',
  };
  FIELDS.forEach((f) => {
    const value = $(f).value.trim();
    next[f] = $(f).type === 'number' ? (value ? Number(value) : null) : value;
  });
  await chrome.storage.local.set({ profile: next, serverUrl: $('serverUrl').value.trim() });
  profile = next;
  $('status').textContent = 'Saved. Go back to the store tab.';
});

$('clear').addEventListener('click', async () => {
  if (!confirm('Delete your photo, sizes, skin tone and saved try-on images from this device?')) return;
  await chrome.storage.local.clear();
  location.reload();
});

load();
