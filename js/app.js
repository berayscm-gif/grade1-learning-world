import { el } from './dom.js';
import { saveAttempt, listAttempts, kvGet, kvSet, exportAll, importAll, clearAll } from './db.js';
import { knowledgeState, STATE_LABEL } from './mastery.js';
import { MODULES } from './modules.js';
import { speak, stopSpeech, setSoundEnabled, loadAudioManifest } from './speech.js';

const CHILD_ID = 'CHILD_01';
const APP_NAME = 'grade1-learning-world';
const screenEl = document.getElementById('screen');
const titleEl = document.getElementById('title');

let curriculum = null;
let activity = null;
let settings = { sessionMinutes: 10, sound: true };
let session = null;
let lastSummary = null;

const hasActivity = (lessonId) => lessonId === activity.lesson_id;
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
const view = (...nodes) => { screenEl.replaceChildren(...nodes.filter(Boolean)); window.scrollTo(0, 0); };

async function boot() {
  const [c, a] = await Promise.all([
    fetch('data/curriculum/toan1.json').then(r => r.json()),
    fetch('data/activities/toan1-bai01.json').then(r => r.json()),
  ]);
  curriculum = c;
  activity = a;
  settings.sessionMinutes = (await kvGet('sessionMinutes')) ?? 10;
  settings.sound = (await kvGet('sound')) ?? true;
  setSoundEnabled(settings.sound);
  await loadAudioManifest();
  navigator.storage?.persist?.();   // yêu cầu không bị xóa dữ liệu tự động
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
}

function route() {
  const [, page, id] = location.hash.split('/');
  if (session && page !== 'session') abandonSession();
  switch (page) {
    case 'lesson': return showLesson(id);
    case 'session': return startSession(id);
    case 'end': return showEnd();
    case 'parent': return showParent();
    default: return showHome();
  }
}

// ---------- Trang chủ và bài học ----------

function showHome() {
  titleEl.textContent = 'Grade 1 Learning World · Toán 1';
  const chapters = [];
  for (const l of curriculum.lessons) {
    let c = chapters.find(x => x.name === l.chapter);
    if (!c) chapters.push(c = { name: l.chapter, lessons: [] });
    c.lessons.push(l);
  }
  view(
    el('h1', { text: 'Toán lớp 1' }),
    el('button', { class: 'btn primary big', text: `Học: ${activity.title}`, onclick: () => go(`#/lesson/${activity.lesson_id}`) }),
    el('button', { class: 'btn big', text: 'Khu vực phụ huynh', onclick: () => go('#/parent') }),
    ...chapters.map(c => el('section', null,
      el('h2', { text: c.name }),
      el('ul', { class: 'lessons' }, c.lessons.map(l => el('li', null,
        el('button', {
          class: 'linkbtn',
          disabled: !hasActivity(l.lesson_id) || null,
          onclick: () => go(`#/lesson/${l.lesson_id}`),
          text: (l.lesson_order ? `Bài ${l.lesson_order}. ` : '') + l.lesson_title
            + (hasActivity(l.lesson_id) ? '' : ' (sắp có)'),
        })))))),
  );
}

function showLesson(id) {
  const l = curriculum.lessons.find(x => x.lesson_id === id);
  if (!l) return go('#/');
  const ready = hasActivity(id);
  view(
    el('h1', { text: l.lesson_order ? `Bài ${l.lesson_order}. ${l.lesson_title}` : l.lesson_title }),
    el('p', { class: 'muted', text: `Toán 1 · tập ${l.semester === 1 ? 1 : 2} · trang ${l.pages} (cần đối chiếu sách in)` }),
    el('p', { text: ready
      ? 'Con sẽ làm vài câu ngắn. Con có thể dừng bất cứ lúc nào.'
      : 'Bài này chưa có hoạt động. Phụ huynh sẽ thêm sau.' }),
    ready ? el('button', { class: 'btn primary big', text: 'Bắt đầu luyện', onclick: () => go(`#/session/${id}`) }) : null,
    el('button', { class: 'btn big', text: 'Quay lại', onclick: () => go('#/') }),
  );
}

