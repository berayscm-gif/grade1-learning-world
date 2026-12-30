// Quy tắc thành thạo. Không phụ thuộc DOM để kiểm thử được bằng Node.
export const STATE_LABEL = {
  not_introduced: 'Chưa làm quen',
  introduced: 'Đã học (phụ huynh xác nhận)',
  practicing: 'Đang luyện tập',
  initial_mastery: 'Thành thạo ban đầu',
  retained: 'Còn nhớ sau thời gian chờ',
  transferred: 'Vận dụng được (chưa triển khai)',
};

const DAY = 24 * 60 * 60 * 1000;
const time = (a) => Date.parse(a.timestamp);

// Mỗi lượt đánh giá: is_correct = đúng ngay lần đầu; independent = không có gợi ý.
export function windowPasses(w, rule) {
  if (w.length !== rule.window) return false;
  const correct = w.filter(a => a.is_correct).length;
  const independent = w.filter(a => a.independent).length;
  return correct >= rule.min_correct && independent >= rule.min_independent;
}

export function knowledgeState(attempts, knowledgeId, rule, introduced = false) {
  const list = attempts
    .filter(a => a.knowledge_id === knowledgeId)
    .sort((a, b) => time(a) - time(b));
  if (list.length === 0) return introduced ? 'introduced' : 'not_introduced';

  let masteredAt = -1;
  for (let end = rule.window; end <= list.length; end++) {
    if (windowPasses(list.slice(end - rule.window, end), rule)) {
      masteredAt = time(list[end - 1]);
      break;
    }
  }
  if (masteredAt < 0) return 'practicing';

  const retained = list.some(a =>
    time(a) >= masteredAt + rule.retained_after_days * DAY && a.is_correct && a.independent);
  return retained ? 'retained' : 'initial_mastery';
}