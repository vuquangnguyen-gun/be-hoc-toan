/* Bé Học Toán — giao diện và điều khiển bài học */
(function () {
  'use strict';
  const L = window.BHT;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('debug');
  const MUTE = params.has('mute');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  const PRAISE = ['Đúng rồi!', 'Giỏi quá!', 'Chính xác!', 'Đúng rồi, con giỏi lắm!', 'Tuyệt vời!'];
  const WRONG = ['Chưa đúng rồi. Con nghĩ lại nhé.', 'Chưa đúng. Con thử lại nhé.'];
  const BIG_PRAISE = ['Con giỏi quá!', 'Hoan hô con!', 'Con làm tốt lắm!'];

  /* ================= Lưu trữ ================= */
  const store = {
    get(k, d) {
      try { const v = localStorage.getItem('bht.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem('bht.' + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } },
  };
  const DEFAULTS = { voice: '', rate: 0.9, autoListen: true, showText: true, showHeard: true, parentButtons: true, carry: 'mix' };
  const settings = Object.assign({}, DEFAULTS, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);
  let dict = store.get('dict', null);
  if (!dict || typeof dict !== 'object') dict = {};
  dict.tokens = dict.tokens || {};
  dict.phrases = dict.phrases || [];
  const saveDict = () => store.set('dict', dict);
  let stars = +store.get('stars', 0) || 0;

  /* ================= Môi trường ================= */
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hasTTS = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';

  function micErrorText(err) {
    switch (err) {
      case 'not-allowed':
      case 'service-not-allowed':
        if (isIOS) {
          return isStandalone
            ? 'Khi mở từ màn hình chính, iPad có thể không cho nghe. Hãy mở link bằng Safari.'
            : 'Hãy cho phép micro, và bật Đọc chính tả trong Cài đặt của iPad.';
        }
        return 'Hãy cho phép trang này dùng micro.';
      case 'network': return 'Cần có mạng Internet để app nghe được giọng nói.';
      case 'audio-capture': return 'Không tìm thấy micro.';
      case 'language-not-supported': return 'Thiết bị chưa hỗ trợ nghe tiếng Việt.';
      case 'no-speech': return 'Chưa nghe thấy gì. Con bấm micro rồi nói nhé.';
      case 'aborted': return '';
      case 'unsupported': return 'Trình duyệt này không nghe được giọng nói. Bố mẹ chấm bằng nút ✓ / ✗.';
      default: return 'Chưa nghe được. Con bấm micro rồi nói lại nhé.';
    }
  }

  /* ================= Đọc thành tiếng ================= */
  const tts = {
    voices: [],
    finishCurrent: null,
    init() {
      if (!hasTTS) return;
      const load = () => {
        this.voices = window.speechSynthesis.getVoices().filter((v) => /^vi([-_]|$)/i.test(v.lang));
        renderVoiceSelect();
      };
      load();
      try { window.speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { window.speechSynthesis.onvoiceschanged = load; }
    },
    voice() {
      return this.voices.find((v) => v.name === settings.voice) ||
        this.voices.find((v) => /^vi[-_]VN/i.test(v.lang)) || this.voices[0] || null;
    },
    speak(text) {
      return new Promise((resolve) => {
        this.stop();
        if (!text) { resolve(); return; }
        if (MUTE || !hasTTS) { setTimeout(resolve, MUTE ? 30 : 250); return; }
        const synth = window.speechSynthesis;
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'vi-VN';
        const v = this.voice();
        if (v) u.voice = v;
        u.rate = settings.rate;
        let done = false;
        let timer = null;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          if (this.finishCurrent === finish) this.finishCurrent = null;
          resolve();
        };
        // phòng khi trình duyệt không báo "đọc xong"
        timer = setTimeout(finish, 3000 + (text.length * 130) / settings.rate);
        u.onend = finish;
        u.onerror = finish;
        this.finishCurrent = finish;
        try { synth.resume(); } catch (e) { /* bỏ qua */ }
        synth.speak(u);
      });
    },
    stop() {
      const f = this.finishCurrent;
      this.finishCurrent = null;
      if (hasTTS && !MUTE) {
        try {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) window.speechSynthesis.cancel();
        } catch (e) { /* bỏ qua */ }
      }
      if (f) f();
    },
    get busy() { return !!this.finishCurrent; },
  };

  /* ================= Nghe giọng nói ================= */
  const stt = {
    supported: !!SR,
    rec: null,
    listening: false,
    listen(onInterim) {
      return new Promise((resolve) => {
        if (!SR) { resolve({ alts: [], error: 'unsupported' }); return; }
        let rec;
        try { rec = new SR(); } catch (e) { resolve({ alts: [], error: 'unsupported' }); return; }
        this.rec = rec;
        this.listening = true;
        rec.lang = 'vi-VN';
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 5;
        let alts = [], text = '', error = null, done = false;
        let silence = null, hardStop = null, overall = null;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(silence); clearTimeout(overall); clearTimeout(hardStop);
          if (this.rec === rec) { this.rec = null; this.listening = false; }
          const list = alts.length ? alts : text ? [text] : [];
          resolve({ alts: list, error: list.length ? null : error || 'no-speech' });
        };
        const stop = () => {
          try { rec.stop(); } catch (e) { /* bỏ qua */ }
          clearTimeout(hardStop);
          hardStop = setTimeout(finish, 1500);
        };
        overall = setTimeout(stop, 10000);
        rec.onresult = (e) => {
          const res = e.results;
          let joined = '';
          for (let i = 0; i < res.length; i++) joined += (i ? ' ' : '') + res[i][0].transcript;
          text = joined.replace(/\s+/g, ' ').trim();
          const last = res[res.length - 1];
          if (last && last.isFinal) {
            alts = res.length === 1 ? Array.from(res[0]).map((a) => a.transcript.trim()).filter(Boolean) : [text];
          }
          if (onInterim) onInterim(text);
          clearTimeout(silence);
          silence = setTimeout(stop, last && last.isFinal ? 400 : 1800);
        };
        rec.onerror = (e) => { error = e.error || 'error'; };
        rec.onend = finish;
        try { rec.start(); } catch (e) { error = 'start-failed'; finish(); }
      });
    },
    stop() { if (this.rec) { try { this.rec.stop(); } catch (e) { /* bỏ qua */ } } },
    abort() { if (this.rec) { try { this.rec.abort(); } catch (e) { /* bỏ qua */ } } },
  };

  /* ================= Màn hình ================= */
  let screen = 'start';
  function show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + id));
    screen = id;
    window.scrollTo(0, 0);
  }
  function updateStars(bump) {
    $$('.star-count').forEach((e) => { e.textContent = stars; });
    if (bump) $$('.star-pill').forEach((p) => { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); });
  }

  /* ================= Điều khiển luồng ================= */
  class Cancel extends Error {}
  let runId = 0;
  function newRun() {
    const id = ++runId;
    return { check() { if (id !== runId) throw new Cancel(); } };
  }
  const waiters = new Map();
  function waitFor(name) {
    const old = waiters.get(name);
    if (old) old.reject(new Cancel());
    const p = new Promise((resolve, reject) => waiters.set(name, { resolve, reject }));
    p.catch(() => {});
    return p;
  }
  function fire(name, value) {
    const w = waiters.get(name);
    if (!w) return false;
    waiters.delete(name);
    w.resolve(value);
    return true;
  }
  function stopEverything() {
    runId++;
    waiters.forEach((w) => w.reject(new Cancel()));
    waiters.clear();
    currentAsk = null;
    tts.stop();
    stt.abort();
    mode = 'idle';
  }

  /* ================= Bảng tính ================= */
  const board = $('#board');
  const tray = $('#tray');
  let P = null;               // bài đang làm
  let mode = 'idle';          // 'place' | 'answer' | 'write' | 'idle'
  let placeRowName = null;
  let selCol = 0;
  let writeCol = null;
  let pickedTile = null;

  function buildBoard(p) {
    board.innerHTML = '';
    board.style.setProperty('--n', p.n);
    const sign = document.createElement('div');
    sign.className = 'sign ' + (p.op === '+' ? 'plus' : 'minus');
    sign.setAttribute('aria-label', L.opWord(p.op));
    board.appendChild(sign);
    const rows = { top: 1, bottom: 2, answer: 4 };
    Object.keys(rows).forEach((row) => {
      for (let k = 0; k < p.n; k++) {
        const box = document.createElement('div');
        box.className = 'box ' + row;
        box.dataset.row = row;
        box.dataset.col = String(p.n - 1 - k);
        box.style.gridRow = rows[row];
        box.style.gridColumn = String(2 + k);
        board.appendChild(box);
      }
    });
    const line = document.createElement('div');
    line.className = 'line';
    board.appendChild(line);
  }
  const boxOf = (row, col) => board.querySelector('.box[data-row="' + row + '"][data-col="' + col + '"]');
  const rowBoxes = (row) => Array.from(board.querySelectorAll('.box[data-row="' + row + '"]'));
  const answerBoxes = () => rowBoxes('answer');

  // Vùng làm việc: 'tray' (xếp số), 'keypad' (điền số) hoặc 'none' (cô hỏi — chỉ hiện micro)
  function setWork(m) {
    $('#work').className = 'work mode-' + m;
    $('#voice').classList.toggle('hide', m !== 'none');
  }
  function setPhase(t) { $('#phase-pill').textContent = t || ''; }

  function bubble(text, tone) {
    $('#bubble-text').textContent = text;
    const b = $('#bubble');
    b.classList.remove('tone-ok', 'tone-bad', 'tone-unclear');
    if (tone) b.classList.add('tone-' + tone);
    b.classList.toggle('text-off', !settings.showText);
  }

  function voiceUI(state, label, warn) {
    const v = $('#voice');
    v.classList.toggle('off', state === 'off');
    v.classList.toggle('listening', state === 'listening');
    v.classList.toggle('no-parent', !(settings.parentButtons || !stt.supported));
    v.classList.toggle('no-mic', !stt.supported);
    const lab = $('#mic-label');
    let t = label;
    if (!t) {
      if (state === 'listening') t = 'Cô đang nghe…';
      else if (state === 'off') t = 'Nghe cô nói nhé…';
      else t = stt.supported ? 'Bấm micro để trả lời' : 'Con trả lời to, bố mẹ chấm nhé';
    }
    lab.textContent = t;
    lab.classList.toggle('warn', !!warn);
  }
  function heardUI(text, interim) {
    const h = $('#heard');
    if (!settings.showHeard || !text) { h.textContent = ''; return; }
    h.textContent = (interim ? '… ' : 'App nghe được: ') + '“' + text + '”';
    h.classList.toggle('interim', !!interim);
  }

  /* ----- Xếp số (kéo thả hoặc chạm) ----- */
  function makeTile(d) {
    const t = document.createElement('div');
    t.className = 'tile';
    t.dataset.d = String(d);
    t.textContent = String(d);
    return t;
  }
  function shuffledDigits(value) {
    const ds = String(value).split('').map(Number);
    if (ds.length < 2) return ds;
    let s;
    do {
      s = ds.slice();
      for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = s[i]; s[i] = s[j]; s[j] = t; }
    } while (s.join('') === ds.join(''));
    return s;
  }
  function setupPlacement(row, value) {
    mode = 'place';
    placeRowName = row;
    setPicked(null);
    tray.innerHTML = '';
    shuffledDigits(value).forEach((d) => tray.appendChild(makeTile(d)));
    rowBoxes(row).forEach((b) => { b.innerHTML = ''; b.classList.remove('ok', 'bad', 'locked'); });
    $$('#board .box').forEach((b) => b.classList.toggle('active-row', b.dataset.row === row));
    setWork('tray');
    updateDone();
  }
  function lockPlacement() {
    mode = 'idle';
    setPicked(null);
    $$('#board .box').forEach((b) => b.classList.remove('active-row', 'drop-hover'));
    updateDone();
  }
  function placementCorrect(row) {
    const exp = row === 'top' ? P.ad : P.bd;
    return rowBoxes(row).every((b) => {
      const t = b.querySelector('.tile');
      const v = t ? +t.dataset.d : null;
      const e = exp[+b.dataset.col];
      return v === (e == null ? null : e);
    });
  }
  function markRow(row, cls) {
    rowBoxes(row).forEach((b) => {
      b.classList.remove('ok', 'bad');
      if (cls && b.querySelector('.tile')) b.classList.add(cls);
    });
  }
  function setPicked(t) {
    $$('.tile.picked').forEach((x) => x.classList.remove('picked'));
    pickedTile = t;
    if (t) t.classList.add('picked');
  }
  function putTile(tile, box) {
    if (tile.parentElement === box) return;
    const existing = box.querySelector('.tile');
    const from = tile.parentElement;
    if (existing) {
      if (from && from.classList.contains('box')) from.appendChild(existing);
      else tray.appendChild(existing);
    }
    box.appendChild(tile);
  }
  function onTileTap(tile) {
    if (tile.parentElement && tile.parentElement.classList.contains('box')) {
      tray.appendChild(tile);
      setPicked(null);
      updateDone();
      return;
    }
    setPicked(pickedTile === tile ? null : tile);
  }
  function dropTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    const box = el && el.closest ? el.closest('.box') : null;
    return box && mode === 'place' && box.dataset.row === placeRowName ? box : null;
  }

  let drag = null;
  document.addEventListener('pointerdown', (e) => {
    if (mode !== 'place') return;
    const tile = e.target.closest && e.target.closest('.tile');
    if (!tile || tile.classList.contains('drag-ghost')) return;
    const parent = tile.parentElement;
    if (parent.classList.contains('box') && parent.dataset.row !== placeRowName) return;
    e.preventDefault();
    drag = { tile: tile, x: e.clientX, y: e.clientY, moved: false, ghost: null, id: e.pointerId };
    try { tile.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.moved = true;
      const r = drag.tile.getBoundingClientRect();
      const g = drag.tile.cloneNode(true);
      g.classList.remove('picked');
      g.classList.add('drag-ghost');
      g.style.width = r.width + 'px';
      g.style.height = r.height + 'px';
      document.body.appendChild(g);
      drag.ghost = g;
      drag.tile.classList.add('ghosted');
      setPicked(null);
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    const box = dropTarget(e.clientX, e.clientY);
    $$('#board .box.drop-hover').forEach((b) => { if (b !== box) b.classList.remove('drop-hover'); });
    if (box) box.classList.add('drop-hover');
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    $$('#board .box.drop-hover').forEach((b) => b.classList.remove('drop-hover'));
    if (!d.moved) { if (e.type === 'pointerup' && mode === 'place') onTileTap(d.tile); return; }
    d.ghost.remove();
    d.tile.classList.remove('ghosted');
    if (e.type === 'pointerup' && mode === 'place') {
      const box = dropTarget(e.clientX, e.clientY);
      if (box) putTile(d.tile, box);
      else if (d.tile.parentElement.classList.contains('box')) tray.appendChild(d.tile);
    }
    updateDone();
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  board.addEventListener('click', (e) => {
    const box = e.target.closest('.box');
    if (!box) return;
    if (mode === 'place' && box.dataset.row === placeRowName) {
      if (e.target.closest('.tile')) return;
      if (pickedTile) { putTile(pickedTile, box); setPicked(null); updateDone(); }
      return;
    }
    if (mode === 'answer' && box.dataset.row === 'answer') { selCol = +box.dataset.col; renderSel(); }
  });

  /* ----- Điền kết quả ----- */
  function setAnswer(col, v, cls) {
    const b = boxOf('answer', col);
    if (!b) return;
    b.classList.remove('ok', 'bad');
    if (v == null) { delete b.dataset.v; b.textContent = ''; }
    else { b.dataset.v = String(v); b.textContent = String(v); }
    if (cls) b.classList.add(cls);
  }
  function renderSel() {
    answerBoxes().forEach((b) => {
      const c = +b.dataset.col;
      b.classList.toggle('sel', (mode === 'answer' && c === selCol) || (mode === 'write' && c === writeCol));
    });
  }
  function setupAnswer() {
    mode = 'answer';
    selCol = 0;
    writeCol = null;
    for (let c = 0; c < P.n; c++) setAnswer(c, null);
    setWork('keypad');
    renderSel();
    updateDone();
  }
  const answerFilled = () => answerBoxes().every((b) => b.dataset.v != null);
  const answerCorrect = () => answerBoxes().every((b) => +b.dataset.v === P.rd[+b.dataset.col]);
  function focusCol(col) {
    $$('#board .box').forEach((b) => b.classList.toggle('focus', col != null && +b.dataset.col === col));
  }

  $('#keypad').addEventListener('click', (e) => {
    const k = e.target.closest('[data-key]');
    if (!k) return;
    const key = k.dataset.key;
    if (mode === 'answer') {
      if (key === 'del') {
        const b = boxOf('answer', selCol);
        if (b && b.dataset.v == null && selCol > 0) selCol--;
        setAnswer(selCol, null);
      } else {
        setAnswer(selCol, +key);
        if (selCol < P.n - 1) selCol++;
      }
      renderSel();
      updateDone();
    } else if (mode === 'write' && writeCol != null) {
      if (key === 'del') { setAnswer(writeCol, null); return; }
      setAnswer(writeCol, +key);
      fire('digit', +key);
    }
  });

  function updateDone() {
    let showBtn = false;
    if (mode === 'place') showBtn = tray.children.length === 0;
    else if (mode === 'answer') showBtn = answerFilled();
    const btn = $('#btn-done');
    btn.classList.toggle('hidden', !showBtn);
    btn.classList.toggle('pulse', showBtn);
  }
  $('#btn-done').addEventListener('click', () => {
    if (mode === 'place' && tray.children.length === 0) fire('placeDone');
    else if (mode === 'answer' && answerFilled()) fire('answerDone');
  });

  /* ================= Hỏi – nghe – chấm ================= */
  let currentAsk = null;     // câu hỏi đang chờ bé trả lời
  let lastHeard = null;      // { step, text }
  let lastSpoken = '';
  let autoBroken = false;    // trình duyệt không cho tự bật micro -> bé bấm nút

  async function say(run, text, tone) {
    run.check();
    bubble(text, tone);
    lastSpoken = text;
    await tts.speak(text);
    run.check();
  }

  function expectAnswer(step) {
    currentAsk = step;
    voiceUI('await');
    return waitFor('answer');
  }
  function maybeAutoListen(step) {
    if (!settings.autoListen || autoBroken || MUTE || !stt.supported) return;
    setTimeout(() => { if (currentAsk === step && !stt.listening && !tts.busy) startListening(false); }, 250);
  }
  async function startListening(byUser) {
    const step = currentAsk;
    if (!step || stt.listening) return;
    tts.stop();
    voiceUI('listening');
    heardUI('');
    const r = await stt.listen((t) => { if (currentAsk === step) heardUI(t, true); });
    if (currentAsk !== step) return;
    if (!r.alts.length) {
      if (r.error === 'aborted') { voiceUI('await'); return; }
      // Trình duyệt không cho tự bật micro (đòi bé phải chạm) -> từ giờ chờ bé bấm nút micro
      if (!byUser && (r.error === 'not-allowed' || r.error === 'service-not-allowed')) {
        autoBroken = true;
        voiceUI('await');
        return;
      }
      const msg = micErrorText(r.error);
      voiceUI('await', msg, r.error !== 'no-speech');
      return;
    }
    heardUI(r.alts[0]);
    lastHeard = { step: step, text: r.alts[0] };
    submitAnswer(L.evaluate(r.alts, step.spec, dict), r.alts[0]);
  }
  function submitAnswer(res, heard) {
    if (!currentAsk) return;
    currentAsk = null;
    voiceUI('off');
    fire('answer', Object.assign({ heard: heard || '' }, res));
  }
  function typedAnswer(text) {
    if (!currentAsk) return false;
    heardUI(text);
    lastHeard = { step: currentAsk, text: text };
    submitAnswer(L.evaluate([text], currentAsk.spec, dict), text);
    return true;
  }

  $('#btn-mic').addEventListener('click', () => {
    if (stt.listening) { stt.stop(); return; }
    if (currentAsk) startListening(true);
  });
  $('#btn-ok').addEventListener('click', () => {
    if (!currentAsk) return;
    stt.abort();
    submitAnswer({ status: 'correct', byParent: true }, lastHeard ? lastHeard.text : '');
  });
  $('#btn-no').addEventListener('click', () => {
    if (!currentAsk) return;
    stt.abort();
    submitAnswer({ status: 'wrong', byParent: true }, lastHeard ? lastHeard.text : '');
  });
  $('#btn-replay').addEventListener('click', () => {
    if (tts.busy || !lastSpoken) return;
    stt.abort();
    const step = currentAsk;
    tts.speak(lastSpoken).then(() => { if (step && currentAsk === step) maybeAutoListen(step); });
  });

  function offerLearn(step) {
    if (!lastHeard || lastHeard.step !== step || !lastHeard.text) return;
    const heard = lastHeard.text;
    const r = L.learnForSpec(dict, heard, step.spec);
    if (!r.ok) return;
    toast('Ghi nhớ: bé nói “' + heard + '” nghĩa là “' + r.target + '”?', [
      { label: 'Ghi nhớ', fn: () => { dict.tokens = r.dict.tokens; dict.phrases = r.dict.phrases; saveDict(); toast('Đã ghi nhớ cách bé nói ✓', [], 1800); } },
      { label: 'Bỏ qua', secondary: true },
    ], 10000);
  }

  async function askStep(run, step) {
    let cur = step;
    let speech = step.text;
    let tone = null;
    lastHeard = null;
    for (;;) {
      const answer = expectAnswer(cur);
      await say(run, speech, tone);
      maybeAutoListen(cur);
      const ans = await answer;
      run.check();
      if (ans.status === 'correct') {
        if (ans.byParent) offerLearn(cur);
        await say(run, pick(PRAISE), 'ok');
        return;
      }
      if (ans.status === 'wrong') {
        speech = pick(WRONG) + ' ' + step.text;
        tone = 'bad';
      } else if (ans.status === 'incomplete') {
        speech = ans.followUp || 'Con nói rõ hơn nhé.';
        tone = 'unclear';
        if (ans.relax) cur = Object.assign({}, cur, { spec: Object.assign({}, cur.spec, ans.relax) });
      } else {
        speech = 'Cô chưa nghe rõ. ' + step.text;
        tone = 'unclear';
      }
    }
  }

  async function writeStep(run, step) {
    mode = 'write';
    writeCol = step.col;
    setAnswer(step.col, null);
    renderSel();
    setWork('keypad');
    let speech = step.text;
    let tone = null;
    for (;;) {
      const got = waitFor('digit');
      await say(run, speech, tone);
      const d = await got;
      run.check();
      if (d === step.digit) {
        setAnswer(step.col, d, 'ok');
        mode = 'idle';
        writeCol = null;
        renderSel();
        setWork('none');
        await say(run, pick(PRAISE), 'ok');
        return;
      }
      setAnswer(step.col, d, 'bad');
      speech = 'Chưa đúng rồi. Con viết lại nhé.';
      tone = 'bad';
    }
  }

  async function placeRow(run, row) {
    const value = row === 'top' ? P.a : P.b;
    const where = row === 'top' ? 'hàng trên' : 'hàng dưới';
    let first = true;
    for (;;) {
      setupPlacement(row, value);
      setPhase('Xếp số ' + value);
      const done = waitFor('placeDone');
      await say(run, first
        ? 'Con hãy xếp số ' + value + ' vào các ô ở ' + where + ' nhé.'
        : 'Bây giờ con xếp lại số ' + value + ' vào ' + where + ' nhé.');
      first = false;
      await done;
      run.check();
      const ok = placementCorrect(row);
      lockPlacement();
      setWork('none');
      if (ok) {
        markRow(row, 'ok');
        await say(run, pick(PRAISE), 'ok');
        markRow(row, null);
        rowBoxes(row).forEach((b) => b.classList.add('locked'));
        return;
      }
      markRow(row, 'bad');
      await say(run, 'Chưa đúng rồi. Cô hỏi con nhé.', 'bad');
      setPhase('Trả lời cô');
      for (const step of L.placeQuizSteps(value, P.n)) await askStep(run, step);
      markRow(row, null);
      await say(run, 'Giỏi lắm!', 'ok');
    }
  }

  async function answerPhase(run) {
    setupAnswer();
    setPhase('Tính kết quả');
    const done = waitFor('answerDone');
    await say(run, 'Bây giờ con tính, rồi điền kết quả vào hàng dưới cùng nhé.');
    await done;
    run.check();
    const ok = answerCorrect();
    mode = 'idle';
    renderSel();
    updateDone();
    setWork('none');
    if (ok) {
      answerBoxes().forEach((b) => b.classList.add('ok'));
      return true;
    }
    answerBoxes().forEach((b) => b.classList.add('bad'));
    await say(run, 'Chưa đúng rồi. Mình cùng tính lại từng bước nhé.', 'bad');
    for (let c = 0; c < P.n; c++) setAnswer(c, null);
    setPhase('Cùng cô tính từng bước');
    for (const step of L.guideSteps(P)) {
      if (step.type === 'focus') focusCol(step.col);
      else if (step.type === 'say') await say(run, step.text);
      else if (step.type === 'ask') await askStep(run, step);
      else if (step.type === 'write') await writeStep(run, step);
    }
    focusCol(null);
    return false;
  }

  async function runProblem(run, p) {
    P = p;
    buildBoard(p);
    $('#problem-title').textContent = p.a + ' ' + L.opSymbol(p.op) + ' ' + p.b;
    setWork('none');
    voiceUI('off');
    heardUI('');
    setPhase('');
    await say(run, 'Bài toán: ' + p.a + ' ' + L.opWord(p.op) + ' ' + p.b + '.');
    await placeRow(run, 'top');
    await placeRow(run, 'bottom');
    const firstTry = await answerPhase(run);
    stars += 1;
    store.set('stars', stars);
    updateStars(true);
    setPhase('');
    const next = waitFor('next');
    celebrate(p, firstTry);
    await say(run, 'Đúng rồi! ' + p.a + ' ' + L.opWord(p.op) + ' ' + p.b + ' bằng ' + p.r + '. ' + pick(BIG_PRAISE), 'ok');
    await next;
    run.check();
  }

  let recent = [];
  let currentOp = '+';
  let currentN = 2;
  async function playLoop(op, n) {
    stopEverything();
    currentOp = op;
    currentN = n;
    const run = newRun();
    show('problem');
    hideCelebrate();
    try {
      for (;;) {
        const p = L.generateProblem(op, n, { carry: settings.carry, avoid: recent });
        recent.push(p.key);
        if (recent.length > 15) recent.shift();
        await runProblem(run, p);
        hideCelebrate();
      }
    } catch (e) {
      if (!(e instanceof Cancel)) {
        console.error(e);
        bubble('Ối, có lỗi: ' + (e && e.message));
      }
    }
  }

  /* ================= Khen thưởng ================= */
  function celebrate(p) {
    $('#cele-title').textContent = pick(['Giỏi quá!', 'Tuyệt vời!', 'Con giỏi lắm!', 'Hoan hô!']);
    $('#cele-eq').textContent = p.a + ' ' + L.opSymbol(p.op) + ' ' + p.b + ' = ' + p.r;
    const c = $('#confetti');
    c.innerHTML = '';
    const colors = ['#FF7A3D', '#1FA463', '#3A7BFF', '#FFD45C', '#E5484D', '#A66BFF'];
    for (let i = 0; i < 44; i++) {
      const s = document.createElement('i');
      s.style.left = (Math.random() * 100) + '%';
      s.style.background = colors[i % colors.length];
      s.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      s.style.animationDelay = (Math.random() * 0.6) + 's';
      c.appendChild(s);
    }
    $('#celebrate').classList.remove('hidden');
  }
  function hideCelebrate() { $('#celebrate').classList.add('hidden'); }
  $('#btn-next').addEventListener('click', () => { tts.stop(); fire('next'); });
  $('#btn-cele-home').addEventListener('click', () => goHome(false));
  $('#btn-home').addEventListener('click', () => goHome(false));

  /* ================= Trang chủ ================= */
  let chosenOp = null;
  function resetHome() {
    chosenOp = null;
    $('#home-q').textContent = 'Con muốn học phép gì?';
    $('#choose-op').classList.remove('hidden');
    $('#choose-n').classList.add('hidden');
    $('#btn-back-op').classList.add('hidden');
  }
  function goHome(greet) {
    stopEverything();
    hideCelebrate();
    resetHome();
    updateStars();
    show('home');
    tts.speak(greet ? 'Chào con! Con muốn học phép cộng hay phép trừ?' : 'Con muốn học phép cộng hay phép trừ?');
  }
  $('#btn-start').addEventListener('click', () => goHome(true));
  $('#choose-op').addEventListener('click', (e) => {
    const b = e.target.closest('[data-op]');
    if (!b) return;
    chosenOp = b.dataset.op;
    $('#home-q').textContent = (chosenOp === '+' ? 'Phép cộng' : 'Phép trừ') + ': mấy chữ số?';
    $('#choose-op').classList.add('hidden');
    $('#choose-n').classList.remove('hidden');
    $('#btn-back-op').classList.remove('hidden');
    tts.speak((chosenOp === '+' ? 'Phép cộng.' : 'Phép trừ.') + ' Con chọn hai chữ số hay ba chữ số?');
  });
  $('#choose-n').addEventListener('click', (e) => {
    const b = e.target.closest('[data-n]');
    if (!b || !chosenOp) return;
    playLoop(chosenOp, +b.dataset.n);
  });
  $('#btn-back-op').addEventListener('click', () => { resetHome(); tts.speak('Con muốn học phép cộng hay phép trừ?'); });

  // Nút cài đặt: phải giữ khoảng 1 giây (để bé không vô tình mở)
  (function () {
    const btn = $('#btn-settings');
    let timer = null;
    const start = (e) => {
      e.preventDefault();
      btn.classList.add('holding');
      timer = setTimeout(() => { timer = null; btn.classList.remove('holding'); openSettings(); }, 1000);
    };
    const end = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = null;
      btn.classList.remove('holding');
      $('#gear-hint').classList.remove('hidden');
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointerleave', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  })();

  /* ================= Cài đặt ================= */
  function renderVoiceSelect() {
    const sel = $('#set-voice');
    if (!sel) return;
    sel.innerHTML = '';
    if (!tts.voices.length) sel.appendChild(new Option('(Giọng mặc định của máy)', ''));
    tts.voices.forEach((v) => sel.appendChild(new Option(v.name + (v.localService === false ? ' (cần mạng)' : ''), v.name)));
    const cur = tts.voice();
    sel.value = cur ? cur.name : '';
    let note = '';
    if (!hasTTS) note = 'Trình duyệt này không đọc được thành tiếng.';
    else if (!tts.voices.length) {
      note = isIOS
        ? 'Chưa thấy giọng tiếng Việt. Trên iPad: Cài đặt › Trợ năng › Nội dung được đọc › Giọng nói › Tiếng Việt, tải giọng “Linh”.'
        : 'Chưa thấy giọng tiếng Việt. Hãy cài thêm giọng tiếng Việt trong cài đặt “Chuyển văn bản thành giọng nói” của máy.';
    }
    $('#voice-note').textContent = note;
  }
  function fillSettings() {
    renderVoiceSelect();
    $('#set-rate').value = settings.rate;
    $('#rate-val').textContent = Number(settings.rate).toFixed(2);
    $('#set-auto').checked = settings.autoListen;
    $('#set-heard').checked = settings.showHeard;
    $('#set-parent').checked = settings.parentButtons;
    $('#set-text').checked = settings.showText;
    $('#set-carry').value = settings.carry;
    $('#mic-test').textContent = '';
    renderDict();
    updateStars();
  }
  function openSettings() {
    stopEverything();
    fillSettings();
    show('settings');
  }
  $('#btn-settings-back').addEventListener('click', () => goHome(false));
  $('#set-voice').addEventListener('change', (e) => { settings.voice = e.target.value; saveSettings(); });
  $('#set-rate').addEventListener('input', (e) => {
    settings.rate = +e.target.value;
    $('#rate-val').textContent = settings.rate.toFixed(2);
    saveSettings();
  });
  $('#btn-test-voice').addEventListener('click', () => tts.speak('Số 7 có trừ cho số 5 được không? Mười ba trừ chín bằng mấy?'));
  $('#set-auto').addEventListener('change', (e) => { settings.autoListen = e.target.checked; autoBroken = false; saveSettings(); });
  $('#set-heard').addEventListener('change', (e) => { settings.showHeard = e.target.checked; saveSettings(); });
  $('#set-parent').addEventListener('change', (e) => { settings.parentButtons = e.target.checked; saveSettings(); });
  $('#set-text').addEventListener('change', (e) => { settings.showText = e.target.checked; saveSettings(); });
  $('#set-carry').addEventListener('change', (e) => { settings.carry = e.target.value; saveSettings(); });
  $('#btn-reset-stars').addEventListener('click', () => {
    if (!window.confirm('Đặt lại số sao về 0?')) return;
    stars = 0;
    store.set('stars', 0);
    updateStars();
  });

  $('#btn-mic-test').addEventListener('click', async () => {
    const box = $('#mic-test');
    box.innerHTML = '';
    const line = (text, cls) => { const d = document.createElement('div'); d.textContent = text; if (cls) d.className = cls; box.appendChild(d); return d; };
    if (!stt.supported) { line(micErrorText('unsupported'), 'err'); return; }
    if (stt.listening) { stt.stop(); return; }
    tts.stop();
    const status = line('Đang nghe… hãy nói một câu tiếng Việt (vd: “mười ba trừ chín bằng bốn”).');
    const r = await stt.listen((t) => { status.textContent = 'Đang nghe: “' + t + '”'; });
    box.innerHTML = '';
    if (r.alts.length) {
      line('✓ Nghe được: “' + r.alts[0] + '”');
      if (r.alts.length > 1) line('Cách nghe khác: ' + r.alts.slice(1).map((a) => '“' + a + '”').join(', '), 'note');
    } else {
      line('✗ ' + (micErrorText(r.error) || 'Không nghe được.') + ' (mã: ' + r.error + ')', 'err');
    }
  });

  /* ----- Từ điển phát âm ----- */
  function renderDict() {
    const ul = $('#dict-list');
    ul.innerHTML = '';
    const entries = [];
    Object.keys(dict.tokens).forEach((k) => entries.push({ kind: 'token', heard: k, target: dict.tokens[k] }));
    dict.phrases.forEach((p) => entries.push({ kind: 'phrase', heard: p.heard, target: p.target }));
    if (!entries.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Chưa có gì. Dùng “Luyện giọng cho bé” hoặc thêm bằng tay ở dưới.';
      ul.appendChild(li);
      return;
    }
    entries.forEach((en) => {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = '“' + en.heard + '”  →  “' + en.target + '”';
      const del = document.createElement('button');
      del.textContent = 'Xoá';
      del.addEventListener('click', () => {
        if (en.kind === 'token') delete dict.tokens[en.heard];
        else dict.phrases = dict.phrases.filter((p) => p.heard !== en.heard);
        saveDict();
        renderDict();
      });
      li.append(span, del);
      ul.appendChild(li);
    });
  }
  $('#dict-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const h = L.basic($('#dict-heard').value);
    const t = L.basic($('#dict-target').value);
    if (!h || !t || h === t) return;
    dict.phrases = dict.phrases.filter((p) => p.heard !== h);
    dict.phrases.push({ heard: h, target: t });
    saveDict();
    $('#dict-heard').value = '';
    $('#dict-target').value = '';
    renderDict();
  });

  /* ----- Luyện giọng ----- */
  function renderCalib() {
    const wrap = $('#calib-groups');
    wrap.innerHTML = '';
    $('#calib-note').textContent = stt.supported ? '' : micErrorText('unsupported');
    L.calibItems().forEach((g) => {
      const sec = document.createElement('div');
      sec.className = 'calib-group';
      const h = document.createElement('h4');
      h.textContent = g.title;
      sec.appendChild(h);
      g.items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'calib-item';
        const w = document.createElement('span');
        w.className = 'calib-word';
        w.textContent = item.text;
        const res = document.createElement('span');
        res.className = 'calib-res';
        const btn = document.createElement('button');
        btn.className = 'calib-mic';
        btn.setAttribute('aria-label', 'Nói “' + item.text + '”');
        btn.innerHTML = '<svg><use href="#i-mic"/></svg>';
        btn.addEventListener('click', () => calibOne(item, btn, res));
        row.append(w, res, btn);
        sec.appendChild(row);
      });
      wrap.appendChild(sec);
    });
  }
  async function calibOne(item, btn, res) {
    if (!stt.supported) return;
    if (stt.listening) { stt.stop(); return; }
    res.className = 'calib-res';
    res.textContent = 'Nghe mẫu…';
    await tts.speak('Con nói: ' + item.text);
    btn.classList.add('listening');
    res.textContent = 'Bé nói đi…';
    const r = await stt.listen((t) => { res.textContent = '“' + t + '”'; });
    btn.classList.remove('listening');
    if (!r.alts.length) {
      res.className = 'calib-res conflict';
      res.textContent = micErrorText(r.error) || 'Chưa nghe thấy gì.';
      return;
    }
    const okAlt = r.alts.find((a) => L.calibOk(dict, a, item));
    if (okAlt) {
      res.className = 'calib-res ok';
      res.textContent = '✓ App hiểu đúng (nghe được “' + okAlt + '”)';
      return;
    }
    const out = L.calibrate(dict, r.alts[0], item);
    if (out.status === 'learned') {
      saveDict();
      res.className = 'calib-res learned';
      res.textContent = '✎ Đã ghi nhớ: app nghe “' + r.alts[0] + '” → hiểu là “' + item.text + '”';
    } else if (out.status === 'ok') {
      res.className = 'calib-res ok';
      res.textContent = '✓ App hiểu đúng (nghe được “' + r.alts[0] + '”)';
    } else {
      res.className = 'calib-res conflict';
      res.textContent = '✗ App nghe thành “' + r.alts[0] + '”' + (out.got != null ? ' (số ' + out.got + ')' : '') +
        ' — dễ lẫn với từ khác nên chưa ghi nhớ. Cho bé nói chậm, rõ rồi thử lại.';
    }
  }
  $('#btn-calib').addEventListener('click', () => { tts.stop(); renderCalib(); show('calib'); });
  $('#btn-calib-back').addEventListener('click', () => { stt.abort(); tts.stop(); fillSettings(); show('settings'); });

  /* ================= Thông báo nhỏ ================= */
  let toastTimer = null;
  function hideToast() { $('#toast').classList.add('hidden'); }
  function toast(msg, actions, ms) {
    const t = $('#toast');
    t.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    t.appendChild(span);
    (actions || []).forEach((a) => {
      const b = document.createElement('button');
      b.textContent = a.label;
      if (a.secondary) b.className = 'secondary';
      b.addEventListener('click', () => { hideToast(); if (a.fn) a.fn(); });
      t.appendChild(b);
    });
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms || 3000);
  }

  /* ================= Khởi động ================= */
  function envNote() {
    const msgs = [];
    if (!SR) {
      msgs.push(isIOS
        ? 'Trình duyệt này chưa nghe được giọng nói. Trên iPad hãy mở bằng Safari.'
        : 'Trình duyệt này chưa nghe được giọng nói. Hãy dùng Chrome (Android) hoặc Safari (iPad). Vẫn học được: bố mẹ chấm bằng nút ✓ / ✗.');
    } else if (isIOS && isStandalone) {
      msgs.push('Nếu micro không hoạt động khi mở từ màn hình chính, hãy mở link bằng Safari.');
    }
    if (!hasTTS) msgs.push('Trình duyệt này không đọc được thành tiếng.');
    $('#env-note').textContent = msgs.join(' ');
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { tts.stop(); stt.abort(); }
  });

  tts.init();
  envNote();
  updateStars();
  voiceUI('off');

  if ('serviceWorker' in navigator && !DEBUG && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  if (DEBUG) {
    $('#debug').classList.remove('hidden');
    $('#debug').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('#debug-input').value;
      $('#debug-input').value = '';
      typedAnswer(v);
    });
    window.__bht = {
      state: () => ({
        screen: screen, mode: mode, placeRow: placeRowName, writeCol: writeCol,
        problem: P && { a: P.a, b: P.b, op: P.op, n: P.n, r: P.r, ad: P.ad, bd: P.bd, rd: P.rd },
        ask: currentAsk && currentAsk.text,
        askSpec: currentAsk && currentAsk.spec,
        bubble: $('#bubble-text').textContent,
        waiting: Array.from(waiters.keys()),
        stars: stars,
        celebrate: !$('#celebrate').classList.contains('hidden'),
        doneVisible: !$('#btn-done').classList.contains('hidden'),
      }),
      answer: typedAnswer,
      place(row, digitsByCol) {
        digitsByCol.forEach((d, col) => {
          if (d == null) return;
          const tile = Array.from(tray.querySelectorAll('.tile')).find((t) => +t.dataset.d === d);
          if (tile) putTile(tile, boxOf(row, col));
        });
        updateDone();
      },
      key: (k) => $('#keypad [data-key="' + k + '"]').click(),
      done: () => $('#btn-done').click(),
      parent: (ok) => $(ok ? '#btn-ok' : '#btn-no').click(),
      next: () => $('#btn-next').click(),
      dict: () => dict,
      L: L,
    };
  }
})();
