let manifest = {};
let enabled = true;
let current = null;

export async function loadAudioManifest() {
  try {
    manifest = await (await fetch('assets/audio/manifest.json')).json();
  } catch {
    manifest = {};
  }
}

export function setSoundEnabled(v) {
  enabled = v;
  if (!v) stopSpeech();
}

export function stopSpeech() {
  current?.pause();
  current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// Ưu tiên file MP3 đã tạo sẵn (giọng Google). Không có file thì dùng giọng máy.
export function speak(text) {
  if (!enabled || !text) return;
  const file = manifest[text];
  if (file) {
    stopSpeech();
    current = new Audio(file);
    current.play().catch(() => fallback(text));
    return;
  }
  fallback(text);
}

function fallback(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'vi-VN';
  u.rate = 0.9;
  speechSynthesis.speak(u);
}