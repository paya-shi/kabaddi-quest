(() => {
  'use strict';

  const STORAGE_KEY = 'kabaddi-quest-v1';
  const TYPES = ['代表練習', '有志練', '大会', '筋トレ', '技術練習', '戦術分析', '休養'];
  const CONDITIONS = ['元気', '普通', '疲れている', '痛みあり'];
  const ROUTINE_DEFAULTS = {
    strengthA: { title: '自宅筋トレ A', description: '下半身と体幹のベースづくり', category: '筋トレ', exercises: [
      { name: 'スクワット', reps: '12回', sets: 2, description: '足幅は肩幅。膝とつま先の向きをそろえる。' },
      { name: 'リバースランジ', reps: '左右8回', sets: 2, description: '一歩後ろに引き、前足で床を押して戻る。' },
      { name: 'ヒップリフト', reps: '15回', sets: 2, description: '仰向けでお尻を持ち上げ、腰を反らしすぎない。' },
      { name: 'プランク', reps: '30秒', sets: 2, description: '頭からかかとまでをまっすぐ保つ。' }
    ] },
    strengthB: { title: '自宅筋トレ B', description: '押す力と片脚の安定性', category: '筋トレ', exercises: [
      { name: '腕立て伏せ', reps: '8回', sets: 2, description: '体を一直線に保ち、無理のない深さで行う。' },
      { name: 'スプリットスクワット', reps: '左右8回', sets: 2, description: '前後に脚を開き、真下へゆっくり腰を下ろす。' },
      { name: 'カーフレイズ', reps: '15回', sets: 2, description: '壁に手を添え、かかとをゆっくり上げ下げする。' },
      { name: 'デッドバグ', reps: '左右8回', sets: 2, description: '腰を床につけたまま、対角の手足を伸ばす。' }
    ] },
    quick: { title: 'お守り 3分メニュー', description: '短い時間で体を動かす軽めのメニュー', category: '筋トレ', exercises: [
      { name: 'スクワット', reps: '10回', sets: 1, description: '無理のない範囲で丁寧に。' },
      { name: '腕立て伏せ', reps: '5回', sets: 1, description: '膝つきでもOK。痛みがあれば中止。' },
      { name: 'プランク', reps: '20秒', sets: 1, description: '呼吸を止めずに姿勢を保つ。' }
    ] }
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const todayKey = () => {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${part.year}-${part.month}-${part.day}`;
  };
  const parseKey = (key) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day, 12));
  };
  const dateKey = (date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  const shiftKey = (key, days) => { const date = parseKey(key); date.setUTCDate(date.getUTCDate() + days); return dateKey(date); };
  const mondayOf = (key) => shiftKey(key, -((parseKey(key).getUTCDay() + 6) % 7));
  const formatDate = (key, options = { month: 'long', day: 'numeric', weekday: 'short' }) => new Intl.DateTimeFormat('ja-JP', { ...options, timeZone: 'UTC' }).format(parseKey(key));
  const validClock = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  const eventTimeLabel = (event) => event.time ? `${event.time}${event.endTime ? `〜${event.endTime}` : ''}` : '時間未設定';
  const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const makeId = () => globalThis.crypto?.randomUUID?.() || `evt-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  function validEvent(event) {
    return event && typeof event === 'object' && typeof event.id === 'string' && event.id.length > 0 &&
      TYPES.includes(event.type) && typeof event.title === 'string' && event.title.trim().length > 0 && event.title.length <= 60 &&
      /^\d{4}-\d{2}-\d{2}$/.test(event.date) && dateKey(parseKey(event.date)) === event.date &&
      (!event.time || validClock(event.time)) && (event.endTime === undefined || typeof event.endTime === 'string') &&
      (!event.endTime || (validClock(event.endTime) && Boolean(event.time) && event.endTime >= event.time)) &&
      ['planned', 'completed'].includes(event.status) && typeof event.note === 'string' && event.note.length <= 500 &&
      (!event.condition || CONDITIONS.includes(event.condition)) && typeof event.pain === 'boolean' && typeof event.xpGranted === 'boolean';
  }

  function validRoutines(routines) {
    return routines && typeof routines === 'object' && Object.keys(routines).length === Object.keys(ROUTINE_DEFAULTS).length && Object.keys(ROUTINE_DEFAULTS).every((key) => {
      const routine = routines[key];
      return routine && typeof routine.title === 'string' && Array.isArray(routine.exercises) && routine.exercises.length <= 30 &&
        routine.exercises.every((exercise) => exercise && typeof exercise.name === 'string' && exercise.name.trim() && exercise.name.length <= 50 &&
          typeof exercise.reps === 'string' && exercise.reps.length <= 30 && Number.isInteger(exercise.sets) && exercise.sets >= 1 && exercise.sets <= 10 &&
          typeof exercise.description === 'string' && exercise.description.length <= 180);
    });
  }

  function validateData(value) {
    if (!value || value.version !== 1 || !Array.isArray(value.events) || !Number.isInteger(value.xp) || value.xp < 0 || !validRoutines(value.routines)) return false;
    if (!value.events.every(validEvent)) return false;
    const ids = value.events.map((event) => event.id);
    return new Set(ids).size === ids.length && (!value.busyModes || typeof value.busyModes === 'object');
  }

  function loadData() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { version: 1, events: [], xp: 0, routines: clone(ROUTINE_DEFAULTS), busyModes: {} };
      const parsed = JSON.parse(saved);
      if (validateData(parsed)) return parsed;
    } catch (error) {
      console.warn('KABADDI QUEST: 保存データを読み込めませんでした。', error);
    }
    return { version: 1, events: [], xp: 0, routines: clone(ROUTINE_DEFAULTS), busyModes: {} };
  }

  let state = loadData();
  let selectedDate = todayKey();
  let visibleMonth = parseKey(selectedDate);
  let bulkSelectionMode = false;
  let selectedBulkDates = new Set();
  let bulkIncludedDates = new Set();
  let activeView = 'home';
  let activeRoutine = 'strengthA';
  let workoutChecks = {};
  let toastTimer;

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { showToast('保存できません。空き容量とブラウザー設定を確認してください'); }
  }

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
  }

  function getEvent(id) { return state.events.find((event) => event.id === id); }
  function eventsOn(key) { return state.events.filter((event) => event.date === key).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')); }
  function xpFor(event) { return event.type === '大会' ? 50 : ['代表練習', '有志練'].includes(event.type) ? 30 : event.type === '休養' ? 0 : 20; }
  function completeEvent(event, details = {}) {
    const wasCompleted = event.status === 'completed';
    event.status = 'completed';
    event.condition = details.condition || event.condition || '';
    event.pain = Boolean(details.pain ?? event.pain);
    if (details.note !== undefined) event.note = details.note;
    if (!wasCompleted && !event.xpGranted) {
      event.xpGranted = true;
      state.xp += xpFor(event);
    }
    save();
  }

  function renderHome() {
    const today = todayKey();
    $('#today-date').textContent = formatDate(today, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    $('#today-label').textContent = today === selectedDate ? 'TODAY' : 'TODAY';
    const todayEvents = eventsOn(today);
    const next = todayEvents.find((event) => event.status === 'planned');
    const painToday = todayEvents.some((event) => event.pain || event.condition === '痛みあり');
    const workouts = todayEvents.filter((event) => event.type === '筋トレ' && event.status === 'planned');
    let hero;
    if (next) {
      hero = `<div class="surface hero"><div class="hero-top"><div><p class="hero-label">今日の予定 · ${next.type}</p><h2 class="hero-title">${escapeHtml(next.title)}</h2><p class="hero-time">${escapeHtml(eventTimeLabel(next))}${next.note ? ` · ${escapeHtml(next.note)}` : ''}</p></div><span class="status-mark">予定あり</span></div>${painToday ? '<div class="training-warning">痛みの記録があります。無理をせず、休養を優先してください。</div>' : ''}<button class="primary-button" data-action="start-event" data-id="${escapeHtml(next.id)}" type="button">開始する <span aria-hidden="true">→</span></button></div>`;
    } else {
      hero = `<div class="surface hero"><div class="hero-top"><div><p class="hero-label">${todayEvents.length ? '今日の予定は完了' : '予定を決めるのは、あとからでも大丈夫'}</p><h2 class="hero-title">${todayEvents.length ? '今日もおつかれさま' : '今日の予定なし'}</h2><p class="hero-time">${todayEvents.length ? '自分のペースで積み重ねよう。' : '短いメニューから始められます。'}</p></div><span class="status-mark">${todayEvents.length ? '記録済み' : 'READY'}</span></div>${painToday ? '<div class="training-warning">痛みの記録があります。トレーニングより休養を優先してください。</div>' : ''}<button class="primary-button" data-action="${painToday ? 'add-rest' : 'start-quick'}" type="button">${painToday ? '休養を記録' : 'トレーニング開始'} <span aria-hidden="true">→</span></button></div>`;
    }
    const weekStart = mondayOf(today);
    const weekEvents = state.events.filter((event) => event.date >= weekStart && event.date <= shiftKey(weekStart, 6) && event.status === 'completed');
    const metrics = [['筋トレ', weekEvents.filter((event) => event.type === '筋トレ').length, 2], ['カバディ', weekEvents.filter((event) => ['代表練習', '有志練', '大会'].includes(event.type)).length, 2], ['戦術分析', weekEvents.filter((event) => event.type === '戦術分析').length, 1]];
    const level = Math.floor(state.xp / 100) + 1;
    const levelProgress = state.xp % 100;
    const tournament = state.events.filter((event) => event.type === '大会' && event.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    $('#home-content').innerHTML = `${hero}<div class="home-grid"><section class="section"><div class="section-heading"><h2>今週の記録</h2><p class="section-caption">月〜日 · 完了回数 / 目安</p></div><div class="stats-grid">${metrics.map(([label, count, target]) => `<div class="stat"><span class="stat-value">${count}<small class="stat-target"> / ${target}</small></span><span class="stat-label">${label}</span></div>`).join('')}</div></section><section class="section"><div class="section-heading"><h2>継続レベル</h2><p class="section-caption">競技力ではなく、続けた記録</p></div><div class="surface xp-panel"><div class="xp-heading"><span class="level">LEVEL ${level}</span><span class="xp-value">${state.xp} XP · 次まで ${100 - levelProgress} XP</span></div><div class="progress-track"><div class="progress-fill" style="width:${levelProgress}%"></div></div></div></section>${tournament ? `<section class="section"><div class="section-heading"><h2>次の大会</h2></div><div class="surface tournament-panel"><p><strong>${escapeHtml(tournament.title)}</strong><br><span class="section-caption">${formatDate(tournament.date, { year: 'numeric', month: 'long', day: 'numeric' })}</span></p><span class="tournament-days">${Math.max(0, Math.round((parseKey(tournament.date) - parseKey(today)) / 86400000))}<small> 日</small></span></div></section>` : ''}</div>`;
  }

  function renderCalendar() {
    const year = visibleMonth.getUTCFullYear();
    const month = visibleMonth.getUTCMonth();
    $('#month-label').textContent = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(visibleMonth);
    const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const start = new Date(Date.UTC(year, month, 1 - firstWeekday));
    const labels = ['日', '月', '火', '水', '木', '金', '土'];
    let html = labels.map((day) => `<span class="weekday">${day}</span>`).join('');
    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + index);
      const key = dateKey(date);
      const bulkSelected = selectedBulkDates.has(key);
      const classes = ['day-cell', date.getUTCMonth() !== month ? 'muted' : '', key === todayKey() ? 'today' : '', key === selectedDate ? 'selected' : '', bulkSelected ? 'bulk-selected' : '', eventsOn(key).length ? 'has-events' : ''].filter(Boolean).join(' ');
      html += `<button class="${classes}" type="button" data-date="${key}" aria-label="${formatDate(key, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}${eventsOn(key).length ? `、予定${eventsOn(key).length}件` : ''}${bulkSelected ? '、一括登録の選択日' : ''}" aria-pressed="${bulkSelectionMode ? bulkSelected : key === selectedDate}">${date.getUTCDate()}</button>`;
    }
    $('#calendar-grid').innerHTML = html;
    $('#calendar-grid').classList.toggle('bulk-select-mode', bulkSelectionMode);
    $('#bulk-selection').hidden = !bulkSelectionMode;
    $('#bulk-mode').textContent = bulkSelectionMode ? '選択を終了' : 'まとめて登録';
    $('#bulk-mode').setAttribute('aria-pressed', String(bulkSelectionMode));
    $('#add-event').hidden = bulkSelectionMode;
    $('#bulk-selection-label').textContent = `${selectedBulkDates.size}日選択中${selectedBulkDates.size ? ` · ${[...selectedBulkDates].sort().map((key) => formatDate(key, { month: 'numeric', day: 'numeric' })).join('、')}` : ''}`;
    $('#bulk-confirm').disabled = selectedBulkDates.size === 0;
    $('#selected-date-heading').textContent = formatDate(selectedDate, { month: 'long', day: 'numeric', weekday: 'long' });
    const dayEvents = eventsOn(selectedDate);
    $('#day-events').innerHTML = dayEvents.length ? dayEvents.map(eventCard).join('') : '<div class="empty-state">この日の予定はありません</div>';
  }

  function eventCard(event) {
    const timeLabel = event.time ? `${escapeHtml(event.time)}${event.endTime ? `〜${escapeHtml(event.endTime)}` : ''} · ` : '';
    return `<article class="event-card"><span class="event-stripe" aria-hidden="true"></span><div class="event-body"><div class="event-title-row"><strong>${escapeHtml(event.title)}</strong><span class="event-tag">${escapeHtml(event.type)}</span></div><p class="event-meta">${timeLabel}${event.status === 'completed' ? '実施済み' : '予定'}${event.condition ? ` · ${escapeHtml(event.condition)}` : ''}${event.pain ? ' · 痛みあり' : ''}</p>${event.note ? `<p class="event-note">${escapeHtml(event.note)}</p>` : ''}</div><div class="event-actions">${event.status === 'completed' ? '<span class="done-label">完了</span>' : `<button class="mini-button" type="button" data-action="complete-event" data-id="${escapeHtml(event.id)}" aria-label="${escapeHtml(event.title)}を完了">✓</button>`}<button class="mini-button" type="button" data-action="edit-event" data-id="${escapeHtml(event.id)}" aria-label="${escapeHtml(event.title)}を編集">✎</button><button class="mini-button" type="button" data-action="delete-event" data-id="${escapeHtml(event.id)}" aria-label="${escapeHtml(event.title)}を削除">×</button></div></article>`;
  }

  function bulkConflicts(date, type, time, endTime) {
    return state.events.filter((event) => {
      if (event.date !== date || event.type !== type) return false;
      if (!time || !event.time) return !time && !event.time;
      const newEnd = endTime || time;
      const oldEnd = event.endTime || event.time;
      return time === event.time || (time < oldEnd && event.time < newEnd);
    });
  }

  function renderBulkReview() {
    const form = $('#bulk-form');
    const type = form.elements.type.value;
    const time = form.elements.time.value;
    const endTime = form.elements.endTime.value;
    const dates = [...selectedBulkDates].sort();
    let conflictDates = 0;
    let includedCount = 0;
    $('#bulk-review-list').innerHTML = dates.map((date) => {
      const conflicts = bulkConflicts(date, type, time, endTime);
      const hasConflict = conflicts.length > 0;
      const included = !hasConflict || bulkIncludedDates.has(date);
      if (hasConflict) conflictDates += 1;
      if (included) includedCount += 1;
      return `<div class="bulk-review-row${hasConflict ? ' duplicate' : ''}"><span class="bulk-date">${formatDate(date, { year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' })}</span>${hasConflict ? `<label class="bulk-include"><input type="checkbox" data-bulk-date="${date}" ${included ? 'checked' : ''}>同種・時間帯の予定あり (${conflicts.length}件) · 追加する</label>` : '<strong>追加</strong>'}</div>`;
    }).join('');
    $('#bulk-review-summary').textContent = `${dates.length}日選択 · ${includedCount}件を登録${conflictDates ? ` · 重複${conflictDates}日（初期状態では除外）` : ''}`;
    $('#bulk-submit').disabled = includedCount === 0;
  }

  function openBulkDialog() {
    if (!selectedBulkDates.size) { showToast('先にカレンダーから日付を選択してください'); return; }
    const form = $('#bulk-form');
    form.reset();
    form.elements.type.value = '代表練習';
    form.elements.title.value = '代表練習';
    bulkIncludedDates.clear();
    renderBulkReview();
    $('#bulk-dialog').showModal();
  }

  function registerBulkEvents(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const type = String(values.get('type'));
    const title = String(values.get('title')).trim();
    const time = String(values.get('time') || '');
    const endTime = String(values.get('endTime') || '');
    const note = String(values.get('note') || '').trim();
    if (endTime && !time) { showToast('終了時刻を入力する場合は開始時刻も入力してください'); return; }
    if (time && endTime && endTime < time) { showToast('終了時刻は開始時刻以降を指定してください'); return; }
    const dates = [...selectedBulkDates].sort();
    const toAdd = dates.filter((date) => !bulkConflicts(date, type, time, endTime).length || bulkIncludedDates.has(date));
    if (!toAdd.length) { showToast('追加する日付を選び直してください'); return; }
    const additions = toAdd.map((date) => ({ id: makeId(), type, title, date, time, endTime, status: 'planned', note, condition: '', pain: false, xpGranted: false }));
    if (!title || !additions.every(validEvent)) { showToast('入力内容を確認してください'); return; }
    state.events.push(...additions);
    selectedDate = additions[0].date;
    visibleMonth = parseKey(selectedDate);
    save();
    $('#bulk-dialog').close();
    bulkSelectionMode = false;
    selectedBulkDates.clear();
    bulkIncludedDates.clear();
    render();
    showToast(`${additions.length}件の予定を登録しました`);
  }

  function renderPlanner() {
    const nextMonday = shiftKey(mondayOf(todayKey()), 7);
    const weekStart = mondayOf($('#planner-week')?.value || nextMonday);
    const weekEnd = shiftKey(weekStart, 6);
    const busy = $('#busy-mode')?.value || state.busyModes[weekStart] || '普通';
    const days = Array.from({ length: 7 }, (_, index) => shiftKey(weekStart, index));
    const suggestions = makeSuggestions(days, busy);
    const options = ['なし', '筋トレA', '筋トレB', '戦術分析'];
    $('#planner-content').innerHTML = `<div class="planner-controls"><label>計画する週<input id="planner-week" type="date" value="${escapeHtml(weekStart)}"></label><label>今週の忙しさ<select id="busy-mode"><option${busy === '余裕あり' ? ' selected' : ''}>余裕あり</option><option${busy === '普通' ? ' selected' : ''}>普通</option><option${busy === '忙しい' ? ' selected' : ''}>忙しい</option></select></label></div><p class="section-caption">週の月曜日を選択。代表練習・大会は先にカレンダーへ登録してください。</p><div class="planner-notice">提案は仮予定です。代表練習・大会の前日は筋トレを避け、既存の予定は変更しません。</div><div class="planner-week-title"><h2>${formatDate(weekStart, { month: 'long', day: 'numeric' })} 〜 ${formatDate(weekEnd, { month: 'long', day: 'numeric' })}</h2><span class="section-caption">未保存の提案</span></div><div class="planner-days">${days.map((key) => {
      const existing = eventsOn(key);
      const committed = existing.filter((event) => ['代表練習', '有志練', '大会', '筋トレ', '技術練習', '戦術分析'].includes(event.type));
      const hasStrength = committed.some((event) => event.type === '筋トレ');
      const choices = hasStrength ? ['なし'] : options;
      const current = suggestions[key] || 'なし';
      const conflict = committed.some((event) => ['代表練習', '有志練', '大会'].includes(event.type));
      return `<label class="planner-day"><span class="planner-day-label">${formatDate(key, { weekday: 'short' })}<small>${formatDate(key, { month: 'numeric', day: 'numeric' })}</small></span><span><select data-plan-date="${key}" ${hasStrength ? 'disabled' : ''}>${choices.map((choice) => `<option${current === choice ? ' selected' : ''}>${choice}</option>`).join('')}</select><small class="section-caption">${committed.map((event) => escapeHtml(event.title)).join(' · ') || (conflict ? '予定あり' : '')}</small></span></label>`;
    }).join('')}</div><button class="primary-button planner-save" id="save-plan" type="button">選んだ仮予定を保存</button>`;
  }

  function makeSuggestions(days, busy) {
    const suggestions = Object.fromEntries(days.map((day) => [day, 'なし']));
    const blocked = new Set();
    days.forEach((day, index) => {
      const events = eventsOn(day);
      if (events.some((event) => ['代表練習', '有志練', '大会', '休養'].includes(event.type))) blocked.add(day);
      if (events.some((event) => ['代表練習', '有志練', '大会'].includes(event.type)) && index > 0) blocked.add(days[index - 1]);
      if (events.some((event) => ['筋トレ', '技術練習', '戦術分析'].includes(event.type))) blocked.add(day);
    });
    const slots = busy === '忙しい' ? 1 : busy === '余裕あり' ? 3 : 2;
    const free = days.filter((day) => !blocked.has(day));
    const strengthSlots = free.slice(0, slots);
    strengthSlots.forEach((day, index) => { suggestions[day] = index % 2 === 0 ? '筋トレA' : '筋トレB'; });
    const tacticsDay = free.find((day) => suggestions[day] === 'なし');
    if (tacticsDay) suggestions[tacticsDay] = '戦術分析';
    return suggestions;
  }

  function renderTraining() {
    const routine = state.routines[activeRoutine];
    const painToday = state.events.some((event) => event.date === todayKey() && (event.pain || event.condition === '痛みあり'));
    const tabs = Object.entries(state.routines).map(([key, item]) => `<button class="routine-tab${key === activeRoutine ? ' active' : ''}" type="button" data-routine="${key}">${escapeHtml(item.title.replace('自宅筋トレ ', '筋トレ '))}</button>`).join('');
    const checks = workoutChecks[activeRoutine] || {};
    $('#training-content').innerHTML = `${painToday ? '<div class="training-warning">痛みの記録があるため、今日は筋トレをおすすめしません。休養するか、痛みが落ち着いてから再開してください。</div>' : ''}<div class="routine-tabs">${tabs}</div><div class="surface routine-intro"><h2>${escapeHtml(routine.title)}</h2><p>${escapeHtml(routine.description)}</p></div><div class="exercise-list">${routine.exercises.map((exercise, index) => `<article class="exercise"><div class="exercise-top"><strong class="exercise-name">${escapeHtml(exercise.name)}</strong></div><div class="exercise-sets">${Array.from({ length: exercise.sets }, (_, setIndex) => `<label class="set-check"><input class="exercise-check" type="checkbox" data-exercise-check="${index}-${setIndex}" aria-label="${escapeHtml(exercise.name)} ${setIndex + 1}セット目" ${checks[`${index}-${setIndex}`] ? 'checked' : ''}>${setIndex + 1}セット目</label>`).join('')}</div><p class="exercise-detail">${escapeHtml(exercise.reps)} × ${exercise.sets}セット · ${escapeHtml(exercise.description)}</p><div class="exercise-edit"><input data-exercise-field="name" data-index="${index}" aria-label="種目名" value="${escapeHtml(exercise.name)}" maxlength="50"><input data-exercise-field="reps" data-index="${index}" aria-label="回数" value="${escapeHtml(exercise.reps)}" maxlength="30"><input data-exercise-field="sets" data-index="${index}" aria-label="セット数" type="number" min="1" max="10" value="${exercise.sets}"><button type="button" data-action="remove-exercise" data-index="${index}" aria-label="種目を削除">×</button></div></article>`).join('')}</div><div class="workout-actions"><button class="secondary-button" id="add-exercise" type="button">＋ 種目追加</button><button class="primary-button" id="finish-workout" type="button">メニュー完了</button></div><p class="section-caption" style="margin-top:10px">種目名・回数・セット数はその場で編集できます。</p>`;
  }

  function renderRecords() {
    const completed = state.events.filter((event) => event.status === 'completed').sort((a, b) => b.date.localeCompare(a.date));
    $('#records-content').innerHTML = `<div class="surface record-summary"><span>これまでの継続記録<br><small class="section-caption">実際の競技力を示す指標ではありません</small></span><strong>${state.xp} XP</strong></div><section class="section"><div class="section-heading"><h2>バックアップ</h2></div><p class="section-caption">予定・実施記録・メニューをJSONで保存、または復元します。</p><div class="record-controls"><button class="secondary-button" id="export-data" type="button">JSONを書き出す</button><label class="import-label">JSONを読み込む<input id="import-data" type="file" accept="application/json,.json"></label></div></section><section class="section"><div class="section-heading"><h2>実施履歴</h2><span class="section-caption">${completed.length} 件</span></div><div class="history-list">${completed.length ? completed.slice(0, 30).map((event) => `<div class="history-row"><span>${escapeHtml(event.title)} · ${escapeHtml(event.type)}</span><span>${formatDate(event.date, { month: 'numeric', day: 'numeric' })}</span></div>`).join('') : '<div class="empty-state">完了した練習はまだありません</div>'}</div></section>`;
  }

  function render() {
    renderHome();
    if (activeView === 'calendar') renderCalendar();
    if (activeView === 'planner') renderPlanner();
    if (activeView === 'training') renderTraining();
    if (activeView === 'records') renderRecords();
  }

  function navigate(view) {
    activeView = view;
    $$('.view').forEach((section) => {
      const active = section.id === `view-${view}`;
      section.classList.toggle('active', active);
      section.hidden = !active;
    });
    $$('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
    render();
    $('#main-content').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openEventDialog(event = null, date = selectedDate) {
    const dialog = $('#event-dialog');
    const form = $('#event-form');
    form.reset();
    form.elements.id.value = event?.id || '';
    form.elements.type.value = event?.type || '代表練習';
    form.elements.title.value = event?.title || '';
    form.elements.date.value = event?.date || date;
    form.elements.time.value = event?.time || '';
    form.elements.endTime.value = event?.endTime || '';
    form.elements.status.value = event?.status || 'planned';
    form.elements.condition.value = event?.condition || '';
    form.elements.pain.checked = Boolean(event?.pain);
    form.elements.note.value = event?.note || '';
    $('#event-dialog-title').textContent = event ? '予定を編集' : '予定を追加';
    dialog.showModal();
  }

  function promptCompletion(event) {
    const form = $('#completion-form');
    form.reset();
    form.elements.eventId.value = event.id;
    form.elements.condition.value = '普通';
    $('#completion-title').textContent = event.title;
    $('#completion-dialog').showModal();
  }

  function startWorkout(routineKey = 'strengthA', eventId = '') {
    if (state.events.some((event) => event.date === todayKey() && (event.pain || event.condition === '痛みあり'))) {
      showToast('痛みの記録があります。今日は休養を優先してください');
      return;
    }
    activeRoutine = routineKey;
    workoutChecks = {};
    navigate('training');
    if (eventId) sessionStorage.setItem('kq-active-event', eventId);
    else sessionStorage.removeItem('kq-active-event');
  }

  function finishWorkout() {
    const routine = state.routines[activeRoutine];
    const checks = workoutChecks[activeRoutine] || {};
    const allSetsChecked = routine.exercises.every((exercise, exerciseIndex) =>
      Array.from({ length: exercise.sets }, (_, setIndex) => checks[`${exerciseIndex}-${setIndex}`]).every(Boolean));
    if (routine.exercises.length && !allSetsChecked) {
      showToast('種目を確認し、終わったらメニュー完了を押してください');
      return;
    }
    const eventId = sessionStorage.getItem('kq-active-event');
    const event = eventId && getEvent(eventId);
    if (event && event.date === todayKey()) {
      promptCompletion(event);
      return;
    }
    const created = { id: makeId(), type: '筋トレ', title: routine.title, date: todayKey(), time: '', status: 'planned', note: '', condition: '', pain: false, xpGranted: false };
    state.events.push(created);
    sessionStorage.removeItem('kq-active-event');
    promptCompletion(created);
  }

  function savePlan() {
    const weekStart = $('#planner-week').value;
    if (!weekStart) { showToast('週の月曜日を選んでください'); return; }
    state.busyModes[weekStart] = $('#busy-mode').value;
    let added = 0;
    $$('[data-plan-date]').forEach((select) => {
      const value = select.value;
      if (value === 'なし') return;
      const date = select.dataset.planDate;
      const occupied = eventsOn(date).some((event) => ['筋トレ', '代表練習', '有志練', '大会', '技術練習', '戦術分析', '休養'].includes(event.type));
      if (occupied) return;
      const isTactics = value === '戦術分析';
      state.events.push({ id: makeId(), type: isTactics ? value : '筋トレ', title: isTactics ? '戦術分析' : `自宅${value}`, date, time: '', status: 'planned', note: '週間計画の提案', condition: '', pain: false, xpGranted: false });
      added += 1;
    });
    save();
    render();
    showToast(added ? `${added}件の仮予定を保存しました` : '追加できる予定はありませんでした');
  }

  async function downloadData() {
    const filename = `kabaddi-quest-${todayKey()}.json`;
    const contents = JSON.stringify(state, null, 2);
    const file = new File([contents], filename, { type: 'application/json' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'KABADDI QUEST バックアップ' });
        showToast('バックアップを共有しました');
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    const blob = new Blob([contents], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try { parsed = JSON.parse(String(reader.result)); }
      catch { showToast('JSONを読み取れませんでした'); return; }
      if (!validateData(parsed)) { showToast('データ形式が正しくありません。現在のデータは変更していません'); return; }
      if (!window.confirm('現在の予定・記録をすべて読み込んだデータで置き換えます。続けますか？')) return;
      state = parsed;
      save();
      render();
      showToast('データを復元しました');
    };
    reader.onerror = () => showToast('ファイルを読み込めませんでした');
    reader.readAsText(file);
  }

  document.addEventListener('click', (event) => {
    const brandHome = event.target.closest('#brand-home');
    if (brandHome) { event.preventDefault(); navigate('home'); return; }
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.view) { navigate(target.dataset.view); return; }
    if (target.hasAttribute('data-close-dialog')) { target.closest('dialog').close(); return; }
    if (target.id === 'backup-shortcut') { navigate('records'); return; }
    if (target.id === 'bulk-mode') {
      bulkSelectionMode = !bulkSelectionMode;
      if (!bulkSelectionMode) { selectedBulkDates.clear(); bulkIncludedDates.clear(); }
      renderCalendar(); return;
    }
    if (target.id === 'bulk-clear') { selectedBulkDates.clear(); renderCalendar(); return; }
    if (target.id === 'bulk-confirm') { openBulkDialog(); return; }
    if (target.id === 'month-prev' || target.id === 'month-next') {
      visibleMonth.setUTCMonth(visibleMonth.getUTCMonth() + (target.id === 'month-prev' ? -1 : 1), 1);
      renderCalendar(); return;
    }
    if (target.id === 'month-today') { selectedDate = todayKey(); visibleMonth = parseKey(selectedDate); renderCalendar(); return; }
    if (target.dataset.date) {
      if (bulkSelectionMode) {
        if (selectedBulkDates.has(target.dataset.date)) selectedBulkDates.delete(target.dataset.date);
        else selectedBulkDates.add(target.dataset.date);
      } else selectedDate = target.dataset.date;
      renderCalendar(); return;
    }
    if (target.id === 'add-event') { openEventDialog(null, selectedDate); return; }
    if (target.id === 'save-plan') { savePlan(); return; }
    if (target.id === 'finish-workout') { finishWorkout(); return; }
    if (target.id === 'add-exercise') {
      state.routines[activeRoutine].exercises.push({ name: '新しい種目', reps: '8回', sets: 2, description: '' });
      save(); renderTraining(); return;
    }
    if (target.dataset.routine) { activeRoutine = target.dataset.routine; renderTraining(); return; }
    if (target.dataset.action === 'remove-exercise') {
      state.routines[activeRoutine].exercises.splice(Number(target.dataset.index), 1);
      save(); renderTraining(); return;
    }
    if (target.dataset.action === 'edit-event') { openEventDialog(getEvent(target.dataset.id)); return; }
    if (target.dataset.action === 'delete-event') {
      const item = getEvent(target.dataset.id);
      if (!item || !window.confirm(`「${item.title}」を削除しますか？`)) return;
      state.events = state.events.filter((entry) => entry.id !== item.id);
      save(); render(); showToast('予定を削除しました'); return;
    }
    if (target.dataset.action === 'complete-event') { const item = getEvent(target.dataset.id); if (item) promptCompletion(item); return; }
    if (target.dataset.action === 'start-event') {
      const item = getEvent(target.dataset.id);
      if (!item) return;
      if (item.type === '筋トレ') { const key = item.title.includes('B') ? 'strengthB' : item.title.includes('お守り') ? 'quick' : 'strengthA'; startWorkout(key, item.id); }
      else promptCompletion(item);
      return;
    }
    if (target.dataset.action === 'start-quick') { startWorkout('quick'); return; }
    if (target.dataset.action === 'add-rest') { openEventDialog(null, todayKey()); $('#event-form').elements.type.value = '休養'; $('#event-form').elements.title.value = '休養'; return; }
    if (target.id === 'export-data') { downloadData(); }
  });

  document.addEventListener('change', (event) => {
    const target = event.target;
    if (target.matches('[data-bulk-date]')) {
      if (target.checked) bulkIncludedDates.add(target.dataset.bulkDate);
      else bulkIncludedDates.delete(target.dataset.bulkDate);
      renderBulkReview(); return;
    }
    if (target.form?.id === 'bulk-form' && ['type', 'time', 'endTime'].includes(target.name)) { renderBulkReview(); return; }
    if (target.matches('[data-exercise-check]')) {
      workoutChecks[activeRoutine] ||= {};
      workoutChecks[activeRoutine][target.dataset.exerciseCheck] = target.checked;
      return;
    }
    if (target.matches('[data-exercise-field]')) {
      const exercise = state.routines[activeRoutine].exercises[Number(target.dataset.index)];
      if (!exercise) return;
      const field = target.dataset.exerciseField;
      if (field === 'sets') {
        const sets = Number(target.value);
        if (!Number.isInteger(sets) || sets < 1 || sets > 10) { target.value = exercise.sets; showToast('セット数は1〜10で入力してください'); return; }
        exercise.sets = sets;
      } else {
        const value = target.value.trim();
        if (!value) { target.value = exercise[field]; showToast('空欄にはできません'); return; }
        exercise[field] = value;
      }
      save();
      return;
    }
    if (target.id === 'planner-week' || target.id === 'busy-mode') { renderPlanner(); return; }
    if (target.id === 'import-data' && target.files?.[0]) { importData(target.files[0]); target.value = ''; }
  });

  $('#event-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const id = String(values.get('id') || '');
    const item = id ? getEvent(id) : null;
    const next = {
      id: item?.id || makeId(), type: String(values.get('type')), title: String(values.get('title')).trim(),
      date: String(values.get('date')), time: String(values.get('time') || ''), endTime: String(values.get('endTime') || ''), status: String(values.get('status')),
      note: String(values.get('note') || '').trim(), condition: String(values.get('condition') || ''),
      pain: form.elements.pain.checked, xpGranted: item?.xpGranted || false
    };
    if (next.endTime && !next.time) { showToast('終了時刻を入力する場合は開始時刻も入力してください'); return; }
    if (next.time && next.endTime && next.endTime < next.time) { showToast('終了時刻は開始時刻以降を指定してください'); return; }
    if (!validEvent(next)) { showToast('入力内容を確認してください'); return; }
    if (item) {
      const wasCompleted = item.status === 'completed';
      Object.assign(item, next);
      if (!wasCompleted && item.status === 'completed' && !item.xpGranted) { state.xp += xpFor(item); item.xpGranted = true; }
    } else {
      state.events.push(next);
      if (next.status === 'completed') { state.xp += xpFor(next); next.xpGranted = true; }
    }
    selectedDate = next.date;
    visibleMonth = parseKey(selectedDate);
    save();
    $('#event-dialog').close();
    render();
    showToast(item ? '予定を更新しました' : '予定を保存しました');
  });

  $('#bulk-form').addEventListener('submit', registerBulkEvents);

  $('#completion-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.eventId.value;
    const item = getEvent(id);
    if (!item) { showToast('対象の予定が見つかりません'); return; }
    completeEvent(item, { condition: form.elements.condition.value, pain: form.elements.pain.checked || form.elements.condition.value === '痛みあり', note: form.elements.note.value.trim() });
    sessionStorage.removeItem('kq-active-event');
    $('#completion-dialog').close();
    render();
    showToast('練習を記録しました');
  });

  $('#event-dialog').addEventListener('click', (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  $('#bulk-dialog').addEventListener('click', (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  $('#completion-dialog').addEventListener('click', (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
  $('#planner-content').addEventListener('change', (event) => { if (event.target.matches('#planner-week, #busy-mode')) renderPlanner(); });

  function handleEventActions(event) {
    if (event.key !== 'Delete' || activeView !== 'calendar') return;
    const focused = document.activeElement?.closest('.event-card');
    if (!focused) return;
    const edit = $('.mini-button[aria-label*="編集"]', focused);
    const item = edit && getEvent(edit.dataset.id);
    if (!item || !window.confirm(`「${item.title}」を削除しますか？`)) return;
    state.events = state.events.filter((entry) => entry.id !== item.id);
    save(); renderCalendar(); showToast('予定を削除しました');
  }
  document.addEventListener('keydown', handleEventActions);

  render();
})();