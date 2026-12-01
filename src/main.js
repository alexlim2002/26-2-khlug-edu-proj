import './style.css';
import { dateKey, parseDay, shiftDay, weekStart, historyStart, weekCount, currentStreak, removeHabit } from './records.js';

const icons = {
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12 4 4L19 6"/>',
  edit: '<path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-3-2-5-3-6 .2 2-1 3-2 3 1-5-3-9-4-10 0 4-2 6-4 9-3 5 0 11 6 11Z"/><path d="M12 22a3 3 0 0 0 3-3c0-2-2-3-3-4-1 2-3 3-3 4a3 3 0 0 0 3 3Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18"/>',
  note: '<path d="M7 3h10a3 3 0 0 1 3 3v8l-6 7H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"/><path d="M14 21v-4a3 3 0 0 1 3-3h3M8 8h8m-8 4h4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const shortDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
const longDate = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
const spanDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' });
const storeKey = 'haru-gyeol-records-v1';
const examples = [
  { id: 'water', name: '물 한 잔 마시기', goal: 7 },
  { id: 'reading', name: '책 10쪽 읽기', goal: 5 },
  { id: 'walking', name: '20분 산책하기', goal: 3 },
];
const frequency = (goal) => goal === 7 ? '매일' : `주 ${goal}회`;

let state = { habits: [], records: {}, notes: {}, dismissedExamples: [] };
let storageIssue = '';
try {
  const saved = localStorage.getItem(storeKey);
  if (saved) state = { ...state, ...JSON.parse(saved) };
} catch { storageIssue = '이 브라우저에서 기존 기록을 불러오지 못했어요.'; }
let filter = '';
let selected = '';
let todayKey = dateKey(new Date());
let memoDay = todayKey;
const memoDrafts = new Map();
let editing = '';
let dialogOpener;

document.querySelector('#app').innerHTML = `
  <a class="skip" href="#main">본문으로 건너뛰기</a>
  <header class="top"><div class="wrap top-inner">
    <a class="brand" href="#main" translate="no"><img src="/mark.svg" width="36" height="36" alt="" />하루하루</a>
    <nav aria-label="페이지 이동"><a href="#today">오늘</a><a href="#history">기록</a></nav>
  </div></header>
  <main id="main" class="wrap">
    <div id="today" class="intro"><div><p class="date" id="now"></p><h1>오늘의 습관</h1><p>오늘 실천한 습관을 하나씩 체크해 보세요.</p></div>
      <button id="new-habit" class="primary" type="button">${icon('plus', 19)} 습관 추가</button></div>
    <p id="notice" class="notice" role="status"></p>
    <div class="overview">
      <section class="progress card" aria-labelledby="progress-title">
        <div class="section-title"><span class="badge badge-leaf" aria-hidden="true">◔</span><h2 id="progress-title">오늘의 고리</h2></div>
        <div class="ring"><svg viewBox="0 0 160 160" aria-hidden="true"><circle class="track" cx="80" cy="80" r="67"/><circle id="arc" cx="80" cy="80" r="67" pathLength="100" transform="rotate(-90 80 80)"/></svg>
          <div id="ring-number" class="ring-number"></div></div>
        <div class="streak"><span class="badge badge-lime">${icon('flame', 18)}</span><div><strong id="streak" aria-live="polite"></strong><p>하루에 하나라도 실천한 날을 세어요.</p></div></div>
      </section>
      <section class="checklist card" aria-labelledby="checklist-title">
        <div class="section-title with-meta"><h2 id="checklist-title">습관 체크</h2><span id="week-period" class="week-period"></span></div>
        <div id="habit-list"></div>
        <span id="habit-status" class="visually-hidden" role="status"></span>
      </section>
      <section class="memo card" aria-labelledby="memo-title">
        <div class="section-title"><span class="badge paper">${icon('note', 18)}</span><h2 id="memo-title">일일메모</h2></div>
        <p id="memo-prompt">오늘 기억하고 싶은 일을 짧게 남겨 보세요.</p>
        <form id="memo-form">
          <label class="visually-hidden" for="memo-text">오늘의 메모</label>
          <textarea id="memo-text" name="memo" maxlength="300" autocomplete="off" aria-describedby="memo-prompt" placeholder="오늘은 어떤 하루였나요?"></textarea>
          <div class="memo-actions"><span id="memo-count"></span><button class="primary" type="submit">메모 저장</button></div>
          <p id="memo-status" role="status"></p>
        </form>
      </section>
    </div>
    <section id="history" class="history card" aria-labelledby="history-title">
      <div class="history-head"><div><div class="section-title"><span class="badge badge-leaf">${icon('calendar', 18)}</span><h2 id="history-title">지난 1년의 기록</h2></div><p>색이 진할수록 그날 실천한 습관이 많아요.</p></div>
        <label class="filter">습관별 보기 <select id="habit-filter" name="habit-filter"></select></label></div>
      <p class="scroll-hint">좌우로 밀어 이전 달을 보거나, 아래에서 날짜를 선택하세요.</p>
      <div id="chart-scroll" class="chart-scroll"><div id="chart" class="chart" aria-label="날짜별 실천 기록. 아래 날짜 입력으로도 기록을 선택할 수 있어요."></div></div>
      <div class="history-meta"><label for="record-date">날짜별 기록 <input id="record-date" name="record-date" type="date" autocomplete="off" /></label><span id="history-summary" class="week-period"></span><div class="legend" aria-label="실천 횟수: 0회에서 4회 이상"></div></div>
      <div id="date-details" hidden></div>
    </section>
    <footer>기록은 이 브라우저에만 저장돼요.</footer>
  </main>
  <dialog id="habit-dialog" aria-labelledby="dialog-title">
    <header class="dialog-head"><h2 id="dialog-title">습관 추가</h2><button type="button" class="icon-button" id="close-dialog" aria-label="닫기">${icon('close')}</button></header>
    <form id="habit-form">
    <label for="habit-name">습관 이름 <span aria-hidden="true">*</span></label><input id="habit-name" name="habit-name" autocomplete="off" required maxlength="60" placeholder="예: 20분 산책하기…" />
    <label for="habit-goal">일주일 목표</label><select id="habit-goal" name="habit-goal">${[7, 6, 5, 4, 3, 2, 1].map((n) => `<option value="${n}">${frequency(n)}${n === 7 ? ' (주 7회)' : ''}</option>`).join('')}</select>
    <p class="form-note">월요일부터 일요일 사이, 원하는 날에 실천하세요. 하루에 한 번만 기록해요.</p>
    <div class="habit-actions"><button id="request-delete" class="delete-link" type="button" hidden>습관 삭제</button><button class="primary save" type="submit">습관 저장</button></div>
    </form>
    <div id="delete-confirm" hidden>
      <p id="delete-description"><strong id="delete-habit-name"></strong> 습관과 이 습관의 모든 실천 기록을 삭제해요. 삭제하면 되돌릴 수 없어요.</p>
      <p id="delete-error" role="status"></p>
      <div class="delete-actions"><button id="cancel-delete" class="secondary" type="button">취소</button><button id="confirm-delete" class="primary danger" type="button">습관 삭제</button></div>
    </div>
  </dialog>`;

const $ = (selector) => document.querySelector(selector);
const dialog = $('#habit-dialog');
const today = () => parseDay(todayKey);

function persist(next) {
  try {
    localStorage.setItem(storeKey, JSON.stringify(next));
    state = next;
    storageIssue = '';
    return true;
  } catch {
    storageIssue = '기록을 저장하지 못했어요. 브라우저의 저장 설정을 확인한 뒤 다시 시도해 주세요.';
    $('#notice').textContent = storageIssue;
    return false;
  }
}

function habitRow(name, goal, count, leading, action) {
  return `<div class="habit-row">${leading}
    <div class="habit-text"><strong>${escapeHtml(name)}</strong><span>${frequency(goal)}</span></div>
    <div class="week-meter"><span><b>${count}</b>/${goal}회${count >= goal ? ' · 달성' : ''}</span><div aria-hidden="true" class="dots">${Array.from({ length: goal }, (_, i) => `<i${i < count ? ' class="filled"' : ''}></i>`).join('')}</div></div>
    ${action}</div>`;
}

function visibleExamples() {
  return examples.filter(({ id }) => !state.dismissedExamples.includes(id));
}

function renderExamples() {
  const visible = visibleExamples();
  if (!visible.length) return '<p class="empty-intro">아직 습관이 없어요. 습관 추가를 눌러 시작해 보세요.</p>';
  return `<p class="empty-intro">예시 습관을 +로 추가하거나 ×로 삭제할 수 있어요.</p>${visible.map(({ id, name, goal }) => habitRow(name, goal, 0,
    `<button type="button" class="icon-button example-dismiss" data-dismiss-example="${id}" aria-label="예시 삭제: ${name}" title="예시 삭제">${icon('close', 17)}</button>`,
    `<button type="button" class="icon-button" data-example="${id}" aria-label="예시: ${name}, ${frequency(goal)} 추가" title="예시 추가">${icon('plus', 17)}</button>`)).join('')}`;
}

function render({ rebuildFilter = false } = {}) {
  $('#now').textContent = longDate.format(today());
  $('#notice').textContent = storageIssue;
  const total = state.habits.length;
  const completed = state.records[todayKey] ?? [];
  $('#arc').style.strokeDasharray = `${total ? completed.length / total * 100 : 0} 100`;
  $('#arc').style.opacity = completed.length ? '1' : '0';
  $('#ring-number').innerHTML = `<p aria-live="polite"><strong>${completed.length}</strong><span> / ${total}</span> <small>완료</small></p>`;
  $('#streak').textContent = `연속 ${currentStreak(state.records, today())}일 실천`;
  const monday = weekStart(today());
  $('#week-period').textContent = `이번 주 ${spanDate.format(monday)}~${spanDate.format(shiftDay(monday, 6))}`;
  $('#habit-list').innerHTML = total ? state.habits.map((habit) => {
    const done = completed.includes(habit.id);
    const count = weekCount(state.records, habit.id, today());
    return habitRow(habit.name, habit.goal, count,
      `<button class="toggle${done ? ' checked' : ''}" id="today-${habit.id}" type="button" data-toggle="${habit.id}" data-day="${todayKey}" aria-pressed="${done}" aria-label="${escapeHtml(habit.name)} 실천">${done ? icon('check', 18) : ''}</button>`,
      `<button type="button" class="icon-button" id="edit-${habit.id}" data-edit="${habit.id}" aria-label="${escapeHtml(habit.name)} 편집">${icon('edit', 17)}</button>`);
  }).join('') : renderExamples();
  if (rebuildFilter) {
    $('#habit-filter').innerHTML = `<option value="">모든 습관</option>${state.habits.map((habit) => `<option value="${habit.id}">${escapeHtml(habit.name)}</option>`).join('')}`;
    $('#habit-filter').value = filter;
  }
  renderHistory();
}

function renderHistory() {
  const chart = $('#chart');
  const start = historyStart(today());
  const min = dateKey(start);
  const scroller = $('#chart-scroll');
  const previousScroll = scroller.scrollLeft;
  const firstDraw = !chart.hasChildNodes();
  const periodChanged = chart.dataset.start !== min || chart.dataset.end !== todayKey;
  $('#record-date').min = min;
  $('#record-date').max = todayKey;
  if (selected && (selected < min || selected > todayKey)) selected = '';
  $('#record-date').value = selected;
  if (firstDraw || periodChanged) {
    const days = ['월', '', '수', '', '금', '', '일'].map((label, i) => `<span class="weekday" style="grid-row:${i + 2}">${label}</span>`);
    const items = [...days];
    const monthLabels = new Map();
    let lastMonth = -1;
    let col = 2;
    for (let day = start; dateKey(day) <= todayKey; day = shiftDay(day, 1)) {
      if (day.getDay() === 1 && day > start) col += 1;
      if (day.getMonth() !== lastMonth && (col === 2 || day.getDate() === 1)) {
        monthLabels.set(col, day.getMonth() + 1);
        lastMonth = day.getMonth();
      }
      const key = dateKey(day);
      items.push(`<button type="button" class="square" tabindex="-1" data-select-day="${key}" style="grid-column:${col};grid-row:${(day.getDay() + 6) % 7 + 2}" data-label="${shortDate.format(day)}"></button>`);
    }
    for (const [column, month] of monthLabels) items.push(`<span class="month" style="grid-column:${column}">${month}월</span>`);
    chart.style.setProperty('--weeks', col - 1);
    chart.dataset.start = min;
    chart.dataset.end = todayKey;
    chart.innerHTML = items.join('');
    scroller.scrollLeft = firstDraw ? scroller.scrollWidth : previousScroll;
  }
  let recorded = 0;
  for (const cell of chart.querySelectorAll('.square')) {
    const key = cell.dataset.selectDay;
    const entries = state.records[key] ?? [];
    const count = filter ? Number(entries.includes(filter)) : entries.length;
    if (count) recorded += 1;
    cell.className = `square level-${count && filter ? 4 : Math.min(count, 4)}${key === todayKey ? ' is-today' : ''}${key === selected ? ' is-selected' : ''}`;
    cell.title = `${cell.dataset.label}: ${count}회 실천`;
    cell.setAttribute('aria-label', cell.title);
    cell.setAttribute('aria-pressed', String(key === selected));
  }
  if (!chart.querySelector('.square[tabindex="0"]')) setChartTabStop(selected || todayKey);
  $('#history-summary').textContent = `실천한 날 ${recorded}일${filter ? ` · 연속 ${currentStreak(state.records, today(), filter)}일` : ''}`;
  const legend = document.querySelector('.legend');
  legend.setAttribute('aria-label', filter ? '선택한 습관: 미실천 또는 실천' : '실천 횟수: 0회에서 4회 이상');
  legend.innerHTML = filter ? '<span>미실천</span><i class="level-0"></i><i class="level-4"></i><span>실천</span>' : `<span>적음</span>${[0, 1, 2, 3, 4].map((n) => `<i class="level-${n}"></i>`).join('')}<span>많음</span>`;
  const details = $('#date-details');
  details.hidden = !selected;
  if (!selected) return;
  const entries = state.records[selected] ?? [];
  const visible = state.habits.filter((habit) => !filter || habit.id === filter);
  const memo = state.notes[selected];
  details.innerHTML = `<h3>${longDate.format(parseDay(selected))} <span>${visible.filter((habit) => entries.includes(habit.id)).length}회 실천</span></h3>${visible.length ? `<div class="past-list">${visible.map((habit) => {
    const done = entries.includes(habit.id);
    return `<button type="button" class="past-toggle${done ? ' checked' : ''}" id="past-${habit.id}" aria-pressed="${done}" data-day="${selected}" data-toggle="${habit.id}"><span class="past-mark">${done ? icon('check', 14) : ''}</span>${escapeHtml(habit.name)}</button>`;
  }).join('')}</div>` : '<p>먼저 습관을 추가하면 이 날짜의 실천을 기록할 수 있어요.</p>'}${memo ? `<div class="history-memo"><h4>일일메모</h4><p>${escapeHtml(memo)}</p></div>` : ''}`;
}

function setChartTabStop(key, focus = false) {
  const next = $(`[data-select-day="${key}"]`);
  if (!next) return;
  const previous = $('.square[tabindex="0"]');
  if (previous) previous.tabIndex = -1;
  next.tabIndex = 0;
  if (focus) next.focus();
}

function openHabit(opener, habit) {
  editing = habit?.id ?? '';
  dialogOpener = opener;
  showHabitEditor();
  $('#habit-name').value = habit?.name ?? '';
  $('#habit-name').setCustomValidity('');
  $('#habit-goal').value = habit?.goal ?? 7;
  dialog.showModal();
  $('#habit-name').focus();
}

function showHabitEditor() {
  $('#dialog-title').textContent = editing ? '습관 편집' : '습관 추가';
  $('#habit-form').hidden = false;
  $('#delete-confirm').hidden = true;
  $('#request-delete').hidden = !editing;
  dialog.removeAttribute('aria-describedby');
}

function cancelDelete() {
  showHabitEditor();
  $('#request-delete').focus();
}

$('#request-delete').addEventListener('click', () => {
  const habit = state.habits.find(({ id }) => id === editing);
  if (!habit) return;
  $('#dialog-title').textContent = '이 습관을 삭제할까요?';
  $('#delete-habit-name').textContent = `‘${habit.name}’`;
  $('#delete-error').textContent = '';
  $('#habit-form').hidden = true;
  $('#delete-confirm').hidden = false;
  dialog.setAttribute('aria-describedby', 'delete-description');
  $('#cancel-delete').focus();
});
$('#cancel-delete').addEventListener('click', cancelDelete);
dialog.addEventListener('cancel', (event) => {
  if ($('#delete-confirm').hidden) return;
  event.preventDefault();
  cancelDelete();
});
$('#confirm-delete').addEventListener('click', () => {
  const index = state.habits.findIndex(({ id }) => id === editing);
  if (index < 0) return;
  const habit = state.habits[index];
  const adjacent = state.habits[index + 1] ?? state.habits[index - 1];
  if (!persist(removeHabit(state, editing))) {
    $('#delete-error').textContent = '습관을 삭제하지 못했어요. 브라우저의 저장 설정을 확인한 뒤 다시 시도해 주세요.';
    return;
  }
  if (filter === editing) filter = '';
  render({ rebuildFilter: true });
  $('#habit-status').textContent = `‘${habit.name}’ 습관을 삭제했어요.`;
  dialogOpener = adjacent ? document.getElementById(`edit-${adjacent.id}`) : $('#new-habit');
  dialog.close();
});

$('#new-habit').addEventListener('click', (event) => openHabit(event.currentTarget));
$('#close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => (dialogOpener?.isConnected ? dialogOpener : $('#new-habit')).focus());
$('#habit-name').addEventListener('input', (event) => event.target.setCustomValidity(''));
$('#habit-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#habit-name');
  const name = input.value.trim();
  if (!name) {
    input.setCustomValidity('습관 이름을 입력해 주세요.');
    input.reportValidity();
    return;
  }
  const goal = Number($('#habit-goal').value);
  const habits = editing ? state.habits.map((habit) => habit.id === editing ? { ...habit, name, goal } : habit) : [...state.habits, { id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, name, goal }];
  if (!persist({ ...state, habits })) {
    dialog.close();
    return;
  }
  render({ rebuildFilter: true });
  if (editing) dialogOpener = $(`#edit-${editing}`);
  dialog.close();
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { example, dismissExample, edit, toggle, day, selectDay } = button.dataset;
  if (dismissExample) {
    const visible = visibleExamples();
    const index = visible.findIndex(({ id }) => id === dismissExample);
    if (index < 0 || !persist({ ...state, dismissedExamples: [...state.dismissedExamples, dismissExample] })) return;
    const adjacent = visible[index + 1] ?? visible[index - 1];
    render();
    $('#habit-status').textContent = `‘${visible[index].name}’ 예시를 삭제했어요.`;
    (adjacent ? $(`[data-dismiss-example="${adjacent.id}"]`) : $('#new-habit')).focus();
  } else if (example) {
    const entry = examples.find(({ id }) => id === example);
    if (entry) openHabit(button, { name: entry.name, goal: entry.goal });
  } else if (edit) {
    openHabit(button, state.habits.find((habit) => habit.id === edit));
  } else if (toggle && day <= todayKey) {
    const entries = state.records[day] ?? [];
    const next = entries.includes(toggle) ? entries.filter((id) => id !== toggle) : [...entries, toggle];
    const records = { ...state.records };
    if (next.length) records[day] = next;
    else delete records[day];
    if (persist({ ...state, records })) {
      render();
      document.getElementById(button.id)?.focus({ preventScroll: true });
    }
  } else if (selectDay) {
    selected = selectDay;
    setChartTabStop(selected);
    renderHistory();
  }
});

