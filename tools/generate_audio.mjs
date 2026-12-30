// Chạy: GOOGLE_TTS_API_KEY=xxxx node tools/generate_audio.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { WORDS } from '../js/modules.js';

const KEY = process.env.GOOGLE_TTS_API_KEY;
if (!KEY) { console.error('Thiếu biến môi trường GOOGLE_TTS_API_KEY'); process.exit(1); }

const ACTIVITY_FILES = ['data/activities/toan1-bai01.json'];
const OUT_DIR = 'assets/audio';
const VOICE = 'vi-VN-Standard-A';

const texts = new Set(WORDS);
for (const f of ACTIVITY_FILES) {
  const a = JSON.parse(await readFile(f, 'utf8'));
  texts.add(a.feedback.correct);
  texts.add(a.feedback.incorrect);
  texts.add(a.feedback.model_intro);
  for (const it of a.items) {
    texts.add(it.instruction);
    if (it.hint) texts.add(it.hint);
    if (it.model) texts.add(it.model);
  }
}

await mkdir(OUT_DIR, { recursive: true });
let manifest = {};
try { manifest = JSON.parse(await readFile(`${OUT_DIR}/manifest.json`, 'utf8')); } catch {}

for (const text of texts) {
  if (manifest[text]) continue;
  const file = `${OUT_DIR}/${createHash('sha1').update(text).digest('hex').slice(0, 12)}.mp3`;
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: 'vi-VN', name: VOICE },
      audioConfig: { audioEncoding: 'MP3', speakingRate: 0.9 },
    }),
  });
  if (!res.ok) throw new Error(`Lỗi với "${text}": ${await res.text()}`);
  const { audioContent } = await res.json();
  await writeFile(file, Buffer.from(audioContent, 'base64'));
  manifest[text] = file;
  console.log('OK', text);
}

await writeFile(`${OUT_DIR}/manifest.json`, JSON.stringify(manifest, null, 2));
console.log(`Xong: ${Object.keys(manifest).length} file.`);