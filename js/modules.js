import { el } from './dom.js';
import { speak } from './speech.js';

export const WORDS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười'];

const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

function objectRow(item) {
  const { emoji, count, empty_text } = item.visual;
  if (!count) return el('p', { class: 'empty', text: empty_text ?? 'Không có con nào' });
  return el('div', { class: 'objects' }, Array.from({ length: count }, (_, i) =>
    el('button', {
      class: 'obj',
      'aria-label': `Đếm vật thứ ${i + 1}`,
      onclick: (e) => {
        e.currentTarget.classList.add('counted');
        e.currentTarget.dataset.n = i + 1;
        speak(WORDS[i + 1]);
      },
      text: emoji,
    })));
}

function choices(values, onPick, large = false) {
  return el('div', { class: 'choices' }, values.map(v =>
    el('button', { class: large ? 'choice big' : 'choice', onclick: () => onPick(v), text: String(v) })));
}

function seqRow(seq) {
  return el('div', { class: 'seq' }, seq.map(v =>
    v === null ? el('span', { class: 'slot', text: '?' }) : el('span', { class: 'cell', text: String(v) })));
}

const isSingleChoiceCorrect = (item, value) => value === item.answer;

export const MODULES = {
  // Đếm số lượng: chạm từng vật để đếm, rồi chọn số.
  counting: {
    render(item, root, onAnswer) {
      root.append(objectRow(item), choices(item.choices, onAnswer));
    },
    isCorrect: isSingleChoiceCorrect,
  },

  // Nhận diện chữ số: chọn đúng chữ số được yêu cầu.
  recognition: {
    render(item, root, onAnswer) {
      root.append(choices(item.choices, onAnswer, true));
    },
    isCorrect: isSingleChoiceCorrect,
  },

  // Sắp xếp theo thứ tự: chọn số còn thiếu trong dãy.
  sequencing: {
    render(item, root, onAnswer) {
      root.append(seqRow(item.sequence), choices(item.choices, onAnswer, true));
    },
    isCorrect: isSingleChoiceCorrect,
  },

  // Ghép số với nhóm đồ vật: chạm số, rồi chạm nhóm có cùng số lượng.
  matching: {
    render(item, root, onAnswer) {
      const numbers = item.numbers;
      const groups = shuffle(item.groups.map((g, i) => ({ ...g, i })));
      let selected = null;
      const assigned = new Map();   // số -> số lượng của nhóm được chọn
      const usedGroups = new Set();
      const numCol = el('div', { class: 'col' });
      const grpCol = el('div', { class: 'col' });

      const draw = () => {
        numCol.replaceChildren(...numbers.map(n => el('button', {
          class: `card num${selected === n ? ' sel' : ''}${assigned.has(n) ? ' used' : ''}`,
          disabled: assigned.has(n) ? '' : null,
          onclick: () => { selected = n; draw(); },
          text: String(n),
        })));
        grpCol.replaceChildren(...groups.map(g => el('button', {
          class: `card grp${usedGroups.has(g.i) ? ' used' : ''}`,
          disabled: usedGroups.has(g.i) || selected === null ? '' : null,
          onclick: () => {
            assigned.set(selected, g.count);
            usedGroups.add(g.i);
            selected = null;
            if (assigned.size === numbers.length) {
              onAnswer([...assigned].map(([number, count]) => ({ number, count })));
            } else {
              draw();
            }
          },
          text: Array.from({ length: g.count }, () => g.emoji).join(' '),
        })));
      };

      root.append(
        el('p', { class: 'muted', text: 'Chạm một số, rồi chạm nhóm đồ vật có cùng số lượng.' }),
        el('div', { class: 'cols' }, numCol, grpCol));
      draw();
    },
    isCorrect: (item, value) =>
      value.length === item.numbers.length && value.every(p => p.number === p.count),
  },
};