// ---------- Phiên luyện tập ----------

function startSession(id) {
  if (!hasActivity(id)) return go('#/');
  if (session) abandonSession();
  session = {
    id: `SESSION_${Date.now()}`,
    lessonId: id,
    items: activity.items.slice(0, activity.session.max_items),
    index: 0,
    cur: null,
    correct: 0,
    done: 0,
    start: Date.now(),
    limitMs: settings.sessionMinutes * 60 * 1000,
    breakShown: false,
    timer: setInterval(tick, 1000),
  };
  renderCurrent();
}

// Thoát giữa chừng: các lượt đã làm đã được lưu, không tính là lỗi.
function abandonSession() {
  clearInterval(session.timer);
  stopSpeech();
  session = null;
}

function endSession() {
  if (!session) return;
  const s = session;
  clearInterval(s.timer);
  stopSpeech();
  lastSummary = {
    done: s.done,
    correct: s.correct,
    total: s.items.length,
    complete: s.index >= s.items.length,
    minutes: Math.round((Date.now() - s.start) / 60000),
  };
  session = null;
  go('#/end');
}

function tick() {
  if (!session) return;
  const elapsed = Date.now() - session.start;
  const label = document.getElementById('elapsed');
  if (label) label.textContent = `Đã học ${Math.floor(elapsed / 60000)} phút`;
  if (!session.breakShown && elapsed >= session.limitMs) {
    session.breakShown = true;
    showBreak();
  }
}

function showBreak() {
  stopSpeech();
  view(
    el('h1', { text: 'Đến giờ nghỉ rồi' }),
    el('p', { text: 'Con đứng dậy, vươn vai hoặc nhảy tại chỗ vài lần nhé.' }),
    el('button', { class: 'btn primary big', text: 'Kết thúc hôm nay', onclick: endSession }),
    el('button', { class: 'btn big', text: 'Làm thêm 5 phút', onclick: () => {
      session.limitMs += 5 * 60 * 1000;
      session.breakShown = false;
      renderCurrent();
    } }),
  );
}

function renderCurrent() {
  if (!session) return;
  if (session.index >= session.items.length) return endSession();

  const s = session;
  const item = s.items[s.index];
  if (!s.cur) s.cur = { tries: 0, hintUsed: false, values: [], done: false, kind: null, msg: null, hint: null, model: null, spoken: false };
  const cur = s.cur;

  const root = el('div', { class: 'module' });
  if (!cur.done) MODULES[item.module].render(item, root, (v) => handleAnswer(s, item, v));

  const feedback = cur.msg
    ? el('div', { class: `feedback ${cur.kind}`, role: 'status' },
        el('p', { text: cur.msg }),
        cur.hint ? el('p', { class: 'hint', text: `Gợi ý: ${cur.hint}` }) : null,
        cur.model ? el('p', { text: cur.model }) : null)
    : null;

  const next = cur.done
    ? el('button', { class: 'btn primary big', text: s.index + 1 < s.items.length ? 'Tiếp' : 'Xem kết quả', onclick: nextItem })
    : null;

  view(
    el('div', { class: 'topbar-session' },
      el('button', { class: 'btn ghost', text: 'Dừng', onclick: endSession }),
      el('span', { class: 'progress', text: `Câu ${s.index + 1}/${s.items.length}` }),
      el('span', { id: 'elapsed', class: 'muted' })),
    el('div', { class: 'instruction' },
      el('span', { text: item.instruction }),
      el('button', { class: 'sound', 'aria-label': 'Nghe lại', text: '🔊', onclick: () => speak(item.instruction) })),
    root,
    feedback,
    next,
  );

  if (!cur.spoken) {
    cur.spoken = true;
    speak(item.instruction);
  }
  tick();
}