$('#chart').addEventListener('keydown', (event) => {
  const offset = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
  if (!offset || !event.target.dataset.selectDay) return;
  event.preventDefault();
  setChartTabStop(dateKey(shiftDay(parseDay(event.target.dataset.selectDay), offset)), true);
});
$('#habit-filter').addEventListener('change', (event) => { filter = event.target.value; renderHistory(); });
$('#record-date').addEventListener('change', (event) => {
  if (!event.target.validity.valid) { event.target.reportValidity(); return; }
  selected = event.target.value;
  renderHistory();
  setChartTabStop(selected || todayKey);
  if (selected) $(`[data-select-day="${selected}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
const memoInput = $('#memo-text');
const memoStatus = $('#memo-status');
function updateMemoCount() {
  $('#memo-count').textContent = `${memoInput.value.length} / ${memoInput.maxLength}자`;
}
function showMemo() {
  memoDay = todayKey;
  memoInput.value = memoDrafts.get(memoDay) ?? state.notes[memoDay] ?? '';
  memoStatus.textContent = '';
  updateMemoCount();
}
memoInput.addEventListener('input', () => {
  memoDrafts.set(memoDay, memoInput.value);
  memoStatus.textContent = '';
  updateMemoCount();
});
$('#memo-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const note = memoInput.value.trim();
  if (!note && !state.notes[memoDay]) {
    memoStatus.textContent = '메모를 입력해 주세요.';
    memoInput.focus();
    return;
  }
  if (!note && !window.confirm('오늘 저장한 메모를 지울까요?')) return;
  const notes = { ...state.notes };
  if (note) notes[memoDay] = note;
  else delete notes[memoDay];
  if (!persist({ ...state, notes })) {
    memoStatus.textContent = storageIssue;
    return;
  }
  memoDrafts.delete(memoDay);
  memoInput.value = note;
  memoStatus.textContent = note ? '저장했어요.' : '빈 메모를 저장해 기록을 지웠어요.';
  $('#notice').textContent = '';
  updateMemoCount();
  if (selected === memoDay) renderHistory();
});
function refreshDay() {
  const key = dateKey(new Date());
  if (todayKey !== key) { todayKey = key; showMemo(); render(); }
}
setInterval(refreshDay, 30_000);
window.addEventListener('focus', refreshDay);
render({ rebuildFilter: true });
showMemo();
