(() => {
  const DATA = window.PMG_DATA;
  const QUESTIONS = DATA.questions;
  const GROUPS = DATA.groups;
  const Q_BY_KEY = Object.fromEntries(QUESTIONS.map(q => [q.key, q]));

  const STORAGE_MASTERED = 'pmg201c_fe_mastered_v1';
  const STORAGE_ROUND = 'pmg201c_fe_round_v1';
  const STORAGE_SHOW_IMG = 'pmg201c_fe_show_img_v1';
  const STORAGE_THEME = 'pmg201c_fe_theme_v1';
  const STORAGE_AI_MODEL = 'pmg201c_fe_ai_model_v1';
  const STORAGE_SYNC = 'pmg201c_fe_cloud_sync_v1';
  const STORAGE_UPDATED_AT = 'pmg201c_fe_updated_at_v1';
  const STORAGE_MASTERED_LOG = 'pmg201c_fe_mastered_log_v1';
  const STORAGE_HARD = 'pmg201c_fe_hard_v1';
  const STORAGE_WRONG = 'pmg201c_fe_wrong_v1';
  const DEFAULT_GIST_ID = 'f0a2bf56bbab1396141cd49ecdae6d87';
  const PAGES_URL = 'https://trungkien2810.github.io/pmg201c-fe-quiz/';
  const ROUND_SIZE = 50;

  let mastered = new Set(loadJson(STORAGE_MASTERED, []));
  let showImg = loadJson(STORAGE_SHOW_IMG, true);
  let theme = loadJson(STORAGE_THEME, 'dark');
  const AI_MODELS = [
    ['gpt-6-luna', 'GPT-6 Luna (mặc định)'],
    ['gpt-5.6-luna', 'GPT-5.6 Luna'],
    ['gpt-6.2-sol', 'GPT-6.2 Sol'],
    ['gpt-6.2-astra', 'GPT-6.2 Astra'],
  ];
  let aiModel = loadJson(STORAGE_AI_MODEL, AI_MODELS[0][0]);
  if (!AI_MODELS.some(([v]) => v === aiModel)) aiModel = AI_MODELS[0][0];
  let syncConfig = loadJson(STORAGE_SYNC, { gistId: DEFAULT_GIST_ID, token: '' });
  let localUpdatedAt = loadJson(STORAGE_UPDATED_AT, 0);
  let syncTimer = null;
  // key -> { v: boolean, t: ms } : last mark/un-mark per question, so un-marking syncs too
  let masteredLog = loadJson(STORAGE_MASTERED_LOG, {});
  // key -> { v: boolean (flagged "câu khó"), note: string, t: ms } ; latest t wins on sync
  let hard = loadJson(STORAGE_HARD, {});
  // key -> { v: boolean (latest answer was wrong), n: times answered wrong, t: ms } ; latest t wins on sync
  let wrong = loadJson(STORAGE_WRONG, {});
  let noteTimer = null;
  let syncBusy = false;
  let aiLoading = false;
  let aiAnswers = {}; // { [key]: { ok: boolean, text: string } }
  // round: { keys: string[], index: number, answers: { [key]: { selected: string[], isCorrect: boolean } } }
  let round = loadJson(STORAGE_ROUND, null);
  let pendingMulti = new Set();

  // DOM
  const btnTheme = document.getElementById('btnTheme');
  const mainContent = document.getElementById('mainContent');
  const navigatorSection = document.getElementById('navigatorSection');
  const questionGrid = document.getElementById('questionGrid');
  const navCount = document.getElementById('navCount');
  const statMastered = document.getElementById('statMastered');
  const statPercent = document.getElementById('statPercent');
  const statRemaining = document.getElementById('statRemaining');
  const statRound = document.getElementById('statRound');
  const statScore = document.getElementById('statScore');
  const progressBarFill = document.getElementById('progressBarFill');
  const statHard = document.getElementById('statHard');
  const hardCountTop = document.getElementById('hardCountTop');
  const statWrong = document.getElementById('statWrong');
  const wrongCountTop = document.getElementById('wrongCountTop');
  const toggleImg = document.getElementById('toggleImg');

  // Modals
  const resetModal = document.getElementById('resetModal');
  const resetModalText = document.getElementById('resetModalText');
  const bankModal = document.getElementById('bankModal');
  const bankList = document.getElementById('bankList');
  const bankSearch = document.getElementById('bankSearch');
  let bankFilter = 'all';

  // New FUO questions (separate from the 220-question bank)
  const FUO = window.PMG_FUO || { total: 0, exams: [], questions: [] };
  const fuoModal = document.getElementById('fuoModal');
  const fuoList = document.getElementById('fuoList');
  const fuoSearch = document.getElementById('fuoSearch');
  const fuoExam = document.getElementById('fuoExam');

  const ICONS = {
    star: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    starFilled: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    check: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    alert: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    spark: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.4l-1.9-5.8L4 10.7l6.1-1.9z"/></svg>',
    bulb: '<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
    bolt: '<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    refresh: '<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    sun: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
    flag: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
    flagFilled: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path style="fill:currentColor" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
    note: '<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    moon: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function touchUpdatedAt() {
    localUpdatedAt = Date.now();
    localStorage.setItem(STORAGE_UPDATED_AT, JSON.stringify(localUpdatedAt));
  }

  function saveMastered(skipSync = false) {
    localStorage.setItem(STORAGE_MASTERED, JSON.stringify([...mastered]));
    localStorage.setItem(STORAGE_MASTERED_LOG, JSON.stringify(masteredLog));
    if (!skipSync) {
      touchUpdatedAt();
      scheduleCloudPush();
    }
  }

  function saveRound(skipSync = false) {
    localStorage.setItem(STORAGE_ROUND, JSON.stringify(round));
    if (!skipSync) {
      touchUpdatedAt();
      scheduleCloudPush();
    }
  }

  function saveHard(skipSync = false) {
    localStorage.setItem(STORAGE_HARD, JSON.stringify(hard));
    if (!skipSync) {
      touchUpdatedAt();
      scheduleCloudPush();
    }
  }

  function saveWrong(skipSync = false) {
    localStorage.setItem(STORAGE_WRONG, JSON.stringify(wrong));
    if (!skipSync) {
      touchUpdatedAt();
      scheduleCloudPush();
    }
  }

  function isWrong(key) {
    return Boolean(wrong[key] && wrong[key].v);
  }

  function wrongKeys() {
    return QUESTIONS.filter(q => isWrong(q.key)).map(q => q.key);
  }

  function isHard(key) {
    return Boolean(hard[key] && hard[key].v);
  }

  function noteOf(key) {
    return (hard[key] && hard[key].note) || '';
  }

  function hardCount() {
    return QUESTIONS.filter(q => isHard(q.key)).length;
  }

  function toggleHard(key) {
    if (syncBusy) return;
    const cur = hard[key] || { v: false, note: '' };
    hard[key] = { v: !cur.v, note: cur.note || '', t: Date.now() };
    saveHard();
    renderStats();
    renderCard();
    renderGrid();
    if (!bankModal.classList.contains('hidden')) renderBank();
  }

  // Writing the first note on a question flags it as "câu khó" automatically.
  function setNote(key, text) {
    const cur = hard[key] || { v: false, note: '' };
    const hadNote = Boolean(cur.note && cur.note.trim());
    const v = cur.v || (!hadNote && Boolean(text.trim()));
    hard[key] = { v, note: text, t: Date.now() };
    localStorage.setItem(STORAGE_HARD, JSON.stringify(hard));
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      noteTimer = null;
      saveHard();
    }, 600);
    if (v !== cur.v) {
      renderStats();
      renderGrid();
      updateHardButtons(key);
    }
  }

  function updateHardButtons(key) {
    const on = isHard(key);
    const btn = document.getElementById('btnHard');
    if (btn) {
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.innerHTML = on ? `${ICONS.flagFilled}<span>Câu khó (Bấm để bỏ)</span>` : `${ICONS.flag}<span>Đánh dấu câu khó</span>`;
    }
    const badge = document.getElementById('hardBadge');
    if (badge) badge.hidden = !on;
    const box = document.querySelector('.note-box');
    if (box) box.classList.toggle('is-hard', on);
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const MODE_LABEL = {
    unmastered: 'Chưa nhớ', all: 'Trộn 50 câu', hard: 'Câu khó',
    full: 'Toàn bộ 220 câu', wrong: 'Làm lại câu sai',
  };

  // mode: 'unmastered' | 'all' | 'hard' | 'full' (all 220) | 'wrong' (every question currently wrong)
  // keysOverride: redo an explicit list (the wrong answers of the round just finished)
  function startNewRound(mode, auto = false, keysOverride = null) {
    if (syncBusy) return;
    let pool = QUESTIONS;
    if (keysOverride) pool = keysOverride.map(k => Q_BY_KEY[k]).filter(Boolean);
    else if (mode === 'unmastered') pool = QUESTIONS.filter(q => !mastered.has(q.key));
    else if (mode === 'hard') pool = QUESTIONS.filter(q => isHard(q.key));
    else if (mode === 'wrong') pool = QUESTIONS.filter(q => isWrong(q.key));
    if (mode === 'hard' && pool.length === 0) {
      flashHardEmpty();
      return;
    }
    if (mode === 'wrong' && pool.length === 0) {
      flashWrongEmpty();
      return;
    }

    if (pool.length === 0) {
      round = { keys: [], index: 0, answers: {}, startedAt: auto ? 0 : Date.now() };
      saveRound();
      render();
      return;
    }

    const limit = mode === 'full' || mode === 'wrong' ? pool.length : ROUND_SIZE;
    const picked = shuffle(pool).slice(0, limit).map(q => q.key);
    // Keep an unfinished round (one level) so the learner can come back to it after a detour.
    const done = round && round.answers ? Object.keys(round.answers).length : 0;
    const parent = !auto && round && round.keys.length && done > 0 && done < round.keys.length
      ? { keys: round.keys, index: round.index, answers: round.answers, startedAt: round.startedAt, mode: round.mode }
      : (round && round.parent) || null;
    round = { keys: picked, index: 0, answers: {}, startedAt: auto ? 0 : Date.now(), mode };
    if (parent) round.parent = parent;
    pendingMulti.clear();
    saveRound();
    render();
  }

  function toggleMastered(key) {
    if (syncBusy) return;
    if (mastered.has(key)) {
      mastered.delete(key);
    } else {
      mastered.add(key);
    }
    masteredLog[key] = { v: mastered.has(key), t: Date.now() };
    saveMastered();
    renderStats();
    renderCard();
    renderGrid();
    if (!bankModal.classList.contains('hidden')) {
      renderBank();
    }
  }

  function submitAnswer(q, selectedArr) {
    if (syncBusy) return;
    const sortedSel = [...selectedArr].sort();
    const sortedAns = [...q.ans].sort();
    const isCorrect =
      sortedSel.length === sortedAns.length &&
      sortedSel.every((v, i) => v === sortedAns[i]);

    // IMPORTANT: Never auto-mark as mastered on correct answer!
    round.answers[q.key] = {
      selected: sortedSel,
      isCorrect,
    };
    // Wrong list: a wrong answer puts the question in, a right answer (in any round) takes it out.
    const prevWrong = wrong[q.key] || { v: false, n: 0 };
    wrong[q.key] = { v: !isCorrect, n: (prevWrong.n || 0) + (isCorrect ? 0 : 1), t: Date.now() };
    saveWrong(true);
    pendingMulti.clear();
    saveRound();
    renderStats();
    renderCard();
    renderGrid();
  }

  function renderStats() {
    const mCount = mastered.size;
    const total = DATA.total;
    const pct = total ? Math.round((mCount / total) * 100) : 0;

    statMastered.textContent = `${mCount} / ${total}`;
    statPercent.textContent = `(${pct}%)`;
    statRemaining.textContent = `${total - mCount}`;
    progressBarFill.style.width = `${pct}%`;
    const hc = hardCount();
    statHard.textContent = `${hc}`;
    hardCountTop.textContent = `${hc}`;
    const wc = wrongKeys().length;
    statWrong.textContent = `${wc}`;
    wrongCountTop.textContent = `${wc}`;

    if (round && round.keys.length > 0) {
      const answeredVals = Object.values(round.answers);
      const correctCount = answeredVals.filter(a => a.isCorrect).length;
      const wrongCount = answeredVals.length - correctCount;
      statRound.textContent = `${answeredVals.length} / ${round.keys.length}`;
      statScore.textContent = answeredVals.length
        ? `(Đúng: ${correctCount}, Sai: ${wrongCount})`
        : '';
    } else {
      statRound.textContent = '0 / 0';
      statScore.textContent = '';
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderCard() {
    if (!round || round.keys.length === 0) {
      navigatorSection.style.display = 'none';
      const allDone = mastered.size === DATA.total;
      mainContent.innerHTML = `
        <div class="quiz-card empty-state">
          <h2>${allDone ? 'Đã đánh dấu nhớ rõ toàn bộ 220/220 câu' : 'Sẵn sàng ôn tập'}</h2>
          <p class="subtitle">
            ${allDone
              ? 'Bạn có thể trộn 50 câu từ toàn bộ 220 câu để ôn lại hoặc Reset tiến độ.'
              : 'Bấm "Lượt mới 50 câu (Chưa nhớ)" để bắt đầu trộn ngẫu nhiên 50 câu.'}
          </p>
          <div class="empty-actions">
            ${!allDone ? '<button class="btn btn-primary" id="emptyStartUnmastered">Lượt mới 50 câu (Chưa nhớ)</button>' : ''}
            <button class="btn btn-secondary" id="emptyStartAll">Trộn 50 câu (Tất cả 220)</button>
          </div>
        </div>
      `;
      const b1 = document.getElementById('emptyStartUnmastered');
      if (b1) b1.onclick = () => startNewRound('unmastered');
      document.getElementById('emptyStartAll').onclick = () => startNewRound('all');
      return;
    }

    navigatorSection.style.display = 'block';
    if (round.showResult) {
      renderRoundResult();
      return;
    }
    const key = round.keys[round.index];
    const q = Q_BY_KEY[key];
    const ansRecord = round.answers[key];
    const isMastered = mastered.has(key);
    const isMulti = q.ans.length > 1;
    const isHardQ = isHard(key);

    const optsKeys = Object.keys(q.opts).sort();
    const optsHtml = optsKeys.map(letter => {
      let cls = 'option-btn';
      const disabled = Boolean(ansRecord);
      if (ansRecord) {
        const isRightOpt = q.ans.includes(letter);
        const isPicked = ansRecord.selected.includes(letter);
        if (isRightOpt) cls += ' correct';
        else if (isPicked) cls += ' wrong';
      } else if (isMulti && pendingMulti.has(letter)) {
        cls += ' selected';
      }
      return `
        <button class="${cls}" data-opt="${letter}" ${disabled ? 'disabled' : ''}>
          <span class="opt-letter">${letter}</span>
          <span>${escapeHtml(q.opts[letter])}</span>
        </button>
      `;
    }).join('');

    let explanationHtml = '';
    if (ansRecord) {
      const wrongList = optsKeys
        .filter(l => !q.ans.includes(l) && q.wrong[l])
        .map(l => `<li><strong>Vì sao không chọn ${l}:</strong> ${escapeHtml(q.wrong[l])}</li>`)
        .join('');

      let groupHtml = '';
      if (typeof q.groupIdx === 'number') {
        const g = GROUPS[q.groupIdx];
        const rows = g.items.map(it => `
          <tr class="${it.key === q.key ? 'current-row' : ''}">
            <td>Câu ${it.num}${it.key === q.key ? ' ◀' : ''}</td>
            <td>${escapeHtml(it.kw)}</td>
            <td>${escapeHtml(it.ans)}</td>
          </tr>
        `).join('');
        groupHtml = `
          <div class="group-box">
            <div class="group-title">${ICONS.alert}<span>Nhóm câu dễ nhầm: ${escapeHtml(g.title)}</span></div>
            <div class="group-tip"><strong>Mẹo nhớ:</strong> ${escapeHtml(g.tip)}</div>
            <table class="group-table">
              <thead><tr><th>Câu PDF</th><th>Từ khóa khác biệt</th><th>Đáp án</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        `;
      }

      explanationHtml = `
        <div class="explanation-box">
          <div class="result-banner ${ansRecord.isCorrect ? 'ok' : 'bad'}">
            ${ansRecord.isCorrect ? ICONS.check : ICONS.x}
            <span>${ansRecord.isCorrect ? 'Chính xác!' : `Chưa đúng. Đáp án đúng là: ${q.ans.join(', ')}`}</span>
          </div>
          <div class="why-text">
            <strong>Vì sao chọn ${q.ans.join(', ')}:</strong> ${escapeHtml(q.why)}
          </div>
          ${wrongList ? `<ul class="wrong-reasons">${wrongList}</ul>` : ''}
          ${groupHtml}
        </div>
      `;
    }

    mainContent.innerHTML = `
      <article class="quiz-card">
        <div class="card-header">
          <div class="card-meta">
            <span class="q-index">Câu ${round.index + 1} / ${round.keys.length}</span>
            <span class="badge">PDF #${q.num}</span>
            <span class="badge ${q.official ? 'badge-official' : ''}">${escapeHtml(q.exam)} (câu ${q.origNum})</span>
            <span class="badge ${isMastered ? 'badge-mastered' : 'badge-unmastered'}">
              ${isMastered ? `${ICONS.starFilled} Đã nhớ rõ` : 'Chưa nhớ rõ'}
            </span>
            <span id="hardBadge" class="badge badge-hard" ${isHardQ ? '' : 'hidden'}>${ICONS.flagFilled} Câu khó</span>
          </div>
          <button id="btnMasterTop" class="btn btn-master ${isMastered ? 'active' : ''}">
            ${isMastered ? `${ICONS.starFilled}<span>Đã nhớ rõ (Bấm để bỏ)</span>` : `${ICONS.star}<span>Đánh dấu đã nhớ rõ</span>`}
          </button>
        </div>

        ${showImg ? `<div class="q-image-wrap"><img src="${escapeHtml(q.img)}" alt="Ảnh đề câu ${q.num}" loading="lazy"></div>` : ''}

        <div class="q-text">${escapeHtml(q.q)}</div>
        ${isMulti && !ansRecord ? `<div class="multi-hint">Câu hỏi chọn nhiều đáp án (${q.ans.length} đáp án). Chọn xong bấm "Kiểm tra đáp án".</div>` : ''}

        <div class="options-list">${optsHtml}</div>

        ${isMulti && !ansRecord ? `
          <div class="multi-submit-wrap">
            <button id="btnSubmitMulti" class="btn btn-primary" ${pendingMulti.size === 0 ? 'disabled' : ''}>
              Kiểm tra đáp án (${pendingMulti.size} đã chọn)
            </button>
          </div>
        ` : ''}

        ${explanationHtml}

        <section class="note-box ${isHardQ ? 'is-hard' : ''}" aria-label="Ghi chú câu khó">
          <div class="note-header">
            <label class="note-title" for="noteInput">${ICONS.note}<span>Ghi chú của tôi</span></label>
            <button id="btnHard" class="btn btn-hard ${isHardQ ? 'active' : ''}" aria-pressed="${isHardQ}">
              ${isHardQ ? `${ICONS.flagFilled}<span>Câu khó (Bấm để bỏ)</span>` : `${ICONS.flag}<span>Đánh dấu câu khó</span>`}
            </button>
          </div>
          <textarea id="noteInput" class="note-input" rows="2" placeholder="Bẫy ở đâu, từ khóa nào, vì sao hay chọn nhầm... (tự lưu, tự đánh dấu câu khó)">${escapeHtml(noteOf(key))}</textarea>
        </section>

        <div class="ai-box">
          <div class="ai-header">
            <div class="ai-title">
              ${ICONS.spark}
              <span>Hỏi Codex thêm kiến thức</span>
              <a href="https://trungkien2810.github.io/agent-hub/" target="_blank" rel="noopener">Agent Hub</a>
            </div>
            <select id="aiModelSelect" class="ai-model-select" aria-label="Chọn model Codex" ${aiLoading ? 'disabled' : ''}>
              ${AI_MODELS.map(([v, label]) => `<option value="${v}" ${aiModel === v ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </div>
          <div class="ai-presets">
            <button class="btn-ai-chip" data-ai-preset="Giải thích sâu hơn bản chất PMBOK của câu này và cho 1 ví dụ thực tế dễ nhớ." ${aiLoading ? 'disabled' : ''}>${ICONS.bulb}<span>Giải thích sâu + Ví dụ</span></button>
            <button class="btn-ai-chip" data-ai-preset="Cho tôi mẹo nhớ nhanh (keyword) để gặp câu này là chọn đúng ngay không bị bẫy." ${aiLoading ? 'disabled' : ''}>${ICONS.bolt}<span>Mẹo nhớ nhanh</span></button>
            <button class="btn-ai-chip" data-ai-preset="Phân biệt rõ khái niệm ở đáp án đúng với các đáp án gây nhiễu còn lại." ${aiLoading ? 'disabled' : ''}>${ICONS.check}<span>Phân biệt đáp án nhiễu</span></button>
          </div>
          <div class="ai-input-row">
            <input type="text" id="aiPromptInput" class="ai-input" placeholder="Nhập câu hỏi thêm cho Codex (vd: Tại sao không chọn B?)..." ${aiLoading ? 'disabled' : ''}>
            <button id="btnAskAi" class="btn btn-primary" ${aiLoading ? 'disabled' : ''}>${aiLoading ? 'Đang hỏi...' : 'Hỏi Codex'}</button>
          </div>
          ${aiAnswers[key] ? `<div class="ai-response ${aiAnswers[key].ok ? '' : 'error'}">${formatAiText(aiAnswers[key].text)}</div>` : ''}
        </div>

        <div class="card-footer">
          <div class="nav-arrows">
            <button id="btnPrev" class="btn btn-ghost" ${round.index === 0 ? 'disabled' : ''}>Câu trước</button>
            ${round.index >= round.keys.length - 1
              ? '<button id="btnFinish" class="btn btn-primary">Xem kết quả lượt</button>'
              : '<button id="btnNext" class="btn btn-primary">Câu tiếp theo</button>'}
          </div>
          <button id="btnMasterBottom" class="btn btn-master ${isMastered ? 'active' : ''}">
            ${isMastered ? `${ICONS.starFilled}<span>Đã nhớ rõ</span>` : `${ICONS.star}<span>Đánh dấu đã nhớ rõ</span>`}
          </button>
        </div>
      </article>
    `;

    // Bind events
    document.getElementById('btnMasterTop').onclick = () => toggleMastered(key);
    document.getElementById('btnMasterBottom').onclick = () => toggleMastered(key);
    document.getElementById('btnPrev').onclick = () => goTo(round.index - 1);
    const btnNext = document.getElementById('btnNext');
    if (btnNext) btnNext.onclick = () => goTo(round.index + 1);
    const btnFinish = document.getElementById('btnFinish');
    if (btnFinish) btnFinish.onclick = () => showRoundResult(true);
    document.getElementById('btnHard').onclick = () => toggleHard(key);
    const noteInput = document.getElementById('noteInput');
    autoGrow(noteInput);
    noteInput.oninput = () => {
      autoGrow(noteInput);
      setNote(key, noteInput.value);
    };

    document.querySelectorAll('.option-btn').forEach(btn => {
      btn.onclick = () => {
        if (ansRecord) return;
        const opt = btn.dataset.opt;
        if (isMulti) {
          if (pendingMulti.has(opt)) pendingMulti.delete(opt);
          else pendingMulti.add(opt);
          renderCard();
        } else {
          submitAnswer(q, [opt]);
        }
      };
    });

    const btnMulti = document.getElementById('btnSubmitMulti');
    if (btnMulti) {
      btnMulti.onclick = () => {
        if (pendingMulti.size > 0) submitAnswer(q, [...pendingMulti]);
      };
    }

    // AI events
    const aiModelSelect = document.getElementById('aiModelSelect');
    aiModelSelect.onchange = () => {
      aiModel = aiModelSelect.value;
      localStorage.setItem(STORAGE_AI_MODEL, JSON.stringify(aiModel));
    };

    const aiInput = document.getElementById('aiPromptInput');
    document.getElementById('btnAskAi').onclick = () => {
      const txt = aiInput.value.trim();
      if (txt) askCodex(q, txt);
    };
    aiInput.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const txt = aiInput.value.trim();
        if (txt) askCodex(q, txt);
      }
    };
    document.querySelectorAll('.btn-ai-chip').forEach(chip => {
      chip.onclick = () => askCodex(q, chip.dataset.aiPreset);
    });

  }

  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }

  function formatMathExpr(expr) {
    return expr
      .replace(/\\\$/g, '$')
      .replace(/\\%/g, '%')
      .replace(/\\(?:mathbf|textbf|mathrm|text|mathit)\{([^}]*)\}/g, '$1')
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1) / ($2)')
      .replace(/\\(?:rightarrow|to)\b/g, '→')
      .replace(/\\leftarrow\b/g, '←')
      .replace(/\\leftrightarrow\b/g, '↔')
      .replace(/\\Rightarrow\b/g, '⇒')
      .replace(/\\Leftarrow\b/g, '⇐')
      .replace(/\\Leftrightarrow\b/g, '⇔')
      .replace(/\\times\b/g, '×')
      .replace(/\\div\b/g, '÷')
      .replace(/\\pm\b/g, '±')
      .replace(/\\ge\b/g, '≥')
      .replace(/\\le\b/g, '≤')
      .replace(/\\neq\b/g, '≠')
      .replace(/\\approx\b/g, '≈')
      .replace(/\\cdot\b/g, '·')
      .trim();
  }

  function formatInlineMd(raw) {
    const codeTokens = [];
    let s = escapeHtml(raw).replace(/`([^`]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code>${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // Protect escaped \$ and currency amounts like $100 or $1,200.50 before math matching
    const dollarTokens = [];
    const saveDollar = val => {
      const idx = dollarTokens.length;
      dollarTokens.push(val);
      return `\u0000DLR${idx}\u0000`;
    };
    s = s.replace(/\\\$/g, () => saveDollar('$'));
    s = s.replace(/\$(\d[\d.,]*)(?=[\s.,;:!?)]|$)/g, (_, num) => saveDollar(`$${num}`));

    s = s.replace(/\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_, m) => `<span class="ai-math">${formatMathExpr(m)}</span>`);
    s = formatMathExpr(s);
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+?)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\u0000DLR(\d+)\u0000/g, (_, i) => dollarTokens[Number(i)]);
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)]);
    return s;
  }

  function formatAiText(str) {
    const lines = String(str || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith('```')) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(escapeHtml(lines[i]));
          i += 1;
        }
        if (i < lines.length) i += 1;
        out.push(`<pre class="ai-pre"><code>${codeLines.join('\n')}</code></pre>`);
        continue;
      }

      // Display math $$...$$
      if (trimmed.startsWith('$$')) {
        let mathContent = trimmed.slice(2);
        if (mathContent.endsWith('$$') && mathContent.length > 2) {
          mathContent = mathContent.slice(0, -2);
        } else {
          i += 1;
          while (i < lines.length && !lines[i].trim().endsWith('$$')) {
            mathContent += ' ' + lines[i].trim();
            i += 1;
          }
          if (i < lines.length) {
            mathContent += ' ' + lines[i].trim().slice(0, -2);
          }
        }
        i += 1;
        out.push(`<div class="ai-math-block">${escapeHtml(formatMathExpr(mathContent))}</div>`);
        continue;
      }

      // Horizontal rule
      if (/^([-*_])\1{2,}$/.test(trimmed)) {
        out.push('<hr class="ai-hr">');
        i += 1;
        continue;
      }

      // Headings
      const hm = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (hm) {
        const lvl = Math.min(hm[1].length + 2, 6);
        out.push(`<h${lvl} class="ai-h">${formatInlineMd(hm[2])}</h${lvl}>`);
        i += 1;
        continue;
      }

      // Markdown table
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
        const parseRow = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
        const headers = parseRow(trimmed);
        i += 2;
        const bodyRows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          bodyRows.push(parseRow(lines[i]));
          i += 1;
        }
        const ths = headers.map(h => `<th>${formatInlineMd(h)}</th>`).join('');
        const trs = bodyRows.map(row => `<tr>${row.map(c => `<td>${formatInlineMd(c)}</td>`).join('')}</tr>`).join('');
        out.push(`<div class="ai-table-wrap"><table class="ai-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`);
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('>')) {
        const bq = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          bq.push(formatInlineMd(lines[i].trim().replace(/^>\s?/, '')));
          i += 1;
        }
        out.push(`<blockquote class="ai-quote">${bq.join('<br>')}</blockquote>`);
        continue;
      }

      // Lists (unordered or ordered)
      const isUl = /^(\s*)[*-]\s+(.+)$/.test(line);
      const isOl = /^(\s*)\d+\.\s+(.+)$/.test(line);
      if (isUl || isOl) {
        const tag = isOl ? 'ol' : 'ul';
        const items = [];
        while (i < lines.length) {
          const cur = lines[i];
          const m = tag === 'ol'
            ? cur.match(/^\s*\d+\.\s+(.+)$/)
            : cur.match(/^\s*[*-]\s+(.+)$/);
          if (!m) break;
          items.push(`<li>${formatInlineMd(m[1])}</li>`);
          i += 1;
        }
        out.push(`<${tag} class="ai-list">${items.join('')}</${tag}>`);
        continue;
      }

      // Paragraph
      const pLines = [];
      while (i < lines.length) {
        const cur = lines[i];
        const t = cur.trim();
        if (!t || t.startsWith('```') || t.startsWith('$$') || t.startsWith('>') ||
            /^#{1,4}\s+/.test(t) || /^([-*_])\1{2,}$/.test(t) ||
            /^\s*[*-]\s+/.test(cur) || /^\s*\d+\.\s+/.test(cur)) {
          break;
        }
        pLines.push(formatInlineMd(t));
        i += 1;
      }
      out.push(`<p class="ai-p">${pLines.join('<br>')}</p>`);
    }

    return out.join('');
  }

  function buildQuestionContext(q) {
    const opts = Object.keys(q.opts).sort().map(l => `${l}. ${q.opts[l]}`).join('\n');
    return [
      `Đề: ${q.exam} (PDF #${q.num})`,
      `Câu hỏi: ${q.q}`,
      `Các lựa chọn:\n${opts}`,
      `Đáp án: ${q.ans.join(', ')}`,
      `Giải thích có sẵn: ${q.why}`,
    ].join('\n');
  }

  async function askCodex(q, promptText) {
    if (aiLoading) return;
    aiLoading = true;
    aiAnswers[q.key] = { ok: true, text: 'Đang chờ Codex trên Agent Hub…' };
    renderCard();

    try {
      if (!window.PMGRemoteCodex) throw new Error('Chưa tải được Agent Hub. Hãy tải lại trang.');
      const answer = await window.PMGRemoteCodex.ask({
        context: buildQuestionContext(q), prompt: promptText, model: aiModel,
      });
      aiAnswers[q.key] = { ok: true, text: answer };
    } catch (error) {
      aiAnswers[q.key] = { ok: false, text: error.message || 'Chưa kết nối được Agent Hub.' };
    } finally {
      aiLoading = false;
      renderCard();
    }
  }

  function showRoundResult(on) {
    if (syncBusy || !round) return;
    round.showResult = on;
    saveRound();
    renderCard();
    renderGrid();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderRoundResult() {
    const answered = round.keys.filter(k => round.answers[k]);
    const missing = round.keys.length - answered.length;
    const bad = answered.filter(k => !round.answers[k].isCorrect);
    const ok = answered.length - bad.length;
    const badNow = bad.filter(isWrong); // wrong here and not yet answered right in a later round
    const pct = answered.length ? Math.round((ok / answered.length) * 100) : 0;
    const allWrong = wrongKeys();
    const firstMissing = round.keys.findIndex(k => !round.answers[k]);
    const label = MODE_LABEL[round.mode] ? ` · ${MODE_LABEL[round.mode]}` : '';
    const rows = bad.map(k => {
      const q = Q_BY_KEY[k];
      const idx = round.keys.indexOf(k);
      return `
        <li>
          <button class="result-item" data-goto="${idx}">
            <span class="result-num">Câu ${idx + 1} · PDF #${q.num}${isWrong(k) ? '' : ' · <span class="fixed">đã làm lại đúng</span>'}</span>
            <span class="result-q">${escapeHtml(q.q)}</span>
            <span class="result-ans">Bạn chọn <b class="bad">${round.answers[k].selected.join(', ') || '–'}</b> · Đáp án <b class="ok">${q.ans.join(', ')}</b></span>
          </button>
        </li>`;
    }).join('');
    mainContent.innerHTML = `
      <article class="quiz-card result-card">
        <h2>Kết quả lượt${label}</h2>
        <div class="result-stats">
          <div><strong class="num">${ok} / ${answered.length}</strong><span>câu đúng (${pct}%)</span></div>
          <div class="${bad.length ? 'is-bad' : ''}"><strong class="num">${bad.length}</strong><span>câu sai lượt này</span></div>
          <div class="${allWrong.length ? 'is-bad' : ''}"><strong class="num">${allWrong.length}</strong><span>câu đang sai (mọi lượt)</span></div>
        </div>
        ${missing ? `<p class="result-missing">Còn <b>${missing}</b> câu chưa làm trong lượt này. <button id="btnGoMissing" class="btn btn-ghost btn-sm">Làm tiếp câu chưa làm</button></p>` : ''}
        ${round.parent ? `<p class="result-missing">Lượt trước của bạn (${escapeHtml(MODE_LABEL[round.parent.mode] || 'lượt ôn')}) còn <b>${round.parent.keys.length - Object.keys(round.parent.answers || {}).length}</b> câu chưa làm. <button id="btnBackParent" class="btn btn-secondary btn-sm">Quay lại lượt đó</button></p>` : ''}
        <div class="empty-actions result-actions">
          ${badNow.length ? `<button id="btnRedoRound" class="btn btn-primary">Làm lại ${badNow.length} câu sai của lượt này</button>` : ''}
          ${allWrong.length > badNow.length ? `<button id="btnRedoAll" class="btn btn-secondary">Làm lại tất cả ${allWrong.length} câu đang sai</button>` : ''}
          <button id="btnResNewRound" class="btn ${badNow.length || allWrong.length ? 'btn-ghost' : 'btn-primary'}">Lượt mới 50 câu (Chưa nhớ)</button>
          <button id="btnReview" class="btn btn-ghost">Xem lại từng câu</button>
        </div>
        ${bad.length
          ? `<h3 class="result-h">Các câu sai (bấm để xem lại giải thích)</h3><ol class="result-list">${rows}</ol>`
          : `<p class="subtitle">${answered.length ? 'Không sai câu nào trong lượt này.' : 'Bạn chưa làm câu nào trong lượt này.'}</p>`}
      </article>
    `;
    const goMissing = document.getElementById('btnGoMissing');
    if (goMissing) goMissing.onclick = () => goTo(firstMissing);
    const redoRound = document.getElementById('btnRedoRound');
    if (redoRound) redoRound.onclick = () => startNewRound('wrong', false, badNow);
    const redoAll = document.getElementById('btnRedoAll');
    if (redoAll) redoAll.onclick = () => startNewRound('wrong');
    document.getElementById('btnResNewRound').onclick = () => startNewRound('unmastered');
    document.getElementById('btnReview').onclick = () => goTo(0);
    const backParent = document.getElementById('btnBackParent');
    if (backParent) backParent.onclick = () => {
      if (syncBusy) return;
      const p = round.parent;
      const firstOpen = p.keys.findIndex(k => !(p.answers || {})[k]);
      round = { ...p, index: firstOpen >= 0 ? firstOpen : p.index, indexAt: Date.now(), answers: p.answers || {} };
      pendingMulti.clear();
      saveRound();
      render();
    };
    mainContent.querySelectorAll('[data-goto]').forEach(b => {
      b.onclick = () => goTo(Number(b.dataset.goto));
    });
  }

  function goTo(idx) {
    if (syncBusy || !round || idx < 0 || idx >= round.keys.length) return;
    round.index = idx;
    round.indexAt = Date.now();
    round.showResult = false;
    pendingMulti.clear();
    saveRound();
    renderCard();
    renderGrid();
  }

  function renderGrid() {
    if (!round || round.keys.length === 0) {
      questionGrid.innerHTML = '';
      navCount.textContent = '0';
      return;
    }
    navCount.textContent = round.keys.length;
    questionGrid.innerHTML = round.keys.map((key, idx) => {
      const ans = round.answers[key];
      let cls = 'grid-btn';
      if (idx === round.index && !round.showResult) cls += ' current';
      if (ans) cls += ans.isCorrect ? ' correct' : ' wrong';
      if (mastered.has(key)) cls += ' mastered';
      if (isHard(key)) cls += ' hard';
      return `<button class="${cls}" data-idx="${idx}" title="Câu ${idx + 1} (PDF #${Q_BY_KEY[key].num})">${idx + 1}</button>`;
    }).join('');

    questionGrid.querySelectorAll('.grid-btn').forEach(btn => {
      btn.onclick = () => goTo(Number(btn.dataset.idx));
    });
  }

  function renderBank() {
    const qStr = bankSearch.value.trim().toLowerCase();
    const mCount = mastered.size;
    document.getElementById('countAll').textContent = DATA.total;
    document.getElementById('countMastered').textContent = mCount;
    document.getElementById('countUnmastered').textContent = DATA.total - mCount;
    document.getElementById('countHard').textContent = hardCount();
    document.getElementById('countWrong').textContent = wrongKeys().length;

    const filtered = QUESTIONS.filter(q => {
      const isM = mastered.has(q.key);
      if (bankFilter === 'mastered' && !isM) return false;
      if (bankFilter === 'unmastered' && isM) return false;
      if (bankFilter === 'hard' && !isHard(q.key)) return false;
      if (bankFilter === 'wrong' && !isWrong(q.key)) return false;
      if (qStr) {
        const hay = `${q.num} ${q.exam} ${q.q} ${noteOf(q.key)}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    });

    bankList.innerHTML = filtered.map(q => {
      const isM = mastered.has(q.key);
      const isH = isHard(q.key);
      const note = noteOf(q.key).trim();
      return `
        <div class="bank-item ${isH ? 'is-hard' : ''}">
          <div class="bank-item-main">
            <div class="bank-item-meta">PDF #${q.num} • ${escapeHtml(q.exam)} (câu ${q.origNum}) • Đáp án: <strong>${q.ans.join(', ')}</strong>${isWrong(q.key) ? ` • <span class="bank-wrong">Đang sai (sai ${wrong[q.key].n} lần)</span>` : ''}</div>
            <div>${escapeHtml(q.q)}</div>
            ${note ? `<div class="bank-note">${ICONS.note}<span>${escapeHtml(note)}</span></div>` : ''}
          </div>
          <div class="bank-item-actions">
            <button class="btn btn-hard ${isH ? 'active' : ''}" data-hard-key="${q.key}" aria-pressed="${isH}" title="${isH ? 'Bỏ đánh dấu câu khó' : 'Đánh dấu câu khó'}">
              ${isH ? `${ICONS.flagFilled}<span>Câu khó</span>` : `${ICONS.flag}<span>Khó?</span>`}
            </button>
            <button class="btn btn-master ${isM ? 'active' : ''}" data-toggle-key="${q.key}">
              ${isM ? `${ICONS.starFilled}<span>Đã nhớ</span>` : `${ICONS.star}<span>Chưa nhớ</span>`}
            </button>
          </div>
        </div>
      `;
    }).join('') || '<p class="subtitle">Không tìm thấy câu nào phù hợp.</p>';

    bankList.querySelectorAll('[data-toggle-key]').forEach(btn => {
      btn.onclick = () => toggleMastered(btn.dataset.toggleKey);
    });
    bankList.querySelectorAll('[data-hard-key]').forEach(btn => {
      btn.onclick = () => toggleHard(btn.dataset.hardKey);
    });
  }

  function render() {
    renderStats();
    renderCard();
    renderGrid();
  }

  // Topbar events
  document.getElementById('btnStartUnmastered').onclick = () => startNewRound('unmastered');
  document.getElementById('btnStartAll').onclick = () => startNewRound('all');
  document.getElementById('btnStartHard').onclick = () => startNewRound('hard');
  document.getElementById('btnStartFull').onclick = () => startNewRound('full');
  document.getElementById('btnNavResult').onclick = () => showRoundResult(true);
  document.getElementById('btnStartWrong').onclick = () => startNewRound('wrong');

  function flashWrongEmpty() {
    const label = document.querySelector('#btnStartWrong .wrong-label');
    label.textContent = 'Chưa có câu sai nào';
    setTimeout(() => { label.textContent = 'Làm lại câu sai'; }, 1800);
  }

  function flashHardEmpty() {
    const label = document.querySelector('#btnStartHard .hard-label');
    label.textContent = 'Chưa có câu khó nào';
    setTimeout(() => { label.textContent = 'Ôn câu khó'; }, 1800);
  }

  toggleImg.checked = showImg;
  toggleImg.onchange = () => {
    showImg = toggleImg.checked;
    localStorage.setItem(STORAGE_SHOW_IMG, JSON.stringify(showImg));
    renderCard();
  };

  // Reset modal
  document.getElementById('btnReset').onclick = () => {
    resetModalText.textContent = `Bạn đang có ${mastered.size} / ${DATA.total} câu đã nhớ rõ. Bạn có chắc chắn muốn xóa toàn bộ tiến độ không?`;
    resetModal.classList.remove('hidden');
  };
  document.getElementById('btnConfirmReset').onclick = () => {
    const now = Date.now();
    mastered.forEach(key => { masteredLog[key] = { v: false, t: now }; });
    mastered.clear();
    saveMastered();
    resetModal.classList.add('hidden');
    render();
  };

  // Bank modal
  document.getElementById('btnBank').onclick = () => {
    renderBank();
    bankModal.classList.remove('hidden');
  };
  document.querySelectorAll('.filter-tabs .tab').forEach(tab => {
    tab.onclick = () => {
      document.querySelectorAll('.filter-tabs .tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      bankFilter = tab.dataset.filter;
      renderBank();
    };
  });
  bankSearch.oninput = renderBank;

  function renderFuo() {
    const qStr = fuoSearch.value.trim().toLowerCase();
    const exam = fuoExam.value;
    const filtered = FUO.questions.filter(q => {
      if (exam !== '*' && q.exam !== exam) return false;
      if (qStr) {
        const hay = `${q.key} ${q.exam} ${q.num} ${q.text}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    });
    fuoList.innerHTML = filtered.map(q => `
      <div class="bank-item fuo-item">
        <a class="fuo-thumb" href="${q.img}" target="_blank" rel="noopener" title="Mở ảnh đề gốc">
          <img src="${q.img}" alt="${escapeHtml(q.key)}" loading="lazy">
        </a>
        <div class="bank-item-main">
          <div class="bank-item-meta">${escapeHtml(q.exam)} • câu ${q.num} • ${escapeHtml(q.key)}${q.ans.length ? ` • Đáp án in trên ảnh: <strong>${q.ans.join(', ')}</strong>` : ''}${q.near ? ' • <span class="fuo-near">gần trùng câu đã có</span>' : ''}</div>
          <div class="fuo-text">${escapeHtml(q.text)}</div>
        </div>
      </div>
    `).join('') || '<p class="subtitle">Không tìm thấy câu nào phù hợp.</p>';
  }

  if (fuoExam) {
    fuoExam.innerHTML = `<option value="*">Tất cả (${FUO.total})</option>` +
      FUO.exams.map(e => `<option value="${escapeHtml(e.name)}">${escapeHtml(e.name)} (${e.count})</option>`).join('');
    fuoExam.onchange = renderFuo;
  }
  if (fuoSearch) fuoSearch.oninput = renderFuo;
  if (fuoList) {
    document.getElementById('fuoTotal').textContent = FUO.total;
    document.getElementById('fuoCountTop').textContent = FUO.total;
    document.getElementById('btnFuo').onclick = () => {
      renderFuo();
      fuoModal.classList.remove('hidden');
    };
    if (location.hash === '#fuo') {
      renderFuo();
      fuoModal.classList.remove('hidden');
    }
  }

  // Close modals
  document.querySelectorAll('[data-close]').forEach(el => {
    el.onclick = () => document.getElementById(el.dataset.close).classList.add('hidden');
  });

  // Keyboard shortcuts (Left/Right arrows)
  document.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      return;
    }
    if (!resetModal.classList.contains('hidden') || !bankModal.classList.contains('hidden') || !syncModal.classList.contains('hidden')) {
      if (e.key === 'Escape') {
        resetModal.classList.add('hidden');
        bankModal.classList.add('hidden');
        syncModal.classList.add('hidden');
      }
      return;
    }
    if (!round || round.keys.length === 0) return;
    if (e.key === 'ArrowLeft') goTo(round.index - 1);
    else if (e.key === 'ArrowRight') goTo(round.index + 1);
  });

  // Theme
  function applyTheme(t) {
    theme = t === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    btnTheme.innerHTML = theme === 'dark'
      ? `${ICONS.sun}<span>Sáng</span>`
      : `${ICONS.moon}<span>Tối</span>`;
    localStorage.setItem(STORAGE_THEME, JSON.stringify(theme));
  }
  btnTheme.onclick = () => applyTheme(theme === 'dark' ? 'light' : 'dark');
  applyTheme(theme);

  // Cloud Sync (GitHub Gist) & JSON Backup
  const syncModal = document.getElementById('syncModal');
  const btnSync = document.getElementById('btnSync');
  const syncBtnLabel = document.getElementById('syncBtnLabel');
  const syncGistIdInput = document.getElementById('syncGistId');
  const syncTokenInput = document.getElementById('syncToken');
  const syncStatusMsg = document.getElementById('syncStatusMsg');

  function setSyncMsg(text, type = '') {
    syncStatusMsg.textContent = text;
    syncStatusMsg.className = `sync-status-msg show ${type}`;
  }

  function updateSyncButtonUi(label = null) {
    const online = Boolean(fbUser) || hasGistToken();
    btnSync.classList.toggle('btn-sync-online', online);
    let text = 'Đăng nhập / Sync';
    if (fbUser) text = 'Tài khoản: Bật';
    else if (hasGistToken()) text = 'Cloud: Bật';
    syncBtnLabel.textContent = label || text;
  }

  function readSyncInputs() {
    syncConfig = {
      gistId: (syncGistIdInput.value || '').trim() || DEFAULT_GIST_ID,
      token: (syncTokenInput.value || '').trim(),
    };
    localStorage.setItem(STORAGE_SYNC, JSON.stringify(syncConfig));
    updateSyncButtonUi();
  }

  function hasGistToken() {
    return Boolean(syncConfig && syncConfig.gistId && syncConfig.token);
  }

  function withTimeout(promise, ms = 10000) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Hết thời gian chờ mạng.')), ms); }),
    ]).finally(() => clearTimeout(timer));
  }

  function setSyncBusy(busy) {
    syncBusy = busy;
    mainContent.classList.toggle('is-syncing', busy);
    navigatorSection.classList.toggle('is-syncing', busy);
    if (busy) syncBtnLabel.textContent = 'Đang đồng bộ...';
  }

  // ---------- Progress merge: "highest progress wins" ----------
  function isValidRound(r) {
    return Boolean(r && Array.isArray(r.keys));
  }

  function answerCount(r) {
    return r && r.answers ? Object.keys(r.answers).length : 0;
  }

  function stableStringify(v) {
    if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
    if (v && typeof v === 'object') {
      return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(',')}}`;
    }
    return JSON.stringify(v === undefined ? null : v);
  }

  function normalizeProgress(p) {
    p = p || {};
    return {
      mastered: [...new Set(Array.isArray(p.mastered) ? p.mastered : [])].sort(),
      masteredLog: p.masteredLog && typeof p.masteredLog === 'object' ? p.masteredLog : {},
      round: isValidRound(p.round) ? p.round : null,
      hard: normalizeHard(p.hard),
      wrong: normalizeWrong(p.wrong),
    };
  }

  function normalizeWrong(w) {
    const out = {};
    if (!w || typeof w !== 'object') return out;
    Object.entries(w).forEach(([k, e]) => {
      if (!e || typeof e !== 'object') return;
      out[k] = { v: Boolean(e.v), n: Number(e.n) || 0, t: Number(e.t) || 0 };
    });
    return out;
  }

  function normalizeHard(h) {
    const out = {};
    if (!h || typeof h !== 'object') return out;
    Object.entries(h).forEach(([k, e]) => {
      if (!e || typeof e !== 'object') return;
      out[k] = { v: Boolean(e.v), note: String(e.note || ''), t: Number(e.t) || 0 };
    });
    return out;
  }

  function progressSig(p) {
    return stableStringify(normalizeProgress(p));
  }

  function localProgress() {
    return normalizeProgress({ mastered: [...mastered], masteredLog, round, hard, wrong });
  }

  // Same round (same 50 questions): union of answered questions; the position
  // follows the most recent navigation (or the furthest one for old data).
  // Different rounds: a round the user started later wins; otherwise the one
  // with more answered questions wins.
  function mergeRounds(a, b) {
    if (!isValidRound(a)) return b;
    if (!isValidRound(b)) return a;
    if (a.keys.join('|') === b.keys.join('|')) {
      let index;
      if (a.indexAt && b.indexAt) index = a.indexAt >= b.indexAt ? a.index : b.index;
      else index = Math.max(a.index || 0, b.index || 0);
      const merged = {
        ...b,
        ...a,
        answers: { ...(b.answers || {}), ...(a.answers || {}) },
        index: Math.min(Math.max(index || 0, 0), Math.max(a.keys.length - 1, 0)),
      };
      const indexAt = Math.max(a.indexAt || 0, b.indexAt || 0);
      if (indexAt) merged.indexAt = indexAt;
      return merged;
    }
    const sa = a.startedAt || 0;
    const sb = b.startedAt || 0;
    if (sa !== sb) return sa > sb ? a : b;
    const ca = answerCount(a);
    const cb = answerCount(b);
    if (ca !== cb) return ca > cb ? a : b;
    return (a.index || 0) >= (b.index || 0) ? a : b;
  }

  // "Đã nhớ": union of both sides, except keys whose latest recorded change is an un-mark.
  function mergeProgress(localP, cloudP) {
    const log = { ...cloudP.masteredLog };
    Object.entries(localP.masteredLog).forEach(([k, e]) => {
      if (!log[k] || (e && e.t >= log[k].t)) log[k] = e;
    });
    const set = new Set([...localP.mastered, ...cloudP.mastered]);
    Object.entries(log).forEach(([k, e]) => {
      if (!e) return;
      if (e.v) set.add(k);
      else set.delete(k);
    });
    return normalizeProgress({
      mastered: [...set],
      masteredLog: log,
      round: mergeRounds(localP.round, cloudP.round),
      hard: mergeHard(localP.hard, cloudP.hard),
      wrong: mergeHard(localP.wrong, cloudP.wrong),
    });
  }

  // Per question, the most recent flag/note edit wins.
  function mergeHard(a, b) {
    const out = { ...(b || {}) };
    Object.entries(a || {}).forEach(([k, e]) => {
      if (!out[k] || e.t >= out[k].t) out[k] = e;
    });
    return out;
  }

  function applyProgress(p) {
    mastered = new Set(p.mastered);
    masteredLog = p.masteredLog;
    if (p.round) round = p.round;
    hard = p.hard || {};
    wrong = p.wrong || {};
    saveWrong(true);
    pendingMulti.clear();
    saveMastered(true);
    saveRound(true);
    saveHard(true);
    const active = document.activeElement;
    if (active && active.id === 'noteInput') {
      // Don't rebuild the card under the cursor while a note is being typed.
      renderStats();
      renderGrid();
    } else {
      render();
    }
    if (!bankModal.classList.contains('hidden')) renderBank();
  }

  // ---------- Backend: GitHub Gist (advanced / legacy) ----------
  async function gistFetch() {
    if (!hasGistToken()) {
      throw new Error('Thiếu Gist ID hoặc GitHub Token.');
    }
    const res = await withTimeout(fetch(`https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`, {
      headers: {
        Authorization: `Bearer ${syncConfig.token}`,
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
    }));
    if (!res.ok) {
      throw new Error(`GitHub API lỗi ${res.status}`);
    }
    const gist = await res.json();
    const file = gist.files && (gist.files['pmg201c_fe_progress.json'] || Object.values(gist.files)[0]);
    if (!file || !file.content) return null;
    return JSON.parse(file.content.replace(/^﻿/, ''));
  }

  async function gistPush(progress = localProgress()) {
    if (!hasGistToken()) {
      throw new Error('Thiếu Gist ID hoặc GitHub Token.');
    }
    const body = JSON.stringify({
      files: {
        'pmg201c_fe_progress.json': {
          content: JSON.stringify({ ...progress, updatedAt: Date.now() }),
        },
      },
    });
    const res = await withTimeout(fetch(`https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${syncConfig.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body,
      keepalive: body.length < 60000,
    }));
    if (!res.ok) {
      throw new Error(`GitHub API lỗi ${res.status}`);
    }
  }

  // ---------- Backend: Firebase account ----------
  const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.14.1';
  let fbAuth = null;
  let fbDb = null;
  let fbUser = null;
  let fbStartupDone = false;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`Không tải được ${src}`));
      document.head.appendChild(s);
    });
  }

  function firebaseConfigured() {
    const cfg = window.PMG_FIREBASE_CONFIG;
    return Boolean(cfg && cfg.apiKey && cfg.projectId);
  }

  // Resolves once the signed-in user (or none) is known, so startup sync uses the account.
  async function initFirebase() {
    if (!firebaseConfigured()) return;
    try {
      await loadScript(`${FIREBASE_SDK}/firebase-app-compat.js`);
      await Promise.all([
        loadScript(`${FIREBASE_SDK}/firebase-auth-compat.js`),
        loadScript(`${FIREBASE_SDK}/firebase-firestore-compat.js`),
      ]);
      firebase.initializeApp(window.PMG_FIREBASE_CONFIG);
      fbAuth = firebase.auth();
      fbDb = firebase.firestore();
      await withTimeout(new Promise(resolve => {
        fbAuth.onAuthStateChanged(user => {
          const wasUser = fbUser && fbUser.uid;
          fbUser = user;
          renderAccountUi();
          resolve();
          if (fbStartupDone && user && user.uid !== wasUser) syncFromCloud();
          if (!user) updateSyncButtonUi();
        });
      }), 8000);
    } catch (err) {
      setAuthMsg(`Không khởi động được đăng nhập: ${err.message}`, 'err');
    }
  }

  function progressDoc() {
    return fbDb.collection('progress').doc(fbUser.uid);
  }

  const firebaseBackend = {
    async read() {
      const snap = await withTimeout(progressDoc().get());
      if (!snap.exists) return null;
      const data = snap.data();
      return data && data.data ? JSON.parse(data.data) : null;
    },
    async write(progress) {
      await withTimeout(progressDoc().set({
        data: JSON.stringify(progress),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      }));
    },
  };

  const gistBackend = {
    read: gistFetch,
    write: gistPush,
  };

  function activeBackend() {
    if (fbUser && fbDb) return firebaseBackend;
    if (hasGistToken()) return gistBackend;
    return null;
  }

  // ---------- Sync engine ----------
  // Read the cloud copy, merge it with this device (highest progress wins),
  // apply the result locally and write it back if the cloud was behind.
  async function syncCore(backend) {
    const raw = await backend.read();
    const local = localProgress(); // taken after the await so recent taps are included
    const cloud = raw ? normalizeProgress(raw) : null;
    const merged = cloud ? mergeProgress(local, cloud) : local;
    const mergedSig = progressSig(merged);
    const pulled = mergedSig !== progressSig(local);
    if (pulled) applyProgress(merged);
    if (!cloud || mergedSig !== progressSig(cloud)) {
      await backend.write(merged);
    }
    return pulled;
  }

  let pushInFlight = null;
  function pushSafely() {
    const backend = activeBackend();
    if (!backend) return Promise.resolve();
    if (pushInFlight) return pushInFlight;
    pushInFlight = (async () => {
      try {
        const pulled = await syncCore(backend);
        updateSyncButtonUi(pulled ? 'Đã gộp bản mới' : 'Đã lưu');
        setTimeout(() => updateSyncButtonUi(), 1500);
      } catch {
        updateSyncButtonUi('Lỗi đồng bộ');
      } finally {
        pushInFlight = null;
      }
    })();
    return pushInFlight;
  }

  function scheduleCloudPush() {
    if (!activeBackend()) return;
    clearTimeout(syncTimer);
    syncBtnLabel.textContent = 'Đang lưu...';
    syncTimer = setTimeout(() => {
      syncTimer = null;
      pushSafely();
    }, 800);
  }

  function flushCloudPush() {
    if (noteTimer) {
      clearTimeout(noteTimer);
      noteTimer = null;
      saveHard();
    }
    if (!syncTimer) return;
    clearTimeout(syncTimer);
    syncTimer = null;
    pushSafely();
  }

  function parseSyncHash() {
    if (window.location.hash.startsWith('#sync=')) {
      try {
        const raw = atob(decodeURIComponent(window.location.hash.slice(6)));
        const parsed = JSON.parse(raw);
        if (parsed.gistId && parsed.token) {
          syncConfig = { gistId: parsed.gistId, token: parsed.token };
          localStorage.setItem(STORAGE_SYNC, JSON.stringify(syncConfig));
          history.replaceState(null, '', window.location.pathname + window.location.search);
          return true;
        }
      } catch {
        // Ignore malformed hash
      }
    }
    return false;
  }

  // Full sync with the quiz locked, used on startup, login and when the tab
  // comes back, so a stale screen can't be clicked before fresh data arrives.
  let syncInFlight = null;
  function syncFromCloud() {
    updateSyncButtonUi();
    const backend = activeBackend();
    if (!backend) return Promise.resolve(false);
    if (syncInFlight) return syncInFlight;
    syncInFlight = (async () => {
      clearTimeout(syncTimer);
      syncTimer = null;
      setSyncBusy(true);
      let pulled = false;
      try {
        if (pushInFlight) await pushInFlight;
        pulled = await syncCore(activeBackend() || backend);
        setSyncBusy(false);
        updateSyncButtonUi();
      } catch {
        setSyncBusy(false);
        updateSyncButtonUi('Lỗi đồng bộ');
      } finally {
        syncInFlight = null;
      }
      return pulled;
    })();
    return syncInFlight;
  }

  // ---------- Account UI ----------
  const accountLoggedOut = document.getElementById('accountLoggedOut');
  const accountLoggedIn = document.getElementById('accountLoggedIn');
  const accountNotConfigured = document.getElementById('accountNotConfigured');
  const accountEmail = document.getElementById('accountEmail');
  const authEmail = document.getElementById('authEmail');
  const authPassword = document.getElementById('authPassword');
  const authMsg = document.getElementById('authMsg');

  function setAuthMsg(text, type = '') {
    authMsg.textContent = text;
    authMsg.className = `sync-status-msg show ${type}`;
  }

  function renderAccountUi() {
    const configured = firebaseConfigured();
    accountNotConfigured.hidden = configured;
    accountLoggedOut.hidden = !configured || Boolean(fbUser);
    accountLoggedIn.hidden = !fbUser;
    if (fbUser) accountEmail.textContent = fbUser.email || fbUser.displayName || 'Tài khoản Google';
    updateSyncButtonUi();
  }

  const AUTH_ERRORS = {
    'auth/invalid-email': 'Email không hợp lệ.',
    'auth/missing-password': 'Hãy nhập mật khẩu.',
    'auth/weak-password': 'Mật khẩu phải có ít nhất 6 ký tự.',
    'auth/email-already-in-use': 'Email này đã được đăng ký. Hãy bấm Đăng nhập.',
    'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
    'auth/invalid-login-credentials': 'Sai email hoặc mật khẩu.',
    'auth/wrong-password': 'Sai email hoặc mật khẩu.',
    'auth/user-not-found': 'Chưa có tài khoản với email này. Hãy bấm Đăng ký.',
    'auth/too-many-requests': 'Thử sai quá nhiều lần. Đợi vài phút rồi thử lại.',
    'auth/network-request-failed': 'Lỗi mạng. Kiểm tra kết nối rồi thử lại.',
    'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
    'auth/popup-blocked': 'Trình duyệt chặn cửa sổ đăng nhập. Hãy dùng email/mật khẩu.',
    'auth/operation-not-allowed': 'Cách đăng nhập này chưa được bật trong Firebase.',
    'auth/unauthorized-domain': 'Tên miền này chưa được thêm vào Firebase (Authorized domains).',
  };

  function authErrorText(err) {
    return AUTH_ERRORS[err && err.code] || (err && err.message) || 'Lỗi không xác định.';
  }

  async function runAuth(action, pendingText) {
    if (!fbAuth) {
      setAuthMsg('Đăng nhập chưa sẵn sàng. Tải lại trang rồi thử lại.', 'err');
      return;
    }
    setAuthMsg(pendingText);
    try {
      await action();
      authPassword.value = '';
      setAuthMsg('Đã đăng nhập. Đang gộp tiến độ của máy này với tài khoản...', 'ok');
      await syncFromCloud();
      setAuthMsg(`Đã đồng bộ: ${mastered.size} / ${DATA.total} câu đã nhớ, lượt hiện tại ${answerCount(round)} / ${round ? round.keys.length : 0} câu đã làm.`, 'ok');
    } catch (err) {
      setAuthMsg(authErrorText(err), 'err');
    }
  }

  document.getElementById('btnLogin').onclick = () => runAuth(
    () => fbAuth.signInWithEmailAndPassword(authEmail.value.trim(), authPassword.value),
    'Đang đăng nhập...',
  );
  document.getElementById('btnRegister').onclick = () => runAuth(
    () => fbAuth.createUserWithEmailAndPassword(authEmail.value.trim(), authPassword.value),
    'Đang tạo tài khoản...',
  );
  document.getElementById('btnGoogleLogin').onclick = () => runAuth(
    () => fbAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider()),
    'Đang mở đăng nhập Google...',
  );
  document.getElementById('btnForgot').onclick = async () => {
    const email = authEmail.value.trim();
    if (!fbAuth || !email) {
      setAuthMsg('Nhập email trước rồi bấm Quên mật khẩu.', 'err');
      return;
    }
    try {
      await fbAuth.sendPasswordResetEmail(email);
      setAuthMsg('Đã gửi email đặt lại mật khẩu. Kiểm tra hộp thư (cả mục Spam).', 'ok');
    } catch (err) {
      setAuthMsg(authErrorText(err), 'err');
    }
  };
  document.getElementById('btnSyncNow').onclick = async () => {
    setAuthMsg('Đang đồng bộ...');
    const before = progressSig(localProgress());
    await syncFromCloud();
    const changed = before !== progressSig(localProgress());
    setAuthMsg(changed ? 'Đã nhận và gộp tiến độ mới từ tài khoản.' : 'Tiến độ đã khớp với tài khoản.', 'ok');
  };
  document.getElementById('btnLogout').onclick = async () => {
    flushCloudPush();
    if (pushInFlight) await pushInFlight;
    await fbAuth.signOut();
    setAuthMsg('Đã đăng xuất. Tiến độ vẫn giữ trên máy này.', 'ok');
  };

  btnSync.onclick = () => {
    syncGistIdInput.value = (syncConfig && syncConfig.gistId) || DEFAULT_GIST_ID;
    syncTokenInput.value = (syncConfig && syncConfig.token) || '';
    syncStatusMsg.className = 'sync-status-msg';
    syncModal.classList.remove('hidden');
  };

  document.getElementById('btnCloudPush').onclick = async () => {
    readSyncInputs();
    setSyncMsg('Đang ghi đè tiến độ máy này lên Gist...');
    try {
      await gistPush();
      setSyncMsg(`Đã đẩy ${mastered.size} / ${DATA.total} câu lên Gist thành công.`, 'ok');
    } catch (err) {
      setSyncMsg(`Lỗi: ${err.message}`, 'err');
    }
  };

  document.getElementById('btnCloudPull').onclick = async () => {
    readSyncInputs();
    setSyncMsg('Đang tải tiến độ từ Gist...');
    try {
      const cloud = await gistFetch();
      if (!cloud) throw new Error('Gist chưa có dữ liệu.');
      applyProgress(normalizeProgress(cloud));
      setSyncMsg(`Đã tải ${mastered.size} / ${DATA.total} câu từ Gist về máy.`, 'ok');
    } catch (err) {
      setSyncMsg(`Lỗi: ${err.message}`, 'err');
    }
  };

  document.getElementById('btnCloudMerge').onclick = async () => {
    readSyncInputs();
    setSyncMsg('Đang gộp tiến độ 2 bên (lấy tiến độ cao nhất)...');
    try {
      await syncCore(gistBackend);
      setSyncMsg(`Đã gộp và lưu ${mastered.size} / ${DATA.total} câu lên Gist.`, 'ok');
    } catch (err) {
      setSyncMsg(`Lỗi: ${err.message}`, 'err');
    }
  };

  document.getElementById('btnCopyIosLink').onclick = async () => {
    readSyncInputs();
    if (!syncConfig.token) {
      setSyncMsg('Hãy nhập GitHub Token trước khi tạo link đồng bộ iOS.', 'err');
      return;
    }
    const encoded = encodeURIComponent(btoa(JSON.stringify(syncConfig)));
    const base = window.location.protocol.startsWith('http') ? `${window.location.origin}${window.location.pathname}` : PAGES_URL;
    const link = `${base}?v=${Date.now()}#sync=${encoded}`;
    try {
      await navigator.clipboard.writeText(link);
      setSyncMsg('Đã copy link cài nhanh cho iOS! Gửi link này sang iPhone và mở bằng Safari.', 'ok');
    } catch {
      prompt('Copy link này gửi sang iPhone:', link);
    }
  };

  document.getElementById('btnExportJson').onclick = () => {
    const blob = new Blob([JSON.stringify({ ...localProgress(), updatedAt: Date.now() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pmg201c_fe_progress.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  document.getElementById('importJsonFile').onchange = async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data.mastered)) {
        mastered = new Set(data.mastered);
        if (data.masteredLog && typeof data.masteredLog === 'object') masteredLog = data.masteredLog;
        saveMastered();
      }
      if (data.round && Array.isArray(data.round.keys)) {
        round = data.round;
        saveRound();
      }
      if (data.hard && typeof data.hard === 'object') {
        hard = mergeHard(normalizeHard(data.hard), hard);
        saveHard();
      }
      if (data.wrong && typeof data.wrong === 'object') {
        wrong = mergeHard(normalizeWrong(data.wrong), wrong);
        saveWrong();
      }
      render();
      setSyncMsg(`Đã nhập ${mastered.size} / ${DATA.total} câu từ file JSON.`, 'ok');
    } catch {
      setSyncMsg('File JSON không hợp lệ.', 'err');
    }
    e.target.value = '';
  };

  // Init
  parseSyncHash();
  renderAccountUi();
  (async () => {
    const hasLocalRound = round && Array.isArray(round.keys) && round.keys.length > 0;
    if (hasLocalRound) {
      render();
    }
    await initFirebase();
    await syncFromCloud();
    fbStartupDone = true;
    if (!round || !Array.isArray(round.keys) || round.keys.length === 0) {
      startNewRound('unmastered', true);
    }
  })();

  // Safari restores old tabs without re-running startup code, so re-sync whenever
  // the app returns to the foreground, and flush pending saves when leaving.
  let lastHiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      lastHiddenAt = Date.now();
      flushCloudPush();
    } else if (Date.now() - lastHiddenAt > 1500) {
      syncFromCloud();
    }
  });
  window.addEventListener('pagehide', flushCloudPush);
  window.addEventListener('pageshow', e => {
    if (e.persisted) syncFromCloud();
  });
})();