async function handleAnswer(s, item, value) {
  if (session !== s || !s.cur || s.cur.done) return;
  const cur = s.cur;
  const mod = MODULES[item.module];
  cur.tries++;
  cur.values.push(value);

  if (mod.isCorrect(item, value)) {
    cur.done = true;
    cur.kind = 'ok';
    cur.msg = activity.feedback.correct;
    await record(s, item, true);
    renderCurrent();
    speak(activity.feedback.correct);
  } else if (cur.tries === 1) {
    cur.hintUsed = true;
    cur.kind = 'retry';
    cur.msg = activity.feedback.incorrect;
    cur.hint = item.hint;
    renderCurrent();
    speak(item.hint);
  } else {
    cur.done = true;
    cur.kind = 'model';
    cur.msg = activity.feedback.model_intro;
    cur.model = item.model;
    await record(s, item, false);
    renderCurrent();
    speak(item.model);
  }
}

// Mỗi câu ghi đúng một bản ghi khi kết thúc câu đó.
async function record(s, item, correct) {
  const cur = s.cur;
  await saveAttempt({
    attempt_id: `ATT_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    child_id: CHILD_ID,
    lesson_id: activity.lesson_id,
    knowledge_id: item.knowledge_id,
    activity_id: activity.activity_id,
    item_id: item.item_id,
    timestamp: new Date().toISOString(),
    is_correct: correct && cur.tries === 1,
    attempt_count: cur.tries,
    hint_used: cur.hintUsed,
    independent: correct && !cur.hintUsed,
    answers: cur.values,
    difficulty: item.difficulty ?? 1,
    response_type: item.module,
    session_id: s.id,
  });
  s.done++;
  if (correct && cur.tries === 1) s.correct++;
}

function nextItem() {
  if (!session) return;
  session.index++;
  session.cur = null;
  renderCurrent();
}

// ---------- Kết thúc ----------

function showEnd() {
  const s = lastSummary;
  if (!s) return go('#/');
  view(
    el('h1', { text: 'Hôm nay mình đã hoàn thành phần luyện tập này.' }),
    el('p', { text: `Con đã trả lời ${s.done}/${s.total} câu, trong đó ${s.correct} câu làm đúng ngay.` }),
    el('p', { text: s.complete ? 'Con đã làm hết các câu hôm nay.' : 'Con có thể luyện tiếp vào lần sau.' }),
    el('p', { class: 'muted', text: `Thời gian khoảng ${Math.max(1, s.minutes)} phút.` }),
    el('h2', { text: 'Việc làm ngoài màn hình' }),
    el('p', { text: activity.offline_tasks[0] }),
    el('button', { class: 'btn primary big', text: 'Về trang chính', onclick: () => go('#/') }),
  );
}

// ---------- Khu vực phụ huynh ----------

function showParent() {
  const a = 3 + Math.floor(Math.random() * 6);
  const b = 2 + Math.floor(Math.random() * 6);
  const ans = window.prompt(`Dành cho phụ huynh. Nhập kết quả của ${a} + ${b}:`);
  if (Number(ans) !== a + b) return go('#/');
  return renderParent();
}

async function setLessonIntroduced(id, introduced) {
  const map = (await kvGet('lessonStatus')) ?? {};
  if (introduced) map[id] = 'introduced';
  else delete map[id];
  await kvSet('lessonStatus', map);
}

async function renderParent() {
  titleEl.textContent = 'Khu vực phụ huynh';
  const all = await listAttempts();
  const mine = all.filter(x => x.child_id === CHILD_ID && x.lesson_id === activity.lesson_id);
  const statusMap = (await kvGet('lessonStatus')) ?? {};
  const introduced = statusMap[activity.lesson_id] === 'introduced';
  const rule = activity.mastery_rule;

  const rows = activity.knowledge.map(k => {
    const list = mine.filter(x => x.knowledge_id === k.id);
    const st = knowledgeState(mine, k.id, rule, introduced);
    return el('tr', null,
      el('td', { text: k.name }),
      el('td', { text: STATE_LABEL[st] }),
      el('td', { text: list.length
        ? `${list.length} lượt · đúng ngay ${list.filter(x => x.is_correct).length} · có gợi ý ${list.filter(x => x.hint_used).length}`
        : 'Chưa có dữ liệu' }));
  });

  const lessonChecks = curriculum.lessons.map(l => {
    const cb = el('input', {
      type: 'checkbox',
      onchange: (e) => setLessonIntroduced(l.lesson_id, e.target.checked),
    });
    cb.checked = statusMap[l.lesson_id] === 'introduced';
    return el('label', { class: 'row' }, cb,
      el('span', { text: (l.lesson_order ? `Bài ${l.lesson_order}. ` : '') + l.lesson_title }));
  });

  const select = el('select', { onchange: async (e) => {
    settings.sessionMinutes = Number(e.target.value);
    await kvSet('sessionMinutes', settings.sessionMinutes);
  } }, [5, 7, 10].map(m => el('option', { value: m, text: `${m} phút` })));
  select.value = String(settings.sessionMinutes);

  const soundBox = el('input', { type: 'checkbox', onchange: async (e) => {
    settings.sound = e.target.checked;
    setSoundEnabled(settings.sound);
    await kvSet('sound', settings.sound);
  } });
  soundBox.checked = settings.sound;

  const fileInput = el('input', { type: 'file', accept: 'application/json', onchange: async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== APP_NAME || !Array.isArray(data.attempts)) throw new Error('Tệp không đúng định dạng.');
      if (!window.confirm('Nhập sẽ gộp với dữ liệu hiện có. Tiếp tục?')) return;
      await importAll(data);
      window.alert('Đã nhập dữ liệu.');
      renderParent();
    } catch (err) {
      window.alert(`Không nhập được: ${err.message}`);
    }
  } });

  view(
    el('h1', { text: 'Phụ huynh' }),
    el('h2', { text: `Tiến độ: ${activity.title}` }),
    el('p', { class: 'muted', text: 'Chỉ hiển thị dữ liệu đã đo được. Chưa có lượt làm thì không ghi 0%.' }),
    el('table', null, el('tr', null, el('th', { text: 'Kiến thức' }), el('th', { text: 'Trạng thái' }), el('th', { text: 'Dữ liệu' })), ...rows),
    el('h2', { text: 'Trạng thái bài học' }),
    el('p', { class: 'muted', text: 'Bài chỉ được coi là đã học khi phụ huynh tick. Mở bài không có nghĩa là đã học.' }),
    ...lessonChecks,
    el('h2', { text: 'Cài đặt' }),
    el('label', { class: 'row' }, el('span', { text: 'Thời gian mỗi phiên:' }), select),
    el('label', { class: 'row' }, soundBox, el('span', { text: 'Bật âm thanh' })),
    el('h2', { text: 'Dữ liệu' }),
    el('button', { class: 'btn', text: 'Xuất sao lưu (JSON)', onclick: async () => {
      const data = await exportAll();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = el('a', { href: url, download: `grade1-sao-luu-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } }),
    el('label', { class: 'row' }, el('span', { text: 'Nhập sao lưu:' }), fileInput),
    el('button', { class: 'btn', text: 'Xóa toàn bộ dữ liệu trên máy này', onclick: async () => {
      if (window.confirm('Xóa toàn bộ lịch sử học trên máy này?') && window.prompt('Gõ XOA để xác nhận') === 'XOA') {
        await clearAll();
        settings = { sessionMinutes: 10, sound: true };
        setSoundEnabled(true);
        renderParent();
      }
    } }),
    el('button', { class: 'btn big', text: 'Về trang chính', onclick: () => go('#/') }),
  );
}

boot();