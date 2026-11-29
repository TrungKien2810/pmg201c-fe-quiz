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
  const STORAGE_CLOUD_BASE = 'pmg201c_fe_cloud_base_v1';
  const DEFAULT_GIST_ID = 'f0a2bf56bbab1396141cd49ecdae6d87';
  const PAGES_URL = 'https://trungkien2810.github.io/pmg201c-fe-quiz/';
  const AI_API_BASE = window.location.protocol.startsWith('http') ? '' : 'http://127.0.0.1:8765';
  const ROUND_SIZE = 50;

  let mastered = new Set(loadJson(STORAGE_MASTERED, []));
  let showImg = loadJson(STORAGE_SHOW_IMG, true);
  let theme = loadJson(STORAGE_THEME, 'dark');
  let aiModel = loadJson(STORAGE_AI_MODEL, 'Gemini 3.8 Flash (Low)');
  let syncConfig = loadJson(STORAGE_SYNC, { gistId: DEFAULT_GIST_ID, token: '' });
  let localUpdatedAt = loadJson(STORAGE_UPDATED_AT, 0);
  let syncTimer = null;
  let cloudBase = loadJson(STORAGE_CLOUD_BASE, null);
  let syncBusy = false;
  let aiOnline = null; // null | boolean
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
  const toggleImg = document.getElementById('toggleImg');

  // Modals
  const resetModal = document.getElementById('resetModal');
  const resetModalText = document.getElementById('resetModalText');
  const bankModal = document.getElementById('bankModal');
  const bankList = document.getElementById('bankList');
  const bankSearch = document.getElementById('bankSearch');
  let bankFilter = 'all';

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

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startNewRound(onlyUnmastered) {
    if (syncBusy) return;
    const pool = onlyUnmastered
      ? QUESTIONS.filter(q => !mastered.has(q.key))
      : QUESTIONS;

    if (pool.length === 0) {
      round = { keys: [], index: 0, answers: {} };
      saveRound();
      render();
      return;
    }

    const picked = shuffle(pool).slice(0, ROUND_SIZE).map(q => q.key);
    round = { keys: picked, index: 0, answers: {} };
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
      if (b1) b1.onclick = () => startNewRound(true);
      document.getElementById('emptyStartAll').onclick = () => startNewRound(false);
      return;
    }

    navigatorSection.style.display = 'block';
    const key = round.keys[round.index];
    const q = Q_BY_KEY[key];
    const ansRecord = round.answers[key];
    const isMastered = mastered.has(key);
    const isMulti = q.ans.length > 1;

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

        <div class="ai-box">
          <div class="ai-header">
            <div class="ai-title">
              ${ICONS.spark}
              <span>Hỏi AGY AI thêm kiến thức</span>
              <span id="aiStatusBadge" class="ai-status ${aiOnline === true ? 'online' : aiOnline === false ? 'offline' : ''}">
                ${aiOnline === true ? 'Đã kết nối AGY' : aiOnline === false ? 'Chưa bật bridge' : 'Đang kiểm tra...'}
              </span>
            </div>
            <select id="aiModelSelect" class="ai-model-select" title="Chọn model AGY">
              <option value="Gemini 3.8 Flash (Low)" ${aiModel === 'Gemini 3.8 Flash (Low)' ? 'selected' : ''}>Flash (Nhanh)</option>
              <option value="Gemini 3.8 Flash (Medium)" ${aiModel === 'Gemini 3.8 Flash (Medium)' ? 'selected' : ''}>Flash (Medium)</option>
              <option value="Gemini 4 Hydrogen (Medium)" ${aiModel === 'Gemini 4 Hydrogen (Medium)' ? 'selected' : ''}>Hydrogen (Sâu hơn)</option>
            </select>
          </div>
          <div class="ai-presets">
            <button class="btn-ai-chip" data-ai-preset="Giải thích sâu hơn bản chất PMBOK của câu này và cho 1 ví dụ thực tế dễ nhớ." ${aiLoading ? 'disabled' : ''}>${ICONS.bulb}<span>Giải thích sâu + Ví dụ</span></button>
            <button class="btn-ai-chip" data-ai-preset="Cho tôi mẹo nhớ nhanh (keyword) để gặp câu này là chọn đúng ngay không bị bẫy." ${aiLoading ? 'disabled' : ''}>${ICONS.bolt}<span>Mẹo nhớ nhanh</span></button>
            <button class="btn-ai-chip" data-ai-preset="Phân biệt rõ khái niệm ở đáp án đúng với các đáp án gây nhiễu còn lại." ${aiLoading ? 'disabled' : ''}>${ICONS.check}<span>Phân biệt đáp án nhiễu</span></button>
          </div>
          <div class="ai-input-row">
            <input type="text" id="aiPromptInput" class="ai-input" placeholder="Nhập câu hỏi thêm cho AGY AI (vd: Tại sao không chọn B?)..." ${aiLoading ? 'disabled' : ''}>
            <button id="btnAskAi" class="btn btn-primary" ${aiLoading ? 'disabled' : ''}>${aiLoading ? 'Đang hỏi...' : 'Hỏi AGY'}</button>
          </div>
          ${aiOnline === false ? `
            <div class="ai-offline-hint">
              <span>Trình duyệt chặn web tự chạy file <code>.bat</code>. Chạy <code>FE_Quiz/install_web_button.bat</code> <strong>1 lần</strong> để bật bằng nút bên cạnh, hoặc mở tay <code>FE_Quiz/start_ai.bat</code>.</span>
              <div class="ai-offline-actions">
                <button id="btnLaunchBridge" class="btn btn-secondary btn-sm">${ICONS.bolt}<span>Bật AGY AI</span></button>
                <button id="btnRetryBridge" class="btn btn-ghost btn-sm">${ICONS.refresh}<span>Kiểm tra lại</span></button>
              </div>
            </div>
          ` : ''}
          ${aiAnswers[key] ? `<div class="ai-response ${aiAnswers[key].ok ? '' : 'error'}">${formatAiText(aiAnswers[key].text)}</div>` : ''}
        </div>

        <div class="card-footer">
          <div class="nav-arrows">
            <button id="btnPrev" class="btn btn-ghost" ${round.index === 0 ? 'disabled' : ''}>Câu trước</button>
            <button id="btnNext" class="btn btn-primary" ${round.index >= round.keys.length - 1 ? 'disabled' : ''}>Câu tiếp theo</button>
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
    document.getElementById('btnNext').onclick = () => goTo(round.index + 1);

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
      if (txt) askAgy(q, txt);
    };
    aiInput.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const txt = aiInput.value.trim();
        if (txt) askAgy(q, txt);
      }
    };
    document.querySelectorAll('.btn-ai-chip').forEach(chip => {
      chip.onclick = () => askAgy(q, chip.dataset.aiPreset);
    });

    const btnLaunch = document.getElementById('btnLaunchBridge');
    if (btnLaunch) {
      btnLaunch.onclick = () => {
        window.location.href = 'agybridge://start';
        let tries = 0;
        const timer = setInterval(async () => {
          tries += 1;
          await checkAiHealth();
          if (aiOnline || tries >= 8) {
            clearInterval(timer);
            if (aiOnline) renderCard();
          }
        }, 1000);
      };
    }

    const btnRetry = document.getElementById('btnRetryBridge');
    if (btnRetry) {
      btnRetry.onclick = async () => {
        await checkAiHealth();
        renderCard();
      };
    }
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

  async function checkAiHealth() {
    try {
      const res = await fetch(`${AI_API_BASE}/api/health`);
      aiOnline = res.ok;
    } catch {
      aiOnline = false;
    }
    const badge = document.getElementById('aiStatusBadge');
    if (badge) {
      badge.className = `ai-status ${aiOnline ? 'online' : 'offline'}`;
      badge.textContent = aiOnline ? 'Đã kết nối AGY' : 'Chưa bật bridge';
    }
  }

  async function askAgy(q, promptText) {
    if (aiLoading) return;
    aiLoading = true;
    aiAnswers[q.key] = { ok: true, text: 'Đang gửi câu hỏi tới tài khoản AGY của bạn...' };
    renderCard();

    try {
      const res = await fetch(`${AI_API_BASE}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: buildQuestionContext(q),
          prompt: promptText,
          model: aiModel,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        aiOnline = true;
        aiAnswers[q.key] = { ok: true, text: data.answer };
      } else {
        aiAnswers[q.key] = { ok: false, text: `Lỗi từ AGY: ${data.error || 'Không xác định'}` };
      }
    } catch {
      aiOnline = false;
      aiAnswers[q.key] = {
        ok: false,
        text: 'Không kết nối được AGY AI Bridge (http://127.0.0.1:8765). Hãy chạy file FE_Quiz/start_ai.bat trước nhé!',
      };
    } finally {
      aiLoading = false;
      renderCard();
    }
  }

  function goTo(idx) {
    if (syncBusy || !round || idx < 0 || idx >= round.keys.length) return;
    round.index = idx;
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
      if (idx === round.index) cls += ' current';
      if (ans) cls += ans.isCorrect ? ' correct' : ' wrong';
      if (mastered.has(key)) cls += ' mastered';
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

    const filtered = QUESTIONS.filter(q => {
      const isM = mastered.has(q.key);
      if (bankFilter === 'mastered' && !isM) return false;
      if (bankFilter === 'unmastered' && isM) return false;
      if (qStr) {
        const hay = `${q.num} ${q.exam} ${q.q}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    });

    bankList.innerHTML = filtered.map(q => {
      const isM = mastered.has(q.key);
      return `
        <div class="bank-item">
          <div class="bank-item-main">
            <div class="bank-item-meta">PDF #${q.num} • ${escapeHtml(q.exam)} (câu ${q.origNum}) • Đáp án: <strong>${q.ans.join(', ')}</strong></div>
            <div>${escapeHtml(q.q)}</div>
          </div>
          <div class="bank-item-actions">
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
  }

  function render() {
    renderStats();
    renderCard();
    renderGrid();
  }

  // Topbar events
  document.getElementById('btnStartUnmastered').onclick = () => startNewRound(true);
  document.getElementById('btnStartAll').onclick = () => startNewRound(false);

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
    const configured = Boolean(syncConfig && syncConfig.gistId && syncConfig.token);
    btnSync.classList.toggle('btn-sync-online', configured);
    syncBtnLabel.textContent = label || (configured ? 'Cloud: Bật' : 'Cloud Sync');
  }

  function readSyncInputs() {
    syncConfig = {
      gistId: (syncGistIdInput.value || '').trim() || DEFAULT_GIST_ID,
      token: (syncTokenInput.value || '').trim(),
    };
    localStorage.setItem(STORAGE_SYNC, JSON.stringify(syncConfig));
    updateSyncButtonUi();
  }

  function isSyncConfigured() {
    return Boolean(syncConfig && syncConfig.gistId && syncConfig.token);
  }

  // cloudBase = the cloud `updatedAt` this device last pulled or pushed.
  // If the cloud's updatedAt differs from it, another device has written since.
  function setCloudBase(value) {
    cloudBase = typeof value === 'number' ? value : 0;
    localStorage.setItem(STORAGE_CLOUD_BASE, JSON.stringify(cloudBase));
  }

  function hasUnpushedLocal() {
    return localUpdatedAt > (cloudBase || 0);
  }

  function setSyncBusy(busy) {
    syncBusy = busy;
    mainContent.classList.toggle('is-syncing', busy);
    navigatorSection.classList.toggle('is-syncing', busy);
    if (busy) syncBtnLabel.textContent = 'Đang đồng bộ...';
  }

  async function gistFetch() {
    if (!isSyncConfigured()) {
      throw new Error('Thiếu Gist ID hoặc GitHub Token.');
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`, {
        headers: {
          Authorization: `Bearer ${syncConfig.token}`,
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (!res.ok) {
        throw new Error(`GitHub API lỗi ${res.status}`);
      }
      const gist = await res.json();
      const file = gist.files && (gist.files['pmg201c_fe_progress.json'] || Object.values(gist.files)[0]);
      if (!file || !file.content) return { mastered: [], round: null, updatedAt: 0 };
      const data = JSON.parse(file.content);
      if (typeof data.updatedAt !== 'number') data.updatedAt = 0;
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function gistPush() {
    if (!isSyncConfigured()) {
      throw new Error('Thiếu Gist ID hoặc GitHub Token.');
    }
    if (!localUpdatedAt) touchUpdatedAt();
    const pushedAt = localUpdatedAt;
    const payload = {
      mastered: [...mastered],
      round,
      updatedAt: pushedAt,
    };
    const body = JSON.stringify({
      files: {
        'pmg201c_fe_progress.json': {
          content: JSON.stringify(payload),
        },
      },
    });
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${syncConfig.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body,
      // Lets the request finish while the tab is being hidden/closed (64KB body limit).
      keepalive: body.length < 60000,
    });
    if (!res.ok) {
      throw new Error(`GitHub API lỗi ${res.status}`);
    }
    setCloudBase(pushedAt);
  }

  // Replace local state with the cloud copy. mergeMastered keeps local "đã nhớ" marks too.
  function applyCloud(cloud, mergeMastered) {
    if (Array.isArray(cloud.mastered)) {
      mastered = new Set(mergeMastered ? [...mastered, ...cloud.mastered] : cloud.mastered);
      saveMastered(true);
    }
    if (cloud.round && Array.isArray(cloud.round.keys)) {
      round = cloud.round;
      pendingMulti.clear();
      saveRound(true);
    }
    localUpdatedAt = cloud.updatedAt || Date.now();
    localStorage.setItem(STORAGE_UPDATED_AT, JSON.stringify(localUpdatedAt));
    setCloudBase(cloud.updatedAt || 0);
    render();
  }

  // Push local changes, but never overwrite a newer write from another device:
  // if the cloud changed since our last sync, adopt the cloud copy instead.
  let pushInFlight = null;
  function pushSafely() {
    if (!isSyncConfigured()) return Promise.resolve();
    if (pushInFlight) return pushInFlight;
    pushInFlight = (async () => {
      try {
        const cloud = await gistFetch();
        if (cloudBase !== null && cloud.updatedAt !== cloudBase) {
          applyCloud(cloud, true);
          updateSyncButtonUi('Cloud: Đã nhận bản mới');
        } else {
          await gistPush();
          updateSyncButtonUi('Cloud: Đã lưu');
        }
        setTimeout(() => updateSyncButtonUi(), 1500);
      } catch {
        updateSyncButtonUi('Cloud: Lỗi');
      } finally {
        pushInFlight = null;
      }
    })();
    return pushInFlight;
  }

  function scheduleCloudPush() {
    if (!isSyncConfigured()) return;
    clearTimeout(syncTimer);
    syncBtnLabel.textContent = 'Đang lưu...';
    syncTimer = setTimeout(() => {
      syncTimer = null;
      pushSafely();
    }, 800);
  }

  function flushCloudPush() {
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

  // Pull from the cloud when it changed since our last sync, otherwise push
  // unsent local changes. The quiz is locked while this runs so a stale screen
  // cannot be clicked and pushed over newer progress from another device.
  let syncInFlight = null;
  function syncFromCloud(forcePull = false) {
    updateSyncButtonUi();
    if (!isSyncConfigured()) return Promise.resolve(false);
    if (syncInFlight) return syncInFlight;
    syncInFlight = (async () => {
      clearTimeout(syncTimer);
      syncTimer = null;
      setSyncBusy(true);
      let pulled = false;
      try {
        if (pushInFlight) await pushInFlight;
        const cloud = await gistFetch();
        let base = cloudBase;
        if (base === null) {
          // First run after this update: fall back to the old timestamp comparison once.
          base = cloud.updatedAt > localUpdatedAt ? -1 : cloud.updatedAt;
        }
        const cloudChanged = cloud.updatedAt !== base;
        const cloudHasData = (Array.isArray(cloud.mastered) && cloud.mastered.length > 0)
          || (cloud.round && Array.isArray(cloud.round.keys));
        if (cloudHasData && (forcePull || cloudChanged || !localUpdatedAt)) {
          applyCloud(cloud, forcePull || hasUnpushedLocal());
          pulled = true;
        } else if (hasUnpushedLocal()) {
          await gistPush();
        } else {
          setCloudBase(cloud.updatedAt);
        }
        setSyncBusy(false);
        updateSyncButtonUi('Cloud: Bật');
      } catch {
        setSyncBusy(false);
        updateSyncButtonUi('Cloud: Lỗi');
      } finally {
        syncInFlight = null;
      }
      return pulled;
    })();
    return syncInFlight;
  }

  btnSync.onclick = () => {
    syncGistIdInput.value = (syncConfig && syncConfig.gistId) || DEFAULT_GIST_ID;
    syncTokenInput.value = (syncConfig && syncConfig.token) || '';
    syncStatusMsg.className = 'sync-status-msg';
    syncModal.classList.remove('hidden');
  };

  document.getElementById('btnCloudPush').onclick = async () => {
    readSyncInputs();
    setSyncMsg('Đang đẩy tiến độ lên Cloud...');
    try {
      await gistPush();
      setSyncMsg(`Đã đẩy ${mastered.size} / ${DATA.total} câu lên Cloud thành công.`, 'ok');
    } catch (err) {
      setSyncMsg(`Lỗi: ${err.message}`, 'err');
    }
  };

  document.getElementById('btnCloudPull').onclick = async () => {
    readSyncInputs();
    setSyncMsg('Đang tải tiến độ từ Cloud...');
    try {
      const cloud = await gistFetch();
      mastered = new Set(Array.isArray(cloud.mastered) ? cloud.mastered : []);
      if (cloud.round && Array.isArray(cloud.round.keys)) round = cloud.round;
      localUpdatedAt = cloud.updatedAt || Date.now();
      setCloudBase(cloud.updatedAt || 0);
      saveMastered(true);
      saveRound(true);
      localStorage.setItem(STORAGE_UPDATED_AT, JSON.stringify(localUpdatedAt));
      render();
      setSyncMsg(`Đã tải ${mastered.size} / ${DATA.total} câu từ Cloud về máy.`, 'ok');
    } catch (err) {
      setSyncMsg(`Lỗi: ${err.message}`, 'err');
    }
  };

  document.getElementById('btnCloudMerge').onclick = async () => {
    readSyncInputs();
    setSyncMsg('Đang gộp tiến độ 2 bên...');
    try {
      const cloud = await gistFetch();
      const cloudMastered = Array.isArray(cloud.mastered) ? cloud.mastered : [];
      mastered = new Set([...mastered, ...cloudMastered]);
      if ((!round || !round.keys || round.keys.length === 0) && cloud.round && Array.isArray(cloud.round.keys)) {
        round = cloud.round;
      }
      touchUpdatedAt();
      saveMastered(true);
      saveRound(true);
      await gistPush();
      render();
      setSyncMsg(`Đã gộp và lưu ${mastered.size} / ${DATA.total} câu lên Cloud.`, 'ok');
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
    const blob = new Blob([JSON.stringify({ mastered: [...mastered], round, updatedAt: Date.now() }, null, 2)], { type: 'application/json' });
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
        saveMastered();
      }
      if (data.round && Array.isArray(data.round.keys)) {
        round = data.round;
        saveRound();
      }
      render();
      setSyncMsg(`Đã nhập ${mastered.size} / ${DATA.total} câu từ file JSON.`, 'ok');
    } catch {
      setSyncMsg('File JSON không hợp lệ.', 'err');
    }
    e.target.value = '';
  };

  // Init
  const fromSyncHash = parseSyncHash();
  checkAiHealth();
  (async () => {
    const hasLocalRound = round && Array.isArray(round.keys) && round.keys.length > 0;
    if (hasLocalRound) {
      render();
    }
    const pulled = await syncFromCloud(fromSyncHash);
    if (!round || !Array.isArray(round.keys) || round.keys.length === 0) {
      if (!pulled) startNewRound(true);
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
      syncFromCloud(false);
    }
  });
  window.addEventListener('pagehide', flushCloudPush);
  window.addEventListener('pageshow', e => {
    if (e.persisted) syncFromCloud(false);
  });
})();
