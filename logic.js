/* Bé Học Toán — phần lõi (không phụ thuộc giao diện).
   Chạy được trong trình duyệt (window.BHT) và trong Node (require). */
(function (root) {
  'use strict';

  const PLACE = ['đơn vị', 'chục', 'trăm']; // chỉ số 0 = hàng đơn vị

  /* ================= Chuẩn hoá chữ ================= */

  // Bỏ dấu, chữ thường, bỏ ký tự lạ: "Hàng Chục!" -> "hang chuc"
  function basic(text) {
    return String(text == null ? '' : text)
      .toLowerCase()
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  // "Khoá âm" của một tiếng: gộp các âm trẻ hay nói lẫn (tr/ch, s/x, l/n, d/gi/r, c/t cuối, n/ng cuối...)
  function phon(t) {
    if (/^\d+$/.test(t)) return t;
    let s = t
      .replace(/^ngh/, 'ng').replace(/^gh/, 'g').replace(/^gi(?=[a-z])/, 'd')
      .replace(/^tr/, 'ch').replace(/^ph/, 'f').replace(/^s/, 'x').replace(/^r/, 'd')
      .replace(/^l/, 'n').replace(/^k(?!h)/, 'c').replace(/^q/, 'c');
    s = s.replace(/(ng|nh)$/, 'n').replace(/(ch|c)$/, 't').replace(/y/g, 'i');
    return s;
  }

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1), cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      const tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }

  function allowedEdits(flat) {
    const n = flat.length;
    return n <= 2 ? 0 : n <= 6 ? 1 : 2;
  }

  // Khoảng cách nhỏ nhất giữa một cụm từ mẫu (alias, đã bỏ dấu) và một đoạn trong câu (pt = các khoá âm).
  // Trả về null nếu không đủ giống.
  function aliasDist(pt, alias) {
    const ap = alias.split(' ').map(phon);
    const target = ap.join(' ');
    const L = ap.length;
    let best = Infinity, bestWin = '';
    for (let w = Math.max(1, L - 1); w <= L + 1; w++) {
      for (let i = 0; i + w <= pt.length; i++) {
        const win = pt.slice(i, i + w).join(' ');
        const d = lev(win, target);
        if (d < best) { best = d; bestWin = win; }
      }
    }
    const flat = ap.join('');
    let ok = best <= allowedEdits(flat);
    if (ok && flat.length === 3 && best === 1 && bestWin[0] !== target[0]) ok = false;
    return ok ? best : null;
  }

  /* ================= Đọc số trong câu nói ================= */

  const UNIT = { khon: 0, mot: 1, hai: 2, ba: 3, bon: 4, nam: 5, xau: 6, bai: 7, tam: 8, chin: 9 };
  const AFTER_TEN = { mot: 1, tu: 4, nam: 5, nham: 5 }; // mốt, tư, lăm/nhăm
  const TEN = new Set(['muoi', 'mui']);
  const NUMWORD = new Set([].concat(Object.keys(UNIT), Object.keys(AFTER_TEN), Array.from(TEN), ['cham', 'nin', 'ne']));
  const ZERO_SKIP_NEXT = new Set(['biet', 'duoc', 'phai', 'co', 'tru', 'cong', 'hieu', 'nghe', 'ro']);
  const has = (o, k) => k != null && Object.prototype.hasOwnProperty.call(o, k);

  function parseOne(g, i) {
    let j = i, total = 0, any = false;
    const isUnit = (w) => has(UNIT, w);
    const isTen = (w) => TEN.has(w);
    if (isUnit(g[j]) && g[j + 1] === 'cham') { total += UNIT[g[j]] * 100; j += 2; any = true; }
    else if (g[j] === 'cham') { total += 100; j += 1; any = true; }
    if (any && (g[j] === 'nin' || g[j] === 'ne')) {
      j++;
      if (isUnit(g[j])) { total += UNIT[g[j]]; j++; }
      return { value: total, len: j - i };
    }
    const tail = () => {
      if (has(AFTER_TEN, g[j])) { total += AFTER_TEN[g[j]]; j++; }
      else if (isUnit(g[j]) && g[j] !== 'khon') { total += UNIT[g[j]]; j++; }
    };
    if (isUnit(g[j]) && isTen(g[j + 1])) { total += UNIT[g[j]] * 10; j += 2; tail(); return { value: total, len: j - i }; }
    if (isTen(g[j])) { total += 10; j += 1; tail(); return { value: total, len: j - i }; }
    if (isUnit(g[j])) { total += UNIT[g[j]]; j++; any = true; }
    return { value: total, len: any ? j - i : 0 };
  }

  // bt: các tiếng đã bỏ dấu. Trả về [{v, end}] theo thứ tự xuất hiện.
  function extractNumbers(bt) {
    const out = [];
    let grp = [];
    const flush = () => {
      let k = 0;
      const ps = grp.map((g) => g.p);
      while (k < grp.length) {
        const r = parseOne(ps, k);
        if (!r.len) { k++; continue; }
        out.push({ v: r.value, end: grp[k + r.len - 1].i });
        k += r.len;
      }
      grp = [];
    };
    for (let i = 0; i < bt.length; i++) {
      const t = bt[i];
      if (/^\d+$/.test(t)) { flush(); out.push({ v: parseInt(t, 10), end: i }); continue; }
      const p = phon(t);
      if (p === 'khon' && ZERO_SKIP_NEXT.has(bt[i + 1])) { flush(); continue; }
      if (NUMWORD.has(p)) grp.push({ p: p, i: i }); else flush();
    }
    flush();
    return out;
  }
  const numbersIn = (bt) => extractNumbers(bt).map((x) => x.v);

  /* ================= Từ điển phát âm của bé ================= */

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function applyDict(b, dict) {
    if (!dict || !b) return b;
    let s = b;
    const phrases = (dict.phrases || []).slice().sort((x, y) => y.heard.length - x.heard.length);
    for (const p of phrases) {
      if (!p.heard) continue;
      s = s.replace(new RegExp('(^| )' + escapeRe(p.heard) + '(?= |$)', 'g'), '$1' + p.target);
    }
    const map = dict.tokens || {};
    return s.split(' ').filter(Boolean).map((t) => (has(map, t) ? map[t] : t)).join(' ');
  }

  // Những tiếng quan trọng — không bao giờ tự đổi nghĩa của chúng
  const PROTECTED = new Set(['khong', 'duoc', 'co', 'chuc', 'don', 'vi', 'tram', 'truoc', 'sau', 'giua', 'nho', 'lon',
    'be', 'to', 'hon', 'muon', 'hang', 'dang', 'phia', 'va', 'bang', 'tru', 'cong', 'mot', 'hai', 'ba', 'bon', 'tu',
    'nam', 'lam', 'bay', 'tam', 'chin', 'muoi', 'linh', 'le', 'trai', 'phai', 'cuoi', 'dau']);

  /* ================= Các kiểu câu trả lời ================= */

  const PLACE_OPT = {
    tram: { id: 'tram', label: 'hàng trăm', aliases: ['tram'] },
    chuc: { id: 'chuc', label: 'hàng chục', aliases: ['chuc'] },
    donvi: { id: 'donvi', label: 'hàng đơn vị', aliases: ['don vi'] },
  };
  const PLACE_ID = ['donvi', 'chuc', 'tram'];
  const POS_OPT = {
    truoc: { id: 'truoc', label: 'đằng trước', aliases: ['dang truoc', 'truoc', 'dau tien', 'ben trai'] },
    giua: { id: 'giua', label: 'ở giữa', aliases: ['o giua', 'giua'] },
    sau: { id: 'sau', label: 'đằng sau', aliases: ['dang sau', 'sau', 'cuoi cung', 'cuoi', 'ben phai'] },
  };

  function placeSpec(n, place) {
    const ids = n === 3 ? ['tram', 'chuc', 'donvi'] : ['chuc', 'donvi'];
    return { kind: 'choice', options: ids.map((id) => PLACE_OPT[id]), correct: PLACE_ID[place] };
  }
  function posSpec(n, place) {
    const ids = n === 3 ? ['truoc', 'giua', 'sau'] : ['truoc', 'sau'];
    let correct;
    if (place === 0) correct = 'sau';
    else if (place === n - 1) correct = 'truoc';
    else correct = 'giua';
    return { kind: 'choice', options: ids.map((id) => POS_OPT[id]), correct: correct };
  }
  const num = (value, cues) => ({ kind: 'number', value: value, cues: cues || [] });
  const yesno = (value) => ({ kind: 'yesno', value: !!value });

  const NEG = new Set(['khong', 'hong', 'khum', 'ko', 'k', 'kg', 'hok', 'hem', 'chua', 'khoong', 'khon']);
  const POS = new Set(['duoc', 'dc', 'co', 'phai', 'roi', 'dung', 'vang', 'da', 'u', 'uh', 'um', 'uhm', 'ok', 'oke', 'okay']);

  function evalYesNo(bt, pt, spec) {
    const neg = bt.some((t) => NEG.has(t));
    const pos = bt.some((t) => POS.has(t)) || pt.some((t) => t.length >= 3 && lev(t, 'duot') <= 1);
    if (!neg && !pos) return { status: 'unclear' };
    const said = !neg;
    return { status: said === spec.value ? 'correct' : 'wrong', got: said };
  }

  function evalNumber(bt, spec) {
    const items = extractNumbers(bt);
    if (!items.length) return { status: 'unclear' };
    const cues = (spec.cues || []).concat(['bang', 'la']);
    let chosen = null;
    for (const cue of cues) {
      for (let i = bt.length - 1; i >= 0; i--) {
        if (bt[i] !== cue) continue;
        const after = items.find((it) => it.end > i);
        if (after) { chosen = after.v; break; }
      }
      if (chosen != null) break;
    }
    if (chosen == null) chosen = items[items.length - 1].v;
    return { status: chosen === spec.value ? 'correct' : 'wrong', got: chosen };
  }

  function evalChoice(pt, spec) {
    const hits = [];
    for (const o of spec.options) {
      let best = null;
      for (const a of o.aliases) {
        const d = aliasDist(pt, a);
        if (d != null && (best == null || d < best)) best = d;
      }
      if (best != null) hits.push({ id: o.id, d: best });
    }
    if (!hits.length) return { status: 'unclear' };
    hits.sort((x, y) => x.d - y.d);
    if (hits.length > 1 && hits[0].d === hits[1].d) return { status: 'unclear', ambiguous: true };
    return { status: hits[0].id === spec.correct ? 'correct' : 'wrong', got: hits[0].id };
  }

  const SMALL = ['nho', 'be'];
  const BIG = ['non', 'to'];

  function evalReason(bt, pt, spec) {
    const nums = numbersIn(bt);
    const small = pt.some((t) => SMALL.includes(t));
    const big = pt.some((t) => BIG.includes(t));
    if (!small && !big) {
      return { status: nums.length || bt.includes('vi') ? 'wrong' : 'unclear' };
    }
    const inOrder = (x, y) => {
      for (let i = 0; i < nums.length; i++) {
        if (nums[i] !== x) continue;
        for (let j = i + 1; j < nums.length; j++) if (nums[j] === y) return true;
      }
      return false;
    };
    if ((small && inOrder(spec.small, spec.big)) || (big && inOrder(spec.big, spec.small))) return { status: 'correct' };
    if (!(nums.includes(spec.small) && nums.includes(spec.big))) {
      return { status: 'incomplete', followUp: 'Con nói rõ cả hai số nhé.' };
    }
    return { status: 'wrong' };
  }

  function evalBorrow(bt, pt, spec) {
    const nums = numbersIn(bt);
    const borrow = bt.includes('vay') ||
      pt.some((t) => !NUMWORD.has(t) && t.length >= 3 && lev(t, 'muon') <= 1);
    if (bt.includes('lay') && nums.includes(spec.becomes)) return { status: 'correct' };
    const placeKey = phon(basic(spec.place)); // 'chut' | 'cham'
    const src = nums.includes(spec.from) || pt.some((t) => t === placeKey || (t.length >= 4 && lev(t, placeKey) <= 1));
    if (borrow && src) return { status: 'correct' };
    if (!borrow && spec.sourceOnly && src) return { status: 'correct' };
    if (borrow) return { status: 'incomplete', followUp: 'Mượn từ đâu hả con?', relax: { sourceOnly: true } };
    return { status: 'wrong' };
  }

  function evaluateOne(text, spec, dict) {
    const b = applyDict(basic(text), dict);
    const bt = b ? b.split(' ') : [];
    if (!bt.length) return { status: 'unclear' };
    const pt = bt.map(phon);
    switch (spec.kind) {
      case 'number': return evalNumber(bt, spec);
      case 'yesno': return evalYesNo(bt, pt, spec);
      case 'choice': return evalChoice(pt, spec);
      case 'reason': return evalReason(bt, pt, spec);
      case 'borrow': return evalBorrow(bt, pt, spec);
      default: return { status: 'unclear' };
    }
  }

  // alts: các cách nghe khác nhau của cùng một câu. Lấy cách đầu tiên mà app hiểu được.
  function evaluate(alts, spec, dict) {
    const list = Array.isArray(alts) ? alts : [alts];
    for (const a of list) {
      const r = evaluateOne(a, spec, dict);
      if (r.status !== 'unclear') return r;
    }
    return { status: 'unclear' };
  }

  /* ================= Học cách bé nói ================= */

  const CANON_SET = new Set(['chuc', 'hang chuc', 'don vi', 'hang don vi', 'tram', 'hang tram', 'truoc', 'dang truoc',
    'sau', 'dang sau', 'giua', 'o giua', 'duoc', 'khong', 'khong duoc', 'co', 'nho hon', 'be hon', 'lon hon', 'muon',
    'mot', 'hai', 'ba', 'bon', 'nam', 'sau', 'bay', 'tam', 'chin', 'muoi']);

  function canonical(spec) {
    switch (spec.kind) {
      case 'number': return String(spec.value);
      case 'yesno': return spec.value ? 'được' : 'không';
      case 'choice': {
        const o = spec.options.find((x) => x.id === spec.correct);
        return o ? o.label || o.aliases[0] : null;
      }
      case 'reason': return 'vì ' + spec.small + ' nhỏ hơn ' + spec.big;
      case 'borrow': return 'mượn 1 từ số ' + spec.from;
      default: return null;
    }
  }

  function addPhrase(dict, h, t) {
    dict.phrases = (dict.phrases || []).filter((p) => p.heard !== h);
    dict.phrases.push({ heard: h, target: t });
    return { type: 'phrase', heard: h, target: t };
  }

  // Ghi nhớ: khi app nghe thành `heard` thì hiểu là `target`. Sửa trực tiếp dict.
  function learn(dict, heard, target) {
    dict.tokens = dict.tokens || {};
    dict.phrases = dict.phrases || [];
    const h = basic(heard), t = basic(target);
    if (!h || !t || h === t) return { type: 'none' };
    const ht = h.split(' '), tt = t.split(' ');
    if (/^\d+$/.test(t)) {
      // App nghe ra hẳn một số khác (vd "15") -> không ghi nhớ, tránh làm hỏng số đó
      const allNumber = ht.every((x) => /^\d+$/.test(x) || NUMWORD.has(phon(x)));
      if (allNumber) return { type: 'refused', reason: 'number' };
      return addPhrase(dict, h, t);
    }
    if (ht.length >= tt.length) {
      let best = null;
      for (let i = 0; i + tt.length <= ht.length; i++) {
        const w = ht.slice(i, i + tt.length);
        const d = lev(w.join(' '), t);
        if (!best || d < best.d) best = { d: d, w: w };
      }
      const added = [];
      if (best && best.d <= Math.max(2, Math.ceil(t.length * 0.6))) {
        best.w.forEach((tok, k) => {
          const want = tt[k];
          if (tok === want || /\d/.test(tok) || /\d/.test(want) || PROTECTED.has(tok)) return;
          if (phon(tok) === phon(want)) return;
          dict.tokens[tok] = want;
          added.push([tok, want]);
        });
      }
      if (added.length) return { type: 'tokens', added: added };
    }
    if (/\d/.test(h)) return { type: 'refused', reason: 'digits' };
    if (CANON_SET.has(h)) return { type: 'refused', reason: 'canonical' };
    return addPhrase(dict, h, t);
  }

  const NUMBER_WORDS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười',
    'mười một', 'mười hai', 'mười ba', 'mười bốn', 'mười lăm', 'mười sáu', 'mười bảy', 'mười tám', 'mười chín'];

  function calibItems() {
    return [
      { title: 'Có / không', items: [
        { text: 'được', spec: yesno(true) }, { text: 'không được', spec: yesno(false) },
        { text: 'có', spec: yesno(true) }, { text: 'không', spec: yesno(false) }] },
      { title: 'Hàng', items: [
        { text: 'hàng đơn vị', spec: placeSpec(3, 0) }, { text: 'hàng chục', spec: placeSpec(3, 1) },
        { text: 'hàng trăm', spec: placeSpec(3, 2) }] },
      { title: 'Vị trí', items: [
        { text: 'đằng trước', spec: posSpec(3, 2) }, { text: 'ở giữa', spec: posSpec(3, 1) },
        { text: 'đằng sau', spec: posSpec(3, 0) }] },
      { title: 'So sánh', items: [{ text: 'nhỏ hơn' }, { text: 'bé hơn' }, { text: 'lớn hơn' }] },
      { title: 'Mượn', items: [{ text: 'mượn' }] },
      { title: 'Các số', items: NUMBER_WORDS.map((w, i) => ({ text: w, spec: num(i) })) },
    ];
  }

  // App có hiểu `heard` đúng là `item` không?
  function calibOk(dict, heard, item) {
    if (item.spec) return evaluate([heard], item.spec, dict).status === 'correct';
    const b = applyDict(basic(heard), dict);
    return !!b && aliasDist(b.split(' ').map(phon), basic(item.text)) != null;
  }

  const cloneDict = (d) => JSON.parse(JSON.stringify(d || { tokens: {}, phrases: [] }));

  // Thử ghi nhớ trên bản sao; chỉ trả về bản mới nếu sau khi ghi nhớ app hiểu đúng.
  function learnFor(dict, heard, target, check) {
    const copy = cloneDict(dict);
    const info = learn(copy, heard, target);
    if (info.type !== 'tokens' && info.type !== 'phrase') return { ok: false, info: info };
    if (!check(copy)) return { ok: false, info: info };
    return { ok: true, info: info, dict: copy };
  }

  // Màn hình "Luyện giọng": kiểm tra, ghi nhớ nếu cần. Sửa trực tiếp dict khi học được.
  function calibrate(dict, heard, item) {
    if (!basic(heard)) return { status: 'empty' };
    if (calibOk(dict, heard, item)) return { status: 'ok' };
    const isNum = item.spec && item.spec.kind === 'number';
    const target = isNum ? String(item.spec.value) : item.text;
    const r = learnFor(dict, heard, target, (d) => calibOk(d, heard, item));
    if (!r.ok) {
      const nums = isNum ? numbersIn(applyDict(basic(heard), dict).split(' ')) : [];
      return { status: 'conflict', info: r.info, got: nums.length ? nums[nums.length - 1] : undefined };
    }
    dict.tokens = r.dict.tokens;
    dict.phrases = r.dict.phrases;
    return { status: 'learned', info: r.info };
  }

  // Bố mẹ bấm ✓ cho một câu trả lời app chưa hiểu: xem có ghi nhớ được không (chưa sửa dict).
  function learnForSpec(dict, heard, spec) {
    const target = canonical(spec);
    if (!target || !basic(heard)) return { ok: false };
    if (evaluate([heard], spec, dict).status === 'correct') return { ok: false };
    const r = learnFor(dict, heard, target, (d) => evaluate([heard], spec, d).status === 'correct');
    r.target = target;
    return r;
  }

  /* ================= Sinh đề ================= */

  function digitsOf(x, n) {
    const d = [];
    for (let i = 0; i < n; i++) { d.push(x % 10); x = Math.floor(x / 10); }
    return d; // d[0] = hàng đơn vị
  }
  const distinctDigits = (x) => { const s = String(x); return new Set(s).size === s.length; };
  const randInt = (lo, hi, rnd) => lo + Math.floor(rnd() * (hi - lo + 1));

  function build(op, n, a, b) {
    const ad = digitsOf(a, n);
    const bLen = String(b).length;
    const bd = digitsOf(b, n).map((d, i) => (i < bLen ? d : null));
    const flags = [];
    let r, regroups = 0;
    if (op === '+') {
      r = a + b;
      if (r >= Math.pow(10, n)) return null;
      let c = 0;
      for (let i = 0; i < n; i++) { const s = ad[i] + (bd[i] || 0) + c; c = s >= 10 ? 1 : 0; flags.push(c); regroups += c; }
    } else {
      r = a - b;
      if (r < Math.pow(10, n - 1)) return null; // kết quả có đủ n chữ số
      let br = 0;
      for (let i = 0; i < n; i++) { const x = ad[i] - br; const y = bd[i] || 0; br = x < y ? 1 : 0; flags.push(br); regroups += br; }
    }
    return { op: op, n: n, a: a, b: b, r: r, ad: ad, bd: bd, rd: digitsOf(r, n), flags: flags, regroups: regroups, key: a + op + b };
  }

  // carry: 'mix' (lúc có lúc không) | 'yes' (luôn có nhớ/mượn) | 'no' (không nhớ/mượn)
  // Số chữ số của số thứ hai: 2 chữ số -> 30% là số có 1 chữ số; 3 chữ số -> 10% / 30% / 60%
  function pickM(n, rnd) {
    const r = rnd();
    return n === 2 ? (r < 0.3 ? 1 : 2) : (r < 0.1 ? 1 : r < 0.4 ? 2 : 3);
  }

  function generateProblem(op, n, opts) {
    opts = opts || {};
    const rnd = opts.random || Math.random;
    const mode = opts.carry || 'mix';
    const avoid = opts.avoid || [];
    const want = mode === 'mix' ? rnd() < 0.5 : mode === 'yes';
    for (let round = 0; round < 8; round++) {
      const m = pickM(n, rnd);
      for (let tries = 0; tries < 4000; tries++) {
        const a = randInt(Math.pow(10, n - 1), Math.pow(10, n) - 1, rnd);
        if (!distinctDigits(a)) continue;
        const b = m === 1 ? randInt(2, 9, rnd) : randInt(Math.pow(10, m - 1), Math.pow(10, m) - 1, rnd);
        if (!distinctDigits(b)) continue;
        const p = build(op, n, a, b);
        if (!p || p.regroups > 1) continue;
        if ((p.regroups === 1) !== want) continue;
        if (tries < 3000 && avoid.includes(p.key)) continue;
        return p;
      }
    }
    return op === '+' ? build('+', n, n === 2 ? 47 : 352, n === 2 ? 25 : 129) : build('-', n, n === 2 ? 53 : 462, n === 2 ? 9 : 138);
  }

  /* ================= Kịch bản hỏi ================= */

  // Khi bé xếp sai các chữ số của `value` vào hàng có n ô
  function placeQuizSteps(value, n) {
    const s = String(value);
    const placeQ = n === 3 ? 'hàng trăm, hàng chục hay hàng đơn vị' : 'hàng chục hay hàng đơn vị';
    const posQ = n === 3 ? 'đằng trước, ở giữa hay đằng sau' : 'đằng trước hay đằng sau';
    const steps = [];
    for (let k = 0; k < s.length; k++) {
      const digit = +s[k];
      const place = s.length - 1 - k;
      steps.push({
        type: 'ask',
        text: (s.length > 1 ? 'Trong số ' + value + ', số ' : 'Số ') + digit + ' là số ' + placeQ + '?',
        spec: placeSpec(n, place),
      });
      steps.push({ type: 'ask', text: 'Số hàng ' + PLACE[place] + ' nằm ' + posQ + '?', spec: posSpec(n, place) });
    }
    return steps;
  }

  // Khi bé điền kết quả sai: đi từng hàng, từ hàng đơn vị
  function guideSteps(p) {
    const n = p.n;
    const steps = [];
    steps.push({ type: 'ask', text: 'Khi tính theo hàng dọc, mình bắt đầu tính từ hàng nào?', spec: placeSpec(n, 0) });
    let reg = 0;
    for (let i = 0; i < n; i++) {
      const col = PLACE[i];
      const next = PLACE[i + 1];
      const t = p.ad[i], b = p.bd[i];
      steps.push({ type: 'focus', col: i });
      if (i > 0) steps.push({ type: 'say', text: 'Bây giờ đến hàng ' + col + '.' });
      let res;
      if (p.op === '-') {
        let x = t;
        if (reg) {
          steps.push({ type: 'ask', text: 'Số ' + t + ' đã cho mượn 1, vậy số ' + t + ' còn lại mấy?', spec: num(t - 1, ['lai', 'con']) });
          x = t - 1;
        }
        reg = 0;
        if (b == null) {
          steps.push({ type: 'ask', text: 'Ở hàng ' + col + ', phía dưới không có số nào. Vậy kết quả hàng ' + col + ' là mấy?', spec: num(x) });
          res = x;
        } else {
          steps.push({ type: 'ask', text: 'Số ' + x + ' có trừ cho số ' + b + ' được không?', spec: yesno(x >= b) });
          if (x >= b) {
            steps.push({ type: 'ask', text: x + ' trừ ' + b + ' bằng mấy?', spec: num(x - b) });
            res = x - b;
          } else {
            steps.push({ type: 'ask', text: 'Vì sao không trừ được?', spec: { kind: 'reason', small: x, big: b } });
            steps.push({
              type: 'ask', text: 'Không trừ được thì phải làm sao?',
              spec: { kind: 'borrow', from: p.ad[i + 1], place: PLACE[i + 1], becomes: 10 + x },
            });
            steps.push({ type: 'ask', text: 'Như vậy, số ' + x + ' mượn 1 thì thành mấy?', spec: num(10 + x, ['thanh']) });
            steps.push({ type: 'ask', text: (10 + x) + ' trừ ' + b + ' được không?', spec: yesno(true) });
            steps.push({ type: 'ask', text: (10 + x) + ' trừ ' + b + ' bằng mấy?', spec: num(10 + x - b) });
            res = 10 + x - b;
            reg = 1;
          }
        }
      } else {
        let s;
        if (b != null) {
          steps.push({ type: 'ask', text: t + ' cộng ' + b + ' bằng mấy?', spec: num(t + b) });
          s = t + b;
          if (reg) {
            steps.push({ type: 'ask', text: 'Cộng thêm 1 đã nhớ thì bằng mấy?', spec: num(s + 1) });
            s += 1;
          }
        } else if (reg) {
          steps.push({ type: 'ask', text: 'Ở hàng ' + col + ', phía dưới không có số nào. Số ' + t + ' cộng thêm 1 đã nhớ thì bằng mấy?', spec: num(t + 1) });
          s = t + 1;
        } else {
          steps.push({ type: 'ask', text: 'Ở hàng ' + col + ', phía dưới không có số nào. Vậy kết quả hàng ' + col + ' là mấy?', spec: num(t) });
          s = t;
        }
        reg = 0;
        res = s;
        if (i < n - 1) {
          steps.push({ type: 'ask', text: 'Có phải nhớ sang hàng ' + next + ' không?', spec: yesno(s >= 10) });
          if (s >= 10) {
            steps.push({ type: 'ask', text: 'Vậy hàng ' + col + ' viết số mấy?', spec: num(s - 10, ['viet']) });
            steps.push({ type: 'ask', text: 'Và nhớ mấy sang hàng ' + next + '?', spec: num(1, ['nho']) });
            res = s - 10;
            reg = 1;
          }
        }
      }
      steps.push({ type: 'write', col: i, digit: res, text: 'Con viết kết quả vào ô hàng ' + col + ' nhé.' });
    }
    return steps;
  }

  const opWord = (op) => (op === '+' ? 'cộng' : 'trừ');
  const opSymbol = (op) => (op === '+' ? '+' : '−');

  const api = {
    PLACE, basic, phon, lev, aliasDist, extractNumbers, numbersIn, applyDict, evaluate, evaluateOne,
    canonical, learn, learnForSpec, calibrate, calibOk, calibItems, NUMBER_WORDS, generateProblem, build, placeQuizSteps, guideSteps,
    placeSpec, posSpec, opWord, opSymbol,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BHT = api;
})(typeof window !== 'undefined' ? window : this);
