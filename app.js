/* 작문·면접 드릴 — 앱. 자료는 data.js(window.DATA), 진도는 이 브라우저(localStorage)에 저장. */
(function () {
"use strict";
const D = window.DATA;
const KEY = "sakubun-v6";   // 6판(12/1): 질문 번호·낱말 번호가 바뀌어서 진도 기록을 새로 시작(5판 키는 sakubun-v5)
const app = document.getElementById("app");
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const U = {}, W = {}, SE = D.sents;
D.units.forEach(u => { U[u.id] = u; });
D.words.forEach(w => { W[w.id] = w; });
const BLOCKS = D.units.filter(u => u.kind === "b");
const QS = D.qs || [], QI = {}, QKIDS = {}, UNS = D.unseen || [], UNI = {}, VOC = D.voc || {};
const GL = D.gl || {}, GP = D.gp || {}, QW = D.qw || {};   // 외울 문장 풀이(끊어 읽기 · 문법 · 단어)와 문법 포인트. 다시 쓰는 문장은 원래 문장의 풀이를 씀
const QM = QS.filter(q => q.rel !== "var" && !q.x);   // 세는 질문 = 큰 질문 + 이어지는 꼬리 질문. 바꿔 묻는 말(≈)은 세지 않고 글로만 보여 줌
/* 15판(12/10 본인 말: "외울 게 120개 … 양이 좀 많은 것 같음 · 굳이 할 필요 없는 건 빼도 되고, 그 자리에 토크에서 대응하는 것들을"):
   연습에서 뺀 질문(q.x)은 세지 않고, 목록의 '질문을 글로 보기'에서 읽기만. 그 자리에 '가벼운 말에 반응하기' 묶음(c.talk) */
const QXN = QS.filter(q => q.x).length, QVN = QS.filter(q => q.rel === "var").length;
QS.forEach(q => { QI[q.id] = q; if (q.par) (QKIDS[q.par] = QKIDS[q.par] || []).push(q.id); });
/* 질문 묶음: 나올 확률이 높은 순서. 묶음 하나 = 큰 질문 + 거기서 이어지는 꼬리 질문 (c.q = 세는 질문만) */
const QCH = D.qch || [], CHI = {};
QCH.forEach((c, i) => { c.no = i + 1; CHI[c.k] = c; c.q = c.ids.map(id => QI[id]).filter(q => q && q.rel !== "var" && !q.x); });
const chOf = q => CHI[q.ch] || {no: 0, ko: "", q: []};
const chLabel = q => { const c = chOf(q); return c.no ? c.no + ". " + c.ko : ""; };
UNS.forEach(t => { UNI[t.id] = t; });
const FRU = D.units.filter(u => u.fr)[0] || null;   // 처음 보는 주제용 틀을 외우는 단위
const CIRC = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮";
const OFF = [1, 3, 7];
const ESSAY_MS = 30 * 60 * 1000;

/* ---------- 날짜 (하루는 새벽 4시에 바뀜) ---------- */
const pad = n => (n < 10 ? "0" : "") + n;
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
function now() { let t = null; try { t = localStorage.getItem("sakubun-now"); } catch (e) {} return t ? new Date(t) : new Date(); }
function clockDay() { const d = now(); d.setHours(d.getHours() - 4); return ymd(d); }
/* 13판(12/9 22:57 본인 말: "12시가 지나면 내일 거로 강제 변경되잖아 … 3회분으로 나눠서 자유롭게"): 회분 = 날짜표의 하루치.
   고른 회분(S.pin)이 '오늘' 노릇을 해서, 시계의 날짜가 바뀌어도 할 것이 저절로 넘어가지 않음. 회분은 첫 화면에서 직접 고름. */
function today() { return S.pin || clockDay(); }
const dt = s => new Date(s + "T12:00:00");
function addDays(s, n) { const d = dt(s); d.setDate(d.getDate() + n); return ymd(d); }
const diffDays = (a, b) => Math.round((dt(b) - dt(a)) / 86400000);
const WD = "일월화수목금토";
const dayLabel = s => { const d = dt(s); return (d.getMonth() + 1) + "월 " + d.getDate() + "일 " + WD[d.getDay()] + "요일"; };
const md = s => { const d = dt(s); return (d.getMonth() + 1) + "/" + d.getDate(); };

/* ---------- 진도 ---------- */
/* 13판: 답을 고친 면접 단원(졸업 작품 · 만들어 본 적 없는데 왜 가방 · 왜 일본 · 대학을 그만둔 이유 · 옷을 배우기로 한 계기) — 앞 판에서 끝냈더라도 새 답으로 한 번 더 배움(한 번만) */
const REDO13 = ["i13", "i28", "i5", "i9", "i12"];
const REDO14 = ["i13"];   // 14판(12/10 새벽 본인 답): 졸업 작품 답을 '거미줄' 컨셉으로 다시 씀 — 한 번 더 배움
const REDO16 = ["i13"];   // 16판(12/10 본인 답): 셋째 문장을 사실대로(패턴 매직은 네 번째 옷의 깃에 응용) — 한 번 더 배움
const REDO18 = ["i1"];
const REDO19 = ["b2", "b1", "b5", "t16"];
const REDO20 = ["b2", "b1", "t16"];   // 20판(12/11 01:11 본인 말): 만능 작문을 새로 씀 — 한 번 더 배움   // 19판(12/10 22:51): 만능 작문 단원을 손으로 외우는 흐름으로 바꿈 — 한 번 더 배움    // 18판(12/10 저녁): 자기소개를 수험 번호부터 말하고 인사로 끝나게 고침 — 한 번 더 배움
function fresh() { return {v: 1, m13: 1, m14: 1, m16: 1, m18: 1, m19: 1, m20: 1, plan: {}, u: {}, s: {}, w: {}, q: {}, fx: {}, sess: null, log: {essay: [], mock: [], asm: [], un: []}, set: {furi: true, rate: 1, auto: true, qv: "k"}}; }
function load() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 1) { const f = fresh(); Object.assign(f, o); f.set = Object.assign(fresh().set, o.set || {}); f.log = Object.assign(fresh().log, o.log || {});
    if (!o.m13) REDO13.forEach(id => { if (f.u[id] && f.u[id].st === "done") f.u[id] = {st: "new"}; });
    if (!o.m14) REDO14.forEach(id => { if (f.u[id] && f.u[id].st === "done") f.u[id] = {st: "new"}; });
    if (!o.m16) REDO16.forEach(id => { if (f.u[id] && f.u[id].st === "done") f.u[id] = {st: "new"}; });
    if (!o.m18) REDO18.forEach(id => { if (f.u[id] && f.u[id].st === "done") f.u[id] = {st: "new"}; });
    if (!o.m19) REDO19.forEach(id => { if (f.u[id] && f.u[id].st === "done") f.u[id] = {st: "new"}; });
    if (!o.m20) REDO20.forEach(id => { if (f.u[id] && f.u[id].st === "done") f.u[id] = {st: "new"}; });
    return migrate7(f); } } catch (e) {}
  return fresh();
}
// 7판(12/6 밤): 손으로 쓰기 없음 — 하던 연습 안의 '손으로 쓰기'는 '말하기'로 바꾸고, 하다 만 '손으로 쓸 낱말'은 접음. 진도(끝낸 단위·날짜)는 그대로.
function migrate7(f) {
  const s = f.sess;
  if (s && !s.fin && Array.isArray(s.steps) && !s.orig) {   // 19판: 새로 만든 연습(orig 있음)은 손으로 쓰기 그대로
    if (s.kind === "words") f.sess = null;
    else s.steps.forEach(x => { if (x.t === "recall" && x.mode === "write") { x.mode = "say"; if (x.st === "손으로 쓰기") x.st = "말하기"; } });
  }
  return f;
}
let S = load();
function save() { try { S.mt = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
// 20판: 진도 합치기(다른 기기에서 가져온 코드) — 끝낸 단원 · 배운 낱말 · 기록은 양쪽 것을 모두, 그 밖의 값은 더 최근에 저장한 쪽
function mergeState(a, b) {
  if (!b || b.v !== 1) return a;
  const N = (b.mt || 0) > (a.mt || 0) ? b : a, O = N === b ? a : b, o = JSON.parse(JSON.stringify(N));
  const mapM = (k, f) => { const X = N[k] || {}, Y = O[k] || {}, Z = {}; Object.keys(X).concat(Object.keys(Y)).forEach(id => { const x = X[id], y = Y[id]; Z[id] = x == null ? y : y == null ? x : f(x, y); }); o[k] = JSON.parse(JSON.stringify(Z)); };
  const rk = r => (r.st === "done" ? 1000 : 0) + (r.k || 0);
  mapM("u", (x, y) => rk(y) > rk(x) ? y : x);
  mapM("w", (x, y) => (y.k || 0) > (x.k || 0) ? y : x);
  mapM("q", (x, y) => (y.n || 0) > (x.n || 0) ? y : x);
  mapM("s", (x, y) => Object.assign({}, x, {m: Math.max(x.m || 0, y.m || 0)}));
  o.log = Object.assign({}, N.log || {});
  Object.keys(Object.assign({}, N.log || {}, O.log || {})).forEach(k => { const seen = {}, arr = []; [(N.log || {})[k] || [], (O.log || {})[k] || []].forEach(l => l.forEach(e => { const j = JSON.stringify(e); if (!seen[j]) { seen[j] = 1; arr.push(e); } })); o.log[k] = arr; });
  mapM("plan", (x, y) => { const z = Object.assign({}, x); Object.keys(y).forEach(k => { const vx = x[k], vy = y[k];
    if (vx == null) z[k] = vy; else if (typeof vx === "number" && typeof vy === "number") z[k] = Math.max(vx, vy);
    else if (vx && vy && typeof vx === "object" && typeof vy === "object" && !Array.isArray(vx)) z[k] = Object.assign({}, vy, vx); }); return z; });
  o.sess = a.sess && !a.sess.fin ? a.sess : (N.sess || null);   // 이 기기에서 하던 연습은 그대로
  o.mt = Math.max(a.mt || 0, b.mt || 0);
  return o;
}

/* ---------- 이름 ---------- */
function utitle(u) {
  const c = "";
  if (u.kind === "b") return "블록 " + CIRC[u.no - 1] + " " + u.ko + c;
  if (u.kind === "t") return (u.fr ? "" : "주제 " + u.no + " · ") + u.ko + c;
  if (u.kind === "i") return "면접 · " + u.ko + c;
  return u.ko;
}
const stName = st => (st === "pend" ? "답을 기다리는 초안" : "내 답");
const kindName = {b: "블록", t: "주제", i: "면접 답", e: "인사·비상"};

/* ---------- 과정: 날짜표(D.days)대로. 밀린 것은 남은 날에 나눠 넣음 ---------- */
const urec = id => S.u[id] || {st: "new"};
const isDone = id => urec(id).st === "done";
const remainingUnits = () => D.order.filter(id => !isDone(id));
const COURSE = D.order.map(id => U[id]), SKIP = (D.skip || []).map(id => U[id]).filter(Boolean);   // 일정에 든 단위 · 일정에서 뺀 단위(목록에서 보기만)
const BLK = COURSE.filter(u => u.kind === "b");   // 17판: 일정에 든 블록(만능 작문에 들어가는 ② ① ⑤). BLOCKS(전부)는 '블록 고르기' 화면에서만
const DAYS = Object.keys(D.days).sort();
const LAST = DAYS[DAYS.length - 1];
const dayRow = d => D.days[d] || {};
const roundNo = d => DAYS.indexOf(d) + 1;
function autoPin() {
  if (S.pin && D.days[S.pin]) return;
  if (S.pin) { S.pin = ""; save(); }
  let fake = null; try { fake = localStorage.getItem("sakubun-now"); } catch (e) {}
  if (fake) return;
  const c = clockDay();
  if (c < D.start) return;
  const had = DAYS.filter(d => d <= c && S.plan[d]);
  S.pin = had.length ? had[had.length - 1] : D.start;   // 하던 회분(없으면 1회분)
  save();
}
const KINDS = ["b", "t", "i", "e", "w"];
function phase(d) { return d < D.start ? "before" : d === D.exam ? "exam" : d > D.exam ? "after" : "on"; }
function planLine() {
  const ds = Object.keys(D.days).sort(), hr = m => (Math.round(m / 30) / 2 + "").replace(".5", "시간 반").replace(/^(\d+)$/, "$1시간");
  const rest = ds.slice(1).map(d => D.days[d].min || 0), lo = Math.min.apply(null, rest), hi = Math.max.apply(null, rest);
  return ds.length + "일 동안 해요. 첫날은 약 " + hr(D.days[ds[0]].min || 0) + ", 그 뒤로는 하루 " + (hr(lo) === hr(hi) ? hr(hi) : hr(lo) + "~" + hr(hi)) + "쯤이에요.";
}
const isRest = d => phase(d) === "on" && !D.days[d];   // 과정 안이지만 날짜표에 없는 날 = 일정을 비운 날(출국 날)
const restName = d => (D.rest && D.rest[d]) || "";
const planned = (k, d) => dayRow(d)[k] || 0;
function cumPlanned(k, d) { let n = 0; DAYS.forEach(x => { if (x <= d) n += planned(k, x); }); return n; }
function doneCount(k) { return k === "w" ? D.words.filter(w => S.w[w.id]).length : COURSE.filter(u => u.kind === k && isDone(u.id)).length; }   // 17판: 일정에 든 단위만 셈(옛 판에서 끝낸, 지금은 일정에서 뺀 블록·주제는 세지 않음 — 세면 그만큼 새 단위가 안 나옴)
const lastNewDay = DAYS.filter(d => ["b", "t", "i", "e"].some(k => planned(k, d) > 0)).pop() || LAST;
const firstTopicDay = DAYS.filter(d => planned("t", d) > 0)[0];
const ENDS = {};   // 종류마다 '여기까지는 끝나야 하는 날'들: 표에서 그 종류가 이어지는 구간의 마지막 날 → 새 것이 끝나는 날 → 마지막 날
KINDS.forEach(k => {
  const out = [];
  DAYS.forEach((d, i) => { if (planned(k, d) > 0 && !(DAYS[i + 1] && planned(k, DAYS[i + 1]) > 0)) out.push(d); });
  if (k === "b" && firstTopicDay) out.push(addDays(firstTopicDay, -1));
  out.push(lastNewDay, LAST);
  ENDS[k] = out.filter((x, i, a) => a.indexOf(x) === i).sort();
});
// 밀린 것을 넣어도 되는 날: 블록은 아무 날이나(주제가 블록을 쓰므로), 나머지는 '복습만' 날을 빼고. 새 것이 끝나는 날을 넘겼으면 남은 날 전부.
const allowedDay = (k, d) => d >= D.start && d <= LAST && (k === "b" || dayRow(d).only !== "rev" || d > lastNewDay);
function quotaK(k, d) {
  if (d < D.start || d > LAST) return 0;
  const prev = cumPlanned(k, addDays(d, -1)), done = doneCount(k);
  const base = Math.max(0, planned(k, d) - Math.max(0, done - prev));   // 미리 해 둔 만큼은 뺌
  const backlog = Math.max(0, prev - done);
  if (!backlog || !allowedDay(k, d)) return base;
  // 9판(12/8 밤 본인 말: "다 보고 계속 복습"): 밀린 것은 종류와 상관없이 바로 다음 날 전부 — 빨리 다 본 뒤 남은 날은 복습
  return base + backlog;
}
function newUnitsFor(d) {
  let out = [];
  ["b", "t", "i", "e"].forEach(k => { const q = quotaK(k, d); if (q > 0) out = out.concat(D.order.filter(id => U[id].kind === k && !isDone(id)).slice(0, q)); });
  return out.sort((a, b) => D.order.indexOf(a) - D.order.indexOf(b));
}
function newWordsFor(d) {   // 11판: 만능 작문에 필요한 낱말(WNEED)만, 그날 몫(row.w)까지. 오늘 이미 배운 것은 목록에 남김(✓)
  const n = dayRow(d).w || 0;
  if (!n || d < D.start || d > LAST) return [];
  const did = WNEED.filter(id => S.w[id] && S.w[id].i === d);
  return did.concat(WNEED.filter(id => !S.w[id]).slice(0, Math.max(0, n - did.length)));
}
function extraCount(key, d, cap) {   // 통째 쓰기·면접 모의: 표의 횟수 + 앞에서 못 한 것(하루 상한 cap)
  const P = planned(key, d);
  if (!P) return 0;
  return Math.min(cap, P + Math.max(0, cumPlanned(key, addDays(d, -1)) - S.log[key].length));
}
const blocksDone = () => BLK.every(u => isDone(u.id));
const topicsReady = () => COURSE.filter(u => u.kind === "t" && isDone(u.id) && u.blocks.length > 0 && u.blocks.every(isDone));   // 일정에 든 글(만능 작문)만 — 17판: 옛 판에서 끝낸 주제 글은 쓰기 연습에 안 나옴
/* 예상 질문: 질문마다 연결된 답(외운 문장 a.s 또는 짧은 답 a.sa). S.q[id] = {n 해 본 횟수, ok 마지막 결과, m 막힌 횟수, d 날짜} */
const unitsOfQ = q => q.a.filter(a => a.u).map(a => a.u);
const qKnown = q => unitsOfQ(q).every(isDone);              // 연결된 답을 다 외웠는지
const qrec = id => S.q[id] || {n: 0};
const qTried = () => QM.filter(q => qrec(q.id).n > 0).length;
const qStuck = () => QS.filter(q => !q.x && qrec(q.id).n > 0 && !qrec(q.id).ok);
const qau = q => (S.set.qv === "k" && q.auk ? q.auk : q.au);   // 질문 목소리(설정): 나나미 / 게이타
const ansSids = q => { let o = []; q.a.forEach(a => { if (a.s) o = o.concat(a.s); }); return o; };
const ansClips = q => { let o = []; q.a.forEach(a => { o = o.concat(a.sa ? [a.sa.au] : a.s.map(s => SE[s].au)); }); return o; };
/* 9판: 면접 답은 '꼭 나오는 것'(묶음 1~6)만 외우고, 그 밖의 답(SKIP)은 외우지 않고 준비만 해 둠 — 나오면 아는 문장으로 짧게(대처) */
const SKIPSET = {}; SKIP.forEach(u => { SKIPSET[u.id] = 1; });
const qPrep = q => unitsOfQ(q).every(id => isDone(id) || SKIPSET[id]);   // 준비한 답이 있는지(외운 답이거나, 외우지 않는 참고 답)
// 면접 모의에 낼 수 있는 묶음: 큰 질문의 답을 외운 것 + (9판) 외우지 않은 답의 B 묶음 — 대처 연습용
const mockChains = () => QCH.filter(c => !c.proc && unitsOfQ(QI[c.main]).length > 0 && (qKnown(QI[c.main]) || c.cat === "B" && qPrep(QI[c.main])));
const mockPool = () => mockChains().map(c => QI[c.main]);
// 8판: 작문은 만능 작문 하나 + 변형. 변형 연습은 만능 작문(틀 문장 + 블록 ②①⑤)을 끝내면 열림(블록 8개를 다 기다리지 않음)
const unReady = () => !!FRU && isDone(FRU.id) && FRU.blocks.every(isDone) && UNS.length > 0;
const unOk = t => t.same ? (isDone(t.same) && U[t.same].blocks.every(isDone)) : (t.blocks || []).every(isDone);   // 그 주제에 쓰는 블록을 외운 뒤에
const byPri = a => a.slice().sort((x, y) => (x.p || 999) - (y.p || 999) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));   // 나올 만한 주제부터
/* 11판(12/9 21:31 본인 말: "7개를 나눠 하면 한 번 보고 까먹고 넘어감 · 사흘 내내 다 해야 완벽히 암기 · 필요한 한자는 다 쓸 수 있어야 · 단어는 빼면 안 됨")
   핵심 주제(KEYUN) = 나올 만한 주제 10개(pri 1~10). 날마다 전부 '바뀌는 문장만' 손으로 씀.
   WNEED = 만능 작문(틀 문장 + 블록 ②①⑤)과 핵심 주제의 바뀌는 문장에 나오는 손글씨 낱말. 만능 작문 것부터. */
const KEYUN = byPri(UNS.filter(t => t.p && t.p <= 10));
const WNEED = (() => {
  if (!FRU) return [];
  const stem = w => { const m = /^[^\u3040-\u309f]+/.exec(w.w); return m ? m[0] : w.w; };
  let core = FRU.s.map(x => SE[x].plain).join(""), vr = "";
  FRU.blocks.forEach(b => { core += U[b].s.map(x => SE[x].plain).join(""); });
  KEYUN.forEach(t => { vr += (t.fp || "") + (t.x || []).map(x => x.plain).join("") + (t.lp || ""); });
  const a = D.worder.filter(id => core.indexOf(stem(W[id])) >= 0);
  return a.concat(D.worder.filter(id => a.indexOf(id) < 0 && vr.indexOf(stem(W[id])) >= 0));   // 19판: 작문에 나오는 한자 전부(만능 작문 → 주제별 첫 문장). 면접에만 나오는 낱말은 없음 // — 대부분 가타카나·이름 — 은 일정에서 뺌)
})();
const WNEEDSET = {}; WNEED.forEach(id => { WNEEDSET[id] = 1; });
const wordsLearned = d => WNEED.filter(id => S.w[id] && S.w[id].i < d);   // 어제까지 배운 낱말(오늘 복습할 것)
function qQuota(d) {   // 오늘 훑을 질문 수: 표의 누적 수까지(밀린 것 포함, 하루 60개까지)
  if (!planned("q", d)) return 0;
  return Math.max(0, Math.min(60, cumPlanned("q", d) - qTried(), QM.length - qTried()));
}
function markQ(id, ok) {
  const d = today(), r = S.q[id] || (S.q[id] = {n: 0, m: 0});
  r.n++; r.ok = ok ? 1 : 0; r.d = d;
  if (!ok) { r.m = (r.m || 0) + 1; ansSids(QI[id]).forEach(sid => { const x = S.s[sid] || (S.s[sid] = {m: 0}); x.m++; x.x = addDays(d, 1); }); }
}
/* 9판 예상 질문 순서: ① 처음과 끝(꼭 하는 말) ② 막혔을 때 ③ 꼭 나오는 질문(묶음 2~6)의 꼬리 질문 ④ 그 밖의 큰 질문(외우지 않은 답 → 대처)
   ⑤ 처음 듣는 질문(준비한 답으로 돌려 말하기) ⑥ 일본 생활·시험 날 ⑦ 나머지. 꼭 나오는 큰 질문은 복습의 '질문 듣고 답하기'에서 날마다 하므로 맨 뒤.
   ①~③은 외운 답이 있는 것만, ④부터는 준비한 답(외우지 않는 것도)이 있으면 */
function qRank(q) {   // 10판: ① 처음과 끝 ② 막혔을 때 ③ 처음 듣는 질문(대처) ④ 꼭 나오는 질문의 꼬리 질문 ⑤ 그 밖의 꼬리 질문 ⑥ 나머지. 외우는 답의 큰 질문은 맨 뒤(복습에서 날마다)
  const c = chOf(q), main = c.main === q.id, unitQ = q.a.length === 1 && q.a[0].u && U[q.a[0].u].kind === "i" && U[q.a[0].u].q && !SKIPSET[q.a[0].u];
  if (c.proc) return c.cat === "A" ? 0 : 1;
  if (/처음 듣는/.test(c.ko)) return 2;
  if (unitQ && (main || U[q.a[0].u].q.plain === q.plain)) return 9;
  if (q.must || c.cat === "A") return 3;   // 18판: must = 서류(원서·이력서)에서 바로 나올 질문 — '꼭'에
  if (c.cat === "B") return 4;
  return c.cat === "D" ? 5 : 6;
}
const qPos = q => { const c = chOf(q); return (c.no || 99) * 100 + Math.max(0, c.q.indexOf(q)); };
/* 11판: 예상 질문은 날마다 전부(날짜표 qall). 외우는 답의 큰 질문 27개는 복습·'한 번 더'에서 하므로 빼고, 나머지를 중요한 순서로 두 묶음. 오늘 한 질문은 P.qd */
const qTalk = q => { const c = chOf(q); return !!c.talk || /^막혔을 때/.test(c.ko); };   // 15판: 틀로 반응하는 것(가벼운 말 · 막혔을 때)
const QGRP = [{id: "a", title: "예상 질문 · 꼭", sub: "꼭 하는 말 · 꼬리 질문", f: q => qRank(q) <= 3 && !qTalk(q)},   // 처음과 끝 · 처음 듣는 질문 · 꼭 나오는 질문의 꼬리
  {id: "t", title: "토크 대응", sub: "가벼운 말 · 막혔을 때", f: qTalk},
  {id: "b", title: "예상 질문 · 그 밖", sub: "이어지는 질문", f: q => qRank(q) > 3}];
const QGI = {}; QGRP.forEach(g => { QGI[g.id] = g; });
const qDayPool = g => QM.filter(q => qRank(q) < 9 && qPrep(q) && g.f(q)).sort((a, b) => qRank(a) - qRank(b) || qPos(a) - qPos(b));
function pickQsDay(grp, n) {
  const qd = planFor(today()).qd || {}, g = QGRP.filter(x => x.id === grp)[0];
  return g ? qDayPool(g).filter(q => !qd[q.id]).slice(0, n).map(q => q.id) : [];
}
function pickQs(n, onlyStuck) {
  if (onlyStuck) return qStuck().slice(0, n).map(q => q.id);
  let out = QM.filter(q => !qrec(q.id).n && qPrep(q))
    .sort((a, b) => qRank(a) - qRank(b) || qPos(a) - qPos(b)).slice(0, n).map(q => q.id);
  if (out.length < n) out = out.concat(qStuck().filter(q => out.indexOf(q.id) < 0).slice(0, n - out.length).map(q => q.id));
  if (out.length < n) out = out.concat(QM.filter(q => !qrec(q.id).n && out.indexOf(q.id) < 0).slice(0, n - out.length).map(q => q.id));
  return out;
}
// 변형 연습에 내놓을 주제 n개: 덜 해 본 것 가운데 나올 만한 순서(실제로 나온 주제부터). 다 한 번씩 했으면 '막혔음'으로 끝난 주제를 먼저 다시. 한 판 안에서는 겹치지 않게.
function pickUnseenN(n) {
  const pool = UNS.filter(unOk), out = [], cnt = {}, lastOk = {};
  S.log.un.forEach(x => { cnt[x.t] = (cnt[x.t] || 0) + 1; lastOk[x.t] = x.ok; });
  for (let i = 0; i < n; i++) {
    const p = pool.filter(t => out.indexOf(t) < 0);
    if (!p.length) break;
    const min = Math.min.apply(null, p.map(t => cnt[t.id] || 0)), stuck = min > 0 ? p.filter(t => lastOk[t.id] === 0) : [];
    out.push(byPri(stuck.length ? stuck : p.filter(t => (cnt[t.id] || 0) === min))[0]);
  }
  return out;
}
const pickUnseen = () => pickUnseenN(1)[0] || null;
function pickKeyUn(n) {   // 11판: 핵심 주제 가운데 오늘 아직 안 한 것부터(나올 만한 순서). 다 했으면 처음부터 다시
  const d = today(), pool = KEYUN.filter(unOk), did = {};
  S.log.un.forEach(x => { if (x.d === d) did[x.t] = 1; });
  const rest = pool.filter(t => !did[t.id]);
  return (rest.length ? rest : pool).slice(0, n);
}
function essayUn(u, k) {   // 만능 작문 통째 쓰기 k번째(0부터)에 내놓을 주제. 10판: 처음 두 편은 그대로(외울 때까지), 그 뒤로는 실제로 나온 주제부터(D.eseq)
  if (!u.fr) return "";
  const n = k != null ? k : S.log.essay.filter(x => x.t === u.id).length, seq = D.eseq || [];
  if (!seq.length) { const pool = byPri(UNS.filter(unOk)); return n && pool.length ? pool[(n - 1) % pool.length].id : ""; }
  const id = seq[n % seq.length];
  return id && UNI[id] && unOk(UNI[id]) ? id : "";
}
/* 계획표 표시: 날짜표·순서가 바뀌면 달라짐. 옛 판이 만들어 둔 '오늘의 계획'은 새 날짜표로 다시 짬(지난 날의 계획은 기록이라 그대로).
   옛 탭을 밤새 열어 두면, 다음 날 홈을 그리면서 옛 판이 그날 계획을 먼저 저장한 뒤에야 새 판으로 바뀌기 때문(12/7 밤 사흘 일정). */
const PSIG = (() => { const t = JSON.stringify([D.days, D.order]); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36); })();
function planFor(d) {
  const old = S.plan[d];
  if (old && (old.sig === PSIG || d < today())) return old;
  const P = {new: newUnitsFor(d), words: newWordsFor(d), essay: extraCount("essay", d, 3), mock: extraCount("mock", d, 1), un: extraCount("un", d, 10), q: qQuota(d), q0: qTried(), rev: 0, rs: 0, sig: PSIG};
  if (old) {   // 오늘 이미 끝낸 것은 목록에 남기고(✓), 복습을 한 만큼도 그대로 둠
    const did = (old.new || []).filter(id => U[id] && isDone(id));
    P.new = did.concat(P.new.filter(id => did.indexOf(id) < 0));
    ["rev", "rs", "rb", "sw", "lt", "ag", "qd", "wd", "cw"].forEach(k => { if (old[k] != null) P[k] = old[k]; });
  }
  if (d >= D.start && d <= D.exam) { S.plan[d] = P; save(); }
  return P;
}
const logCount = (k, d) => S.log[k].filter(x => x.d === d).length;

/* ---------- 복습할 것 ---------- */
function dueUnits(d) {
  return D.order.map(id => U[id]).filter(u => { const r = S.u[u.id]; return r && r.st === "done" && r.due && r.due <= d; })
    .sort((a, b) => (S.u[a.id].due < S.u[b.id].due ? -1 : S.u[a.id].due > S.u[b.id].due ? 1 : 0));
}
// 7판: 복습은 전부 말로(손으로 쓰기 없음). 블록: 다음 날 문장 말하기 + 질문에 답하기, 그 뒤로는 문장 말하기. 주제·인사: 문장 말하기. 면접 답: 다음 날 문장 말하기, 그 뒤로는 질문 듣고 답하기.
function reviewSteps(u, k, light) {
  const g = "rev:" + u.id, st = "복습";
  const rec = () => u.s.map(s => ({t: "recall", s: s, mode: isEssU(u) ? "write" : "say", g: g, st: st}));   // 19판: 만능 작문 문장은 손으로
  const spk = [{t: "speak", u: u.id, g: g, st: st}];
  if (u.kind === "b") return isEssU(u) ? rec() : light ? spk : k === 0 ? rec().concat(spk) : rec();   // 20판: 만능 작문 블록은 손으로만
  if (u.kind === "i") return light || k > 0 ? spk : rec();
  return rec();
}
// 전체 복습 — 끝낸 단위를 전부 한 번씩, 말로(7판: write 는 쓰지 않음). 블록만 돌릴 때도 씀.
function sweepSteps(u, write, g, label) {
  const st = label || "전체 복습", rc = s => ({t: "recall", s: s, mode: isEssU(u) ? "write" : "say", g: g, st: st});
  if (u.kind === "b") return u.s.map(rc);
  if (u.kind === "t") return (u.fr ? [] : [{t: "pick", u: u.id, sel: [], g: g, st: st}]).concat(u.s.map(rc));
  if (u.kind === "i") return [{t: "speak", u: u.id, g: g, st: st}];
  return u.s.map(s => rc(s, "say"));
}
function buildReview(d) {
  const row = dayRow(d), P = planFor(d), exam = phase(d) === "exam" || isRest(d);   // 시험 날·비운 날: 원할 때만 말로 가볍게
  const light = !!row.light || exam, sweep = !!(row.full || row.last), sw = P.sw || {};
  let left = (row.rev != null ? row.rev : exam ? 20 : 45) * 60 - (P.rs || 0);
  let steps = [];
  const covered = {};
  const put = (arr, force) => { const s = sumSec(arr); if (!force && s > left) return false; steps = steps.concat(arr); left -= s; return true; };
  const due = dueUnits(d);
  if (sweep) {
    const isDue = {}; due.forEach(u => { isDue[u.id] = 1; });
    const imp = u => FRU && (u === FRU || FRU.blocks.indexOf(u.id) >= 0) ? 0 : u.kind === "i" ? 1 : u.kind === "e" ? 2 : 3;   // 11판: 중요한 순서
    D.order.map(id => U[id]).filter(u => isDone(u.id) && !sw[u.id]).sort((a, b) => imp(a) - imp(b))
      .forEach(u => { if (put(sweepSteps(u, !!row.full, (isDue[u.id] ? "rev:" : "lt:") + u.id))) covered[u.id] = 1; });
  } else {
    due.forEach(u => { if (put(reviewSteps(u, S.u[u.id].k || 0, light), !steps.length && !P.rs)) covered[u.id] = 1; });
    // 블록을 전부 손으로 다시 쓰는 날(12/6~12/8): 위에서 안 나온 블록을 더함
    if (row.blocks) BLK.forEach(u => { if (isDone(u.id) && !covered[u.id] && !sw[u.id] && put(sweepSteps(u, true, "lt:" + u.id, "블록 다시 쓰기"))) covered[u.id] = 1; });
  }
  if (light && !P.lt) {
    if (!sweep) BLK.forEach(u => { if (isDone(u.id) && !covered[u.id] && put([{t: "speak", u: u.id, g: "lt:" + u.id, st: "복습"}])) covered[u.id] = 1; });
    Object.keys(S.s).filter(id => SE[id] && S.s[id].m > 0 && !covered[SE[id].u] && isDone(SE[id].u) && !SKIPSET[SE[id].u])
      .sort((a, b) => S.s[b].m - S.s[a].m).slice(0, 12).forEach(id => { put([{t: "recall", s: id, mode: isEssU(U[SE[id].u]) ? "write" : "say", g: "x:" + id, st: "복습"}]); });
  } else if (!light) {
    Object.keys(S.s).filter(id => SE[id] && S.s[id].x && S.s[id].x <= d && !covered[SE[id].u] && !SKIPSET[SE[id].u]).forEach(id => {
      put([{t: "recall", s: id, mode: isEssU(U[SE[id].u]) ? "write" : "say", g: "x:" + id, st: "복습"}]);
    });
  }
  // 전날까지 막힌 질문 가운데 답이 '짧은 답'뿐인 것(문장 복습으로는 다시 안 나옴) — 질문 듣고 답하기로
  const sq = QS.filter(q => { const r = S.q[q.id]; return !q.x && r && r.n && !r.ok && r.d && r.d < d && !ansSids(q).length; }).slice(0, light ? 6 : 10);
  sq.forEach((q, i) => { put([{t: "qa", q: q.id, k: i + 1, n: sq.length, g: "qa:" + q.id, st: "막힌 질문"}]); });
  // 7판: 낱말 손글씨 복습은 없음(손으로 쓰는 건 통째 쓰기만)
  return {steps: steps, nSent: steps.length, nWord: 0};
}

/* 9판: 전체 복습 두 번째 바퀴('한 번 더') — 날짜표 full: 2 인 날, 그날 마지막에 두 판. 끝낸 단위는 P.ag. 첫 바퀴(위)와 같은 말하기 */
// 10판: 만능 작문은 손으로 쓰는 것(통째 쓰기)이 복습이라 '한 번 더'는 면접 답만(질문 → 한 문장)
const AGAIN = [{id: "i", kinds: "i", title: "한 번 더 · 면접 답", sub: "질문 듣고 한 문장으로 답하기"}];
function againUnits(a) {
  return COURSE.map((u, i) => ({u: u, i: i})).filter(x => a.kinds.indexOf(x.u.kind) >= 0 && isDone(x.u.id))
    .sort((x, y) => a.kinds.indexOf(x.u.kind) - a.kinds.indexOf(y.u.kind) || x.i - y.i).map(x => x.u);
}
function againSteps(a, d) {
  const ag = planFor(d).ag || {};
  let st = [];
  againUnits(a).filter(u => !ag[u.id]).forEach(u => { st = st.concat(sweepSteps(u, false, "ag:" + u.id, "한 번 더")); });
  return st;
}

/* ---------- 연습 한 판(세션) 만들기 ---------- */
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function scramble(n) { const id = Array.from({length: n}, (_, i) => i); if (n < 2) return id; for (let k = 0; k < 20; k++) { const p = shuffle(id); if (p.some((v, i) => v !== i)) return p; } return id.reverse(); }
const isEssU = u => !!FRU && !!u && (u.id === FRU.id || FRU.blocks.indexOf(u.id) >= 0);
const essW = id => !!W[id] && isEssU(U[W[id].u]);
const essLater = id => essW(id) && !isDone(W[id].u);   // 21판: 단원을 끝냈는데 못 배운 한자(단원을 배운 뒤에 문장이 바뀐 것)는 '작문 한자'로
const essIds = () => { if (!FRU) return []; let ids = []; FRU.blocks.forEach(b => { ids = ids.concat(U[b].s); }); return FRU.s.slice(0, 1).concat(ids, FRU.s.slice(1)); };
function unitSteps(u, free) {
  const g = free ? "free:" + u.id : "unit:" + u.id;
  /* 19판(12/10 22:51 본인 말: "만능 작문을 외우고 안 보고 쓰는 연습이 없음 · 작문에 나오는 한자를 다 쓸 줄 알아야 · 손으로 안 보고 주제에 맞게 쓰는 게 목적"):
     만능 작문의 단원(블록 ② ① ⑤ · 첫 문장과 끝 문장)은 손으로 — 보기 → 이 단원의 한자(처음이면 따라 쓰기 → 안 보고 쓰기) → 문장마다 보고 쓰기 → 안 보고 쓰기(틀리면 뒤에서 다시) → 단원 통째로 안 보고 쓰기 */
  if (isEssU(u)) {
    const hs = D.words.filter(w => WNEEDSET[w.id] && w.u === u.id).map(w => ({t: "hw", w: w.id, ph: S.w[w.id] ? 1 : 0, isNew: S.w[w.id] ? 0 : 1, g: g, st: "한자"}));
    return [{t: "view", u: u.id, g: g, st: "보기"}].concat(hs, u.s.map(s => ({t: "copy", s: s, g: g, st: "보고 쓰기"})),
      u.s.map(s => ({t: "recall", s: s, mode: "write", g: g, st: "안 보고 쓰기"})), [{t: "para", u: u.id, g: g, st: "통째로 쓰기"}]);
  }
  let steps = [{t: "view", u: u.id, g: g, st: "보기"}];
  let cl = [];
  // 10판(12/9 밤 본인 말: "한 질문에 답 하나" · "문법 공부는 안 하겠음"): 면접 답은 보기 → 질문 듣고 답하기뿐. 빈칸은 손으로 쓸 글(블록 · 만능 작문)에만
  u.s.forEach(s => SE[s].cloze.forEach((c, i) => cl.push({t: "cloze", s: s, c: i, o: shuffle([0, 1, 2, 3]), g: g, st: "빈칸"})));   // 11판(12/9 21:31 "단어는 빼면 안 됨"): 면접 답도 낱말 빈칸은 함
  steps = steps.concat(shuffle(cl));
  // 7판: 어순은 블록만(작문·면접 둘 다의 뼈대). 면접 답·주제·인사는 보기 → 빈칸 → 말하기. 손으로 쓰기는 없음(작문은 통째 쓰기에서만 손으로).
  if (u.kind === "b") u.s.forEach(s => { if (SE[s].chunks.length >= 3) steps.push({t: "order", s: s, perm: scramble(SE[s].chunks.length), built: [], g: g, st: "어순"}); });
  if (u.kind !== "i") u.s.forEach(s => steps.push({t: "recall", s: s, mode: "say", g: g, st: "말하기"}));
  if (u.q) steps.push({t: "speak", u: u.id, g: g, st: "말하기"});
  if (u.kind === "t" && !u.fr) steps.push({t: "pick", u: u.id, sel: [], g: g, st: "블록 고르기"});
  return steps;
}
function makeSession(kind, id, title, steps) {
  const groups = {};
  steps.forEach(s => { if (s.g) groups[s.g] = (groups[s.g] || 0) + 1; });
  const orig = JSON.stringify(steps);   // 19판: 끝난 뒤 '다시 하기'
  steps.push({t: "done"});
  return {orig: orig, kind: kind, id: id || "", title: title, steps: steps, pos: 0, groups: groups, d: today(), n1: 0, ok1: 0, missed: []};
}
function pickTopic(logKey) {
  const pool = topicsReady();
  if (!pool.length) return null;
  const cnt = {}, lastOk = {};
  S.log[logKey].forEach(x => { cnt[x.t] = (cnt[x.t] || 0) + 1; lastOk[x.t] = x.ok; });
  const min = Math.min.apply(null, pool.map(u => cnt[u.id] || 0));
  // 안 써 본 주제부터. 다 한 번씩 썼으면 '막혔음'으로 끝난 주제를 먼저 다시.
  if (min > 0 && logKey === "essay") { const stuck = pool.filter(u => lastOk[u.id] === 0); if (stuck.length) return shuffle(stuck)[0]; }
  return shuffle(pool.filter(u => (cnt[u.id] || 0) === min))[0];
}
// 복습이 길면 30분쯤씩 나눠서 한 판씩(단위 중간에서는 안 끊음)
const BATCH = 1800;
function cutBatch(steps, maxSec) {
  let acc = 0;
  for (let i = 0; i < steps.length; i++) {
    acc += stepSec(steps[i]);
    if (acc >= maxSec && i + 1 < steps.length && steps[i + 1].g !== steps[i].g) return steps.slice(0, i + 1);
  }
  return steps;
}
function reviewPart(d) {   // 지금 할 복습 한 판
  const P = planFor(d), r = buildReview(d), rem = Math.max(1, (P.rn || 1) - (P.rb || 0));
  return rem > 1 ? cutBatch(r.steps, sumSec(r.steps) / rem) : r.steps;
}
function buildSession(task) {
  if (task.t === "review") { const d = today(); return makeSession("review", "", dayRow(d).full ? "전체 복습" : "복습", reviewPart(d)); }
  if (task.t === "unit") { const u = U[task.id]; return makeSession("unit", u.id, utitle(u), unitSteps(u, task.free)); }
  if (task.t === "words") {
    const ws = planFor(today()).words.filter(id => !S.w[id] && !essLater(id));
    return makeSession("words", "", "손으로 쓸 낱말", ws.map(w => ({t: "hw", w: w, ph: 0, isNew: 1, g: "wn:" + w, st: "손으로 쓸 낱말"})));
  }
  if (task.t === "asm") {
    const u = task.id ? U[task.id] : pickTopic("asm"); if (!u) return null;
    const g = "asm:" + u.id;
    return makeSession("asm", u.id, "조립 드릴 · " + u.ko, [
      {t: "pick", u: u.id, sel: [], g: g, st: "블록 고르기"},
      {t: "recall", s: u.s[0], mode: "say", g: g, st: "첫 문장"},
      {t: "essay", u: u.id, timed: 0, el: 0, g: g, st: "통째 쓰기", un: essayUn(u)}]);
  }
  if (task.t === "essay") {
    const u = task.id ? U[task.id] : pickTopic("essay"); if (!u) return null;
    return makeSession("essay", u.id, "통째 쓰기 · " + u.ko, [{t: "essay", u: u.id, timed: 1, el: 0, g: "essay:" + u.id, st: "통째 쓰기", un: essayUn(u)}]);
  }
  if (task.t === "mock") {
    const seq = mockSeq(); if (!seq) return null;
    const steps = seq.map((id, i) => ({t: "mockq", q: id, k: i + 1, n: seq.length, g: "mock", st: "질문"}));
    steps.push({t: "mockend", qs: seq, flag: {}, g: "mock", st: "돌아보기"});
    return makeSession("mock", "", "면접 모의", steps);
  }
  if (task.t === "qs") {
    const ids = task.ids || (task.grp ? pickQsDay(task.grp, task.n || 10) : pickQs(task.n || 10, task.stuck));
    if (!ids.length) return null;
    return makeSession("qs", "", task.title || (task.stuck ? "막힌 질문" : "예상 질문"), ids.map((id, i) => ({t: "qa", q: id, k: i + 1, n: ids.length, g: "qa:" + id, st: "질문"})));
  }
  if (task.t === "un") {   // 9판: 그날 몫을 한 판으로(주제 여러 개)
    if (!unReady()) return null;
    const ts = task.id ? [UNI[task.id]].filter(Boolean) : task.key ? (task.all ? KEYUN.filter(unOk) : pickKeyUn(Math.max(1, task.n || KEYUN.length))) : pickUnseenN(Math.max(1, task.n || 1)); if (!ts.length) return null;
    return makeSession("un", ts.length === 1 ? ts[0].id : "", (task.key ? "주제별 첫 문장 쓰기" : "작문 변형 연습") + (ts.length > 1 ? " " + ts.length + "개" : ""), ts.map((t, i) => ({t: "unseen", n: t.id, k: i + 1, m: ts.length, g: "un:" + t.id, st: "첫 문장 쓰기"})));
  }
  if (task.t === "wrev") {   // 11판: 한자 쓰기 복습 — 어제까지 배운 낱말을 안 보고 한 번씩
    const d = today(), wd = planFor(d).wd || {}, ws = (task.free ? WNEED.filter(id => S.w[id]) : wordsLearned(d).filter(id => !wd[id]));
    return ws.length ? makeSession("wrev", "", "한자 쓰기 · 복습", ws.map(w => ({t: "hw", w: w, ph: 1, isNew: 0, g: (task.free ? "fp:" : "w:") + w, st: "한자 쓰기"}))) : null;
  }
  if (task.t === "ivall") {   // 11판 자유 연습: 면접 답 한 바퀴(질문 듣고 한 문장) — 기록은 틀린 문장만
    const us = COURSE.filter(u => u.kind === "i" && isDone(u.id));
    return us.length ? makeSession("ivall", "", "면접 답 한 바퀴", us.map(u => ({t: "speak", u: u.id, g: "fp:" + u.id, st: "면접 답"}))) : null;
  }
  if (task.t === "cw" || task.t === "corewr") {   // 19판: 만능 작문 문장을 글의 순서대로 안 보고 손으로(틀리면 뒤에서 다시)
    const ids = essIds(); if (!ids.length) return null;
    return makeSession("cw", "", "만능 작문 " + ids.length + "문장 안 보고 쓰기", ids.map(x => ({t: "recall", s: x, mode: "write", g: task.t === "cw" ? "cw:" + today() : "fp:cw", st: "안 보고 쓰기"})));
  }
  if (task.t === "coreall") {   // 11판 자유 연습: 만능 작문 문장 말하기(틀 문장 + 블록 ②①⑤)
    if (!FRU || !isDone(FRU.id)) return null;
    let ids = [];   // 13판: 글의 순서대로 — 첫 문장 → 블록 ② → ① → ⑤ → 끝 문장
    FRU.blocks.forEach(b => { ids = ids.concat(U[b].s); });
    ids = FRU.s.slice(0, 1).concat(ids, FRU.s.slice(1));
    return makeSession("coreall", "", "만능 작문 문장 말하기", ids.map(x => ({t: "recall", s: x, mode: "say", g: "fp:" + SE[x].u, st: "만능 작문"})));
  }
  if (task.t === "again") {   // 9판: 전체 복습 두 번째 바퀴
    const a = AGAIN.filter(x => x.id === task.id)[0], st = a ? againSteps(a, today()) : [];
    return st.length ? makeSession("again", a.id, a.title, st) : null;
  }
  return null;
}
/* 면접 모의: 묶음 3개(거의 확실한 것 2 + 그 밖 1 — 9판은 외우지 않은 답의 질문) × (큰 질문 + 이어지는 꼬리 질문 1~2개) + 마지막 '질문 있습니까'.
   안 해 본 것·막혔던 것 먼저. 큰 질문은 가끔 바꿔 묻는 말로 나옴. */
function mockSeq() {
  const pool = mockChains();
  if (pool.length < 3) return null;
  const sc = {};
  pool.forEach(c => { const r = qrec(c.main); sc[c.k] = (r.n ? (r.ok ? 2 : 1) : 0) + Math.random() * 1.4; });
  const sorted = pool.slice().sort((a, b) => sc[a.k] - sc[b.k]);
  const pick = sorted.filter(c => c.cat === "A").slice(0, 2);
  const rest = sorted.filter(c => pick.indexOf(c) < 0), other = rest.filter(c => c.cat === "B")[0];
  if (other) pick.push(other);   // 9판: 외우지 않은 답의 질문 하나를 늘 넣음(대처 연습)
  rest.forEach(c => { if (pick.length < 3 && pick.indexOf(c) < 0) pick.push(c); });
  const seq = [];
  shuffle(pick).forEach((c, i) => {
    const m = QI[c.main], vars = (QKIDS[m.id] || []).map(id => QI[id]).filter(k => k.rel === "var" && qKnown(k));
    seq.push(vars.length && Math.random() < 0.3 ? shuffle(vars)[0].id : m.id);
    const fus = c.q.filter(q => q.rel === "fu" && qKnown(q));
    shuffle(fus.slice()).slice(0, i === 0 ? 2 : 1).sort((a, b) => c.q.indexOf(a) - c.q.indexOf(b)).forEach(q => seq.push(q.id));   // 꼬리 질문은 묶음 안의 순서대로
    if (i === 0) { const tk = shuffle(QM.filter(q => chOf(q).talk))[0]; if (tk) seq.push(tk.id); }   // 15판: 첫 묶음 뒤에 가벼운 말 하나(한마디로 반응)
  });
  const last = QM.filter(q => /質問はありますか/.test(q.plain) && qKnown(q))[0];
  if (last) seq.push(last.id);
  return seq;
}

/* ---------- 오늘 할 것 ---------- */
// 7판: 12/6에 해 보니 앱 어림보다 두 배 가까이 걸림(본인 말) → 실제에 맞춤
const SEC = {copy: 75, para: 110, view: 40, hwNew: 150, hw: 25, cloze: 35, order: 60, write: 180, say: 45, speak: 80, pick: 40, mockq: 50, mockend: 120, qa: 45, unseen: 360};
const QBATCH = 10;   // 예상 질문은 10개씩 한 판
function stepSec(s) {
  if (s.t === "copy") return SEC.copy;
  if (s.t === "para") return SEC.para * U[s.u].s.length;
  if (s.t === "view") return SEC.view * U[s.u].s.length;
  if (s.t === "hw") return s.isNew ? SEC.hwNew : SEC.hw;
  if (s.t === "recall") return s.mode === "write" ? SEC.write : SEC.say;
  if (s.t === "essay") return s.timed ? 2400 : 1200;   // 30분 쓰기 + 모범 글과 비교
  if (s.t === "speak" && U[s.u].kind === "i") return 25 + 18 * U[s.u].s.length;
  if (s.t === "unseen") return UNI[s.n].cp ? 75 : GAL(UNI[s.n]) ? 180 : UNI[s.n].same ? 120 : 300;   // 12판: 첫 문장만 손으로 — 주제를 베껴 쓰기(1분쯤) · 외운 첫 문장(2분)   // 10판: 면접 답은 한 문장(43초) · 두 문장(61초)
  return SEC[s.t] || 0;
}
const sumSec = steps => steps.reduce((a, s) => a + stepSec(s), 0);
function durText(sec) { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? "약 " + m + "분" : "약 " + Math.floor(m / 60) + "시간" + (m % 60 ? " " + (m % 60) + "분" : ""); }
function tasks(d) {
  const P = planFor(d), out = [];
  if (phase(d) === "exam" || isRest(d)) return out;   // 시험 날·비운 날에는 시키는 것이 없음(홈에서 원하면 말로 훑어보기)
  const rv = buildReview(d), total = sumSec(rv.steps), rb = P.rb || 0;
  if (P.rn == null) { P.rn = !rv.steps.length ? 0 : total <= 2400 ? 1 : Math.ceil(total / BATCH); if (S.plan[d]) save(); }
  const rn = Math.max(P.rn, rb + (rv.steps.length ? 1 : 0)), revs = [];
  const part = rv.steps.length ? reviewPart(d) : [], nw = part.filter(x => x.t === "hw").length;
  for (let i = 0; i < rn; i++) {
    const done = i < rb || !rv.steps.length, isNext = !done && i === rb;
    revs.push({t: "review", done: done, title: (dayRow(d).full ? "전체 복습" : "복습") + (rn > 1 ? " " + (i + 1) + "/" + rn : ""),
      sub: isNext ? "문장 " + (part.length - nw) + (nw ? " · 낱말 " + nw : "") : "", sec: done ? 0 : isNext ? sumSec(part) : (total - sumSec(part)) / Math.max(1, rn - rb - 1)});
  }
  const words = [], units = [], essays = [], mocks = [];
  const pw = (P.words || []).filter(id => !essLater(id));   // 19판: 만능 작문 단원에서 배우는 한자는 그 단원에서(여기는 나머지 — 주제별 첫 문장 등)
  if (pw.length) { const lw = pw.filter(id => !S.w[id]); words.push({t: "words", done: !lw.length, title: "작문 한자 " + (lw.length || pw.length) + "개", sub: "따라 쓰기 → 안 보고 쓰기", sec: lw.length * (SEC.hwNew + SEC.hw)}); }
  const cws = [];   // 19판: 만능 작문 문장을 안 보고 손으로
  if (dayRow(d).cw && FRU) cws.push({t: "cw", done: (P.cw || 0) >= dayRow(d).cw, title: "만능 작문 " + essIds().length + "문장 안 보고 쓰기", sub: "한국어를 보고 한 문장씩 · 틀리면 다시", sec: essIds().length * SEC.write, off: ![FRU.id].concat(FRU.blocks).every(isDone)});
  P.new.forEach(id => { const u = U[id]; units.push({t: "unit", id: id, done: isDone(id), title: u.fr ? "만능 작문 · 첫 문장과 끝 문장" : utitle(u), sub: "새로", sec: isDone(id) ? 0 : sumSec(unitSteps(u))}); });
  const ready = topicsReady().length > 0;
  const eDone = logCount("essay", d), eAll = FRU ? S.log.essay.filter(x => x.t === FRU.id).length : 0;
  for (let i = 0; i < P.essay; i++) { const tp = i < eDone || !FRU ? "" : essayUn(FRU, eAll + (i - eDone));   // 남은 편에 차례대로 주제를 붙임
    essays.push({t: "essay", done: i < eDone, title: "만능 작문 쓰기 " + (P.essay > 1 ? (i + 1) + "편째" : "1편"), sub: i < eDone ? "손으로" : tp ? "주제: " + UNI[tp].ko : "그대로 · 보고 써도 돼요", sec: 2400, off: !ready}); }
  for (let i = 0; i < P.mock; i++) mocks.push({t: "mock", done: i < logCount("mock", d), title: "면접 모의" + (P.mock > 1 ? " " + (i + 1) + "번째" : ""), sub: "큰 질문 3개와 이어지는 질문", sec: 720, off: mockChains().length < 3});
  // 예상 질문 훑기: 10개씩 한 판. 해 본 질문 수로 끝났는지 봄
  const qts = [], uns = [];
  if (P.q) {
    const got = qTried() - (P.q0 || 0), nT = Math.ceil(P.q / QBATCH), all = qTried() >= QM.length;
    for (let i = 0; i < nT; i++) {
      const upto = Math.min(P.q, (i + 1) * QBATCH), n = upto - i * QBATCH;
      qts.push({t: "qs", n: n, done: all || got >= upto, title: "예상 질문 " + n + "개" + (nT > 1 ? " (" + (i + 1) + "/" + nT + ")" : ""), sub: "꼭 하는 말부터", sec: n * SEC.qa});
    }
  }
  // 11판: 예상 질문은 날마다 전부(외우는 답의 큰 질문은 복습에서) — 꼭 나오는 것 / 그 밖, 10개씩 한 판
  const qA = [], qT = [], qB = [], qL = {a: qA, t: qT, b: qB};
  if (dayRow(d).qall) QGRP.filter(g => !dayRow(d).qg || dayRow(d).qg.indexOf(g.id) >= 0).forEach(g => {   // 18판: qg = 그 회분에 넣는 묶음(없으면 전부)
    const pool = qDayPool(g), qd = P.qd || {}, got = pool.filter(q => qd[q.id]).length, nT = Math.ceil(pool.length / QBATCH);
    for (let i = 0; i < nT; i++) {
      const upto = Math.min(pool.length, (i + 1) * QBATCH), n = upto - i * QBATCH;
      qL[g.id].push({t: "qs", grp: g.id, n: n, done: got >= upto, title: g.title + (nT > 1 ? " (" + (i + 1) + "/" + nT + ")" : ""), sub: i === 0 ? g.sub : "", sec: n * SEC.qa});
    }
  });
  if (P.un) { const left = Math.max(0, P.un - logCount("un", d)), nx = pickKeyUn(left);   // 11판: 핵심 주제를 날마다 전부, 바뀌는 문장만 손으로
    uns.push({t: "un", key: 1, n: left, done: !left, title: "갈래 세 문장 쓰기" + (P.un > 1 ? " " + P.un + "개" : ""), sub: "갈래마다 주제에 답하는 세 문장을 손으로", sec: left ? sumSec(nx.map(t => ({t: "unseen", n: t.id}))) : 0, off: !unReady()}); }
  const wrevs = [];
  if (dayRow(d).wr) { const pool = wordsLearned(d), wd = P.wd || {}, lw = pool.filter(id => !wd[id]);
    if (pool.length) wrevs.push({t: "wrev", done: !lw.length, title: "한자 복습 " + pool.length + "개", sub: "안 보고 한 번씩", sec: lw.length * SEC.hw}); }
  const ags = [];
  if ((dayRow(d).full || 0) >= 2 || dayRow(d).again) AGAIN.forEach(a => { const us = againUnits(a), st = againSteps(a, d);
    ags.push({t: "again", id: a.id, done: us.length > 0 && !st.length, title: a.title, sub: a.sub, sec: sumSec(st), off: !us.length}); });
  // 순서(11판 · 중요한 것부터, 쓰기와 말하기를 번갈아): 복습 첫 판 → 새 단위 → (again 날: 면접 답 한 바퀴) → 한자 복습 → 쓰기 ①(보고 써도 됨) → 남은 복습 → 예상 질문 · 꼭 → 새 한자 낱말 → 주제별 바꿔 쓰기 → 쓰기 ② → 예상 질문 · 그 밖 → (쓰기 ③) → 면접 모의 → 한 번 더
  const E = essays.slice(), ag1 = dayRow(d).again ? ags : [], ag2 = dayRow(d).again ? [] : ags;
  /* 13판(12/9 22:57 본인 말: "작문은 오늘 쓰는 건 안 하고 작문에 나오는 한자들이랑 단어도 봐야 하고 … 작문 자체를 일단 외우는 것, 그리고 면접에서 필수로 나오는 것 위주"):
     새 단원을 배우는 회분은 만능 작문 외우기 → 작문에 나오는 한자 → 면접 답(꼭 나오는 것부터) → 질문 → 쓰기 순서. 복습하는 회분은 그대로. */
  if (d <= lastNewDay) {
    const ess = FRU ? [FRU.id].concat(FRU.blocks) : [], uE = units.filter(t => ess.indexOf(t.id) >= 0), uR = units.filter(t => ess.indexOf(t.id) < 0);
    // 19판: 작문을 먼저 — 만능 작문 단원(한자 · 보고 쓰기 · 안 보고 쓰기) → 남은 작문 한자 → 문장 안 보고 쓰기 → 주제별 첫 문장 → 통째 쓰기 → 면접
    return revs.slice(0, 1).concat(uE, words, wrevs, cws, uns, E.splice(0, 1), uR, ag1, revs.slice(1), qts, qA, qT, qB, E, mocks, ag2);
  }
  let out2 = revs.slice(0, 1).concat(units, words, wrevs, cws, uns);
  if (E.length) out2.push(E.shift());
  return out2.concat(ag1, revs.slice(1), qts, qA, qT, qB, E, mocks, ag2);
}
const nextTask = d => tasks(d).filter(t => !t.done && !t.off)[0] || null;
// 19판(본인 말: "한 단원을 다 하고 다음으로 넘어가면 그다음 단원으로 — 하지 않은 이전 단원이 아니라"): 방금 한 것의 다음 칸부터
const tkey = t => t ? t.t + "|" + (t.id || t.grp || "") + "|" + (t.t === "qs" || t.t === "review" || t.t === "essay" ? t.title : "") : "";
function nextAfter(d, from) {
  const T = tasks(d).filter(t => !t.off), i = from ? T.findIndex(t => tkey(t) === from) : -1;
  if (i >= 0) { if (!T[i].done) return T[i]; const nx = T.slice(i + 1).filter(t => !t.done)[0]; if (nx) return nx; }
  return nextTask(d);
}
function liveSess() {
  const s = S.sess;
  if (!s || s.fin) return null;
  if ((s.kind === "review" || s.kind === "again") && s.d !== today()) return null;   // 복습은 그날 것만
  return s;
}

/* ---------- 음성 ---------- */
const AU = {el: new Audio(), cache: {}, token: 0, cancel: null, ok: false};
const clipUrl = h => "audio/" + h + ".mp3";
/* 미리 보기 카드용 음성 묶음: D.pk = {i: {클립 이름: [묶음 번호, 시작, 길이]}} 가 있으면 audio/p<번호>.mp3 에서 잘라 씀.
   (카드 하나에 파일을 512개까지만 올릴 수 있어서 묶음. 사이트 판에는 D.pk 가 없고 클립마다 파일이 따로 있음.) */
const PKB = {};
function packBuf(k) {
  return PKB[k] || (PKB[k] = fetch("audio/p" + k + ".mp3").then(r => { if (!r.ok) throw new Error("no pack"); return r.arrayBuffer(); }).catch(e => { delete PKB[k]; throw e; }));
}
function blobUrl(h) {
  if (AU.cache[h]) return Promise.resolve(AU.cache[h]);
  if (D.pk) {
    const x = D.pk.i[h];
    if (!x) return Promise.reject(new Error("no clip"));
    return packBuf(x[0]).then(b => (AU.cache[h] = URL.createObjectURL(new Blob([b.slice(x[1], x[1] + x[2])], {type: "audio/mpeg"}))));
  }
  return fetch(clipUrl(h)).then(r => { if (!r.ok) throw new Error("no clip"); return r.blob(); }).then(b => (AU.cache[h] = URL.createObjectURL(b)));
}
function preload(list) { (list || []).forEach(h => { if (h) blobUrl(h).catch(() => {}); }); }
function stopAudio() { AU.token++; try { AU.el.pause(); } catch (e) {} if (AU.cancel) AU.cancel(); }
function play(list) {
  stopAudio();
  const tk = AU.token;
  let p = Promise.resolve();
  (list || []).filter(Boolean).forEach((h, i) => {
    p = p.then(() => tk !== AU.token ? null : blobUrl(h).then(u => {
      if (tk !== AU.token) return null;
      return new Promise(res => {
        const done = () => { AU.el.onended = AU.el.onerror = null; AU.cancel = null; res(); };
        AU.cancel = done;
        AU.el.onended = () => setTimeout(done, 280);
        AU.el.onerror = done;
        AU.el.src = u;
        AU.el.playbackRate = S.set.rate || 1;
        const pr = AU.el.play();
        if (pr && pr.catch) pr.catch(done);
      });
    }).catch(() => null));
  });
  return p;
}
function unlockAudio() {
  if (AU.ok) return;
  AU.ok = true;
  try {
    const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    AU.el.src = URL.createObjectURL(new Blob([buf], {type: "audio/wav"}));
    const pr = AU.el.play();
    if (pr && pr.catch) pr.catch(() => {});
  } catch (e) {}
}
document.addEventListener("pointerdown", unlockAudio, {once: true, capture: true});
const playBtn = (list, label) => '<button class="play' + (label ? " txt" : "") + '" data-act="play" data-au="' + list.join(",") + '" aria-label="듣기">' + (label ? "▶ " + label : "▶") + "</button>";
function allClips() {   // 설정에서 고른 질문 목소리 것만
  const s = {};
  Object.keys(SE).forEach(k => { s[SE[k].au] = 1; });
  D.units.forEach(u => { if (u.q) s[qau(u.q)] = 1; });
  QS.forEach(q => { s[qau(q)] = 1; q.a.forEach(a => { if (a.sa) s[a.sa.au] = 1; }); });
  return Object.keys(s);
}

/* ---------- 그리기: 공통 ---------- */
function furiClass() { document.body.classList.toggle("nofuri", !S.set.furi); }
function dchip() {
  if (!D.exam) return "";
  const k = diffDays(clockDay(), D.exam);
  return '<span class="dchip">' + (k > 0 ? "D-" + k : k === 0 ? "D-DAY" : "") + "</span>";
}
const furiBtn = () => '<button class="tbtn fz" data-act="furi" aria-pressed="' + !!S.set.furi + '" aria-label="후리가나 켜고 끄기">후리가나</button>';
/* 뒤로: 앱 안에서 지나온 화면(NAVH)으로. 지나온 화면이 없으면(주소로 바로 열었을 때) 위 화면(fb)으로. */
function backTo(fb) { const n = NAVH.length; return n > 1 ? NAVH[n - 2][0] : fb; }
function backBtns(fb) {
  const home = backTo(fb) === "#/";
  return '<button class="tbtn" data-act="back" data-fb="' + fb + '">' + (home ? "← 홈" : "← 뒤로") + "</button>" + (home ? "" : '<a class="tbtn" href="#/">홈</a>');
}
function topHome(back) {
  return '<header class="top">' + (back ? backBtns("#/") : '<a class="brand" href="#/">작문·면접</a>') +
    '<span class="top-sp"></span>' + dchip() + furiBtn() + (back ? "" : '<a class="tbtn" href="#/list">목록</a>') + "</header>";
}
function sentRow(sid, noRole, voc, noGl) {   // voc: 보기 단계·단위 화면(끊어 읽기를 펼쳐 둠) · noGl: 풀이 없이(시험 날 화면)
  const s = SE[sid], tags = [];
  const tag = s.when || (noRole ? "" : s.role);
  if (tag) tags.push(esc(tag));
  if (s.o) tags.push("원서에 쓴 문장");
  if (s.st) tags.push('<span class="mine">' + stName(s.st) + "</span>");
  const g = noGl ? "" : glossHtml(sid, !!voc);
  return '<div class="sent">' + (tags.length ? '<span class="role">' + tags.join(" · ") + "</span>" : "") +
    '<div class="row"><p class="jmid ja">' + s.html + "</p>" + playBtn([s.au]) + '</div><p class="kr">' + esc(s.ko) + "</p>" + (g || (voc ? vocHtml(s) : "")) + "</div>";
}
/* ---------- 풀이: ① 끊어 읽기 ② 문법 ③ 단어 ④ 쓸 때 조심 ⑤ 같은 문법 ---------- */
const glId = sid => { const s = SE[sid]; if (!s) return null; const g = s.ref || sid; return GL[g] ? g : null; };
const chunkLine = g => '<div class="glc">' + g.c.map(c => '<span class="ck"><span class="cj ja">' + c[0] + '</span><span class="cm">' + esc(c[1]) + "</span></span>").join("") + "</div>";
const gpMore = p => '<p class="gl-f"><b>꼴</b> ' + p.f + '</p><p class="gl-f"><b>뜻</b> ' + p.m + "</p>" + (p.p ? '<p class="gl-f"><b>헷갈리는 짝</b> ' + p.p + "</p>" : "");
function sameOf(gid, pid) {   // 같은 문법이 나오는 다른 문장: 앞에서 외운 것(가까운 것부터) → 뒤에 나올 것, 2개까지
  const u = GP[pid].u, i = u.indexOf(gid), out = [];
  for (let k = i - 1; k >= 0 && out.length < 2; k--) out.push(u[k]);
  for (let k = i + 1; k < u.length && out.length < 2; k++) out.push(u[k]);
  return out;
}
function glBody(gid) {
  const g = GL[gid];
  let h = "";
  const ps = g.g.filter(x => GP[x[0]]);
  if (ps.length) {
    h += '<p class="gl-h">문법</p>' + ps.map(x => {
      const p = GP[x[0]], first = p.u[0] === gid;
      return '<div class="gl-p"><p class="gl-n ja">' + p.n + '</p><p class="gl-t">' + x[1] + "</p>" +
        (first ? gpMore(p) : '<details class="gl-1"><summary>처음 나온 문장으로</summary><p class="gl-ex ja">' + SE[p.u[0]].html + '</p><p class="gl-exk">' + esc(SE[p.u[0]].ko) + "</p>" + gpMore(p) + "</details>") + "</div>";
    }).join("");
  }
  if (g.w.length) h += '<p class="gl-h">단어</p><ul class="gl-w">' + g.w.map(wordLi).join("") + "</ul>";
  if (g.care) h += '<p class="gl-h">쓸 때 조심</p><p class="gl-t">' + g.care + "</p>";
  const same = ps.map(x => [x[0], sameOf(gid, x[0])]).filter(x => x[1].length);
  if (same.length) h += '<p class="gl-h">같은 문법</p>' + same.map(x => '<div class="gl-s"><p class="gl-n ja">' + GP[x[0]].n + "</p>" +
    x[1].map(o => '<p class="gl-ex ja">' + SE[o].html + '</p><p class="gl-exk">' + esc(SE[o].ko) + "</p>").join("") + "</div>").join("");
  return h;
}
function glossHtml(sid, open) {   // open: 끊어 읽기를 늘 보이게(보기 단계 · 단위 화면). 아니면 '풀이'를 눌러야 보임(답을 본 뒤에만 부름)
  const gid = glId(sid);
  if (!gid) return "";
  const g = GL[gid], n = g.g.filter(x => GP[x[0]]).length;
  const sm = [n ? "문법 " + n : "", g.w.length ? "단어 " + g.w.length : "", g.care ? "쓸 때 조심" : ""].filter(Boolean).join(" · ");
  const sum = '<summary>' + (open ? "풀이" : "풀이 · 끊어 읽기") + (sm ? ' <span class="gl-sm">' + sm + "</span>" : "") + "</summary>";
  return '<div class="gl">' + (open ? chunkLine(g) : "") + '<details class="glx">' + sum + (open ? "" : chunkLine(g)) + glBody(gid) + "</details></div>";
}
const wordLi = w => '<li><span class="ja gl-wj">' + w[0] + (w[4] ? '<span class="gl-k">〔' + w[4] + "〕</span>" : "") + "</span> " + esc(w[1]) +
  (w[2] ? ' <span class="gl-hj">' + esc(w[2]) + "</span>" : "") + (w[3] ? '<span class="gl-note"> · ' + w[3] + "</span>" : "") + (w[5].length ? " " + w[5].map(m => '<span class="gl-m">' + esc(m) + "</span>").join("") : "") + "</li>";
function qwHtml(q) {   // 질문 낱말: 질문 글이 보일 때만 부름
  const ws = q && QW[q.plain];
  return ws && ws.length ? '<details class="glx glq"><summary>질문 낱말 <span class="gl-sm">' + ws.length + "개</span></summary>" + '<ul class="gl-w">' + ws.map(wordLi).join("") + "</ul></details>" : "";
}
function czLine(sid, c) {   // 빈칸을 틀렸을 때: 그 빈칸의 문법 한 줄
  const gid = glId(sid), g = gid && GL[gid];
  return g && g.cz[c] ? '<p class="gl-cz">' + g.cz[c] + "</p>" : "";
}
function vocHtml(s) {   // 단어장(bjt-words)에 있는 낱말: 누르면 읽기와 뜻
  const ids = (s.voc || []).filter(id => VOC[id]);
  if (!ids.length) return "";
  return '<div class="voc"><span class="vl">단어장</span>' + ids.map(id => '<button class="vc ja" data-act="voc" data-v="' + id + '" aria-pressed="false">' + esc(VOC[id].w) + "</button>").join("") + '<span class="vd"></span></div>';
}
function saRow(sa) {
  return '<div class="sent"><span class="role">짧은 답' + (sa.st ? ' · <span class="mine">' + stName(sa.st) + "</span>" : "") + '</span><div class="row"><p class="jmid ja">' + sa.html + "</p>" + playBtn([sa.au]) +
    '</div><p class="kr">' + esc(sa.ko) + "</p></div>";
}
const ansHtml = q => q.a.map(a => (a.sa ? saRow(a.sa) : a.s.map(s => sentRow(s, true)).join(""))).join("");
const catName = c => { const x = (D.qcats || []).filter(y => y[0] === c)[0]; return x ? x[1] : c; };
const qtags = q => (q.core ? " · 꼭 나오는 질문" : "") + (chOf(q).talk ? "" : q.rel === "fu" ? " · 이어지는 질문" : q.rel === "var" ? " · 바꿔 묻는 말" : "") + (q.x ? " · 연습에서 뺀 질문" : "") + (q.hard ? " · 압박 질문" : "") + (q.chk ? " · 내 답" : "");
const fr = t => t.replace(/\[([^|\]]+)\|([^\]]+)\]/g, "<ruby>$1<rt>$2</rt></ruby>");
const jx = t => '<span class="ja">' + fr(t) + "</span>";
const TALK_RULES = "<li>먼저 가르기: <b>질문</b>인지, <b>그냥 하는 말</b>인지. 그냥 하는 말에는 <b>한마디만</b> 하고 끝내요.</li>" +
  "<li>칭찬 · 감상 → " + jx("「ありがとうございます。」") + "</li>" +
  "<li>맞는지 확인(말끝 " + jx("〜んですね") + ") → " + jx("「はい、そうです。」") + " 다르면 " + jx("「いいえ、」") + " + 바른 내용</li>" +
  "<li>충고 · 걱정(말끝 " + jx("〜ですよ") + ") → " + jx("「はい、がんばります。」") + "</li>" +
  "<li>안내 · 부탁 → " + jx("「はい、[分|わ]かりました。」") + " · " + jx("「はい、すみません。」") + "</li>" +
  "<li>맞장구(" + jx("そうですか · なるほど") + ") → " + jx("「はい。」") + "만</li>" +
  "<li>가벼운 예/아니요 질문 → " + jx("「はい」 · 「いいえ」") + " + 질문에 나온 말 그대로 한 번</li>" +
  "<li>아직 안 정한 것 → " + jx("「まだ[決|き]めていません。」") + " · 모르는 것 → " + jx("「それはまだよく[分|わ]かりません。」") + "</li>" +
  "<li>못 알아들음 → " + jx("「もう[一度|いちど]お[願|ねが]いできますか。」") + " · 생각할 시간 → " + jx("「[少|すこ]し[考|かんが]えてもよろしいですか。」") + "</li>" +
  "<li>처음 듣는 질문(왜 · 무엇 · 어떤) → 가장 가까운 외운 답 <b>한 문장</b>. 길게 지어내지 않아요.</li>";
const talkBox = q => qTalk(q) ? '<details style="margin-top:14px"><summary class="small">반응하는 틀 보기</summary><ul class="plan3">' + TALK_RULES + "</ul></details>" : "";
const qInst = q => chOf(q).talk ? "면접관의 말을 듣고 한마디로 반응하세요. 길게 말하지 않아요." : "질문을 듣고 소리 내어 답하세요. 20초 안쪽으로.";
const qstat = id => { const r = qrec(id); return r.n ? (r.ok ? "답했음" : "막혔음") : "아직"; };
function unseenHtml(t) {   // 처음 보는 주제의 모범 글. 밑줄 = 그 자리에서 짓거나 고쳐 쓰는 문장
  const xs = h => '<span class="xs">' + h + "</span>";
  if (t.same) {
    const ps = essayParas(U[t.same], t.sw);
    if (t.fh) ps[0] = xs(t.fh);
    if (t.lh) ps[2] = xs(t.lh);
    return '<div class="essay">' + ps.map(p => '<p class="ja">' + p + "</p>").join("") + "</div>";
  }
  let body = t.x.map(x => xs(x.html)).join("") + (t.br ? SE[t.br].html : "");
  t.body.forEach(it => { body += U[it.b].s.map(s => SE[s].html).join(""); });
  return '<div class="essay">' + [t.fh ? xs(t.fh) : SE[t.f].html, body, t.lh ? xs(t.lh) : SE[t.l].html].map(p => '<p class="ja">' + p + "</p>").join("") + "</div>";
}
/* 8판: 작문은 만능 작문 하나를 조금 바꿔서 씀. 화면마다 같은 말로 보여 줌 */
/* 12판(12/9 22:23 본인 말: "너무 많은 문장을 쓸 수 있게 외우는 건 힘들어 · 작문 쪽을 손볼 필요 · 너가 잘 판단해서"): 어떤 주제든 바뀌는 것은 첫 문장 하나뿐 */
/* 15판(12/10 본인 말: "확실히 이 주제에 맞는 답 · 하나만 외워서 쓴 것 같다는 티가 안 나야"): 첫 문장은 주제에 바로 답하는 문장으로(작문의 기본형 — 첫 문장에서 물음에 답함) */
const ANS_TAIL = ["", "について、私は自分の経験から考えたことをかきます。", "は、かばんを作ることです。", "は、かばんを作りたいからです。"];
const VAR_RULES = "<li>시험지의 주제를 보고 <b>가장 가까운 갈래 하나</b>를 골라요 — 1 내 나라·장소 · 2 장래·꿈·유학 · 3 패션 · 4 일본 · 5 나(장점·노력).</li>" +
  "<li>글 = <b>그 갈래의 세 문장</b>(주제에 답하는 부분) → <b>만능 작문</b>(「ここで、私の経験を一つ書きます。」부터 끝 문장까지 그대로). 합쳐서 255~280자예요.</li>" +
  "<li>주제의 말이 갈래와 조금 다르면, 갈래마다 적힌 안내대로 한 문장만 주제의 말로 바꿔요(예: 명소 → 「私の国の名所は、…」). 어느 갈래에도 안 맞으면 가장 비슷한 갈래를 그대로 써요. 세 문장은 빼지 않아요.</li>";
const vtag = t => t.tag ? " · " + esc(t.tag) : "";
const GAL = t => !!(t && t.p && t.p <= 5);   // 20판: 갈래 다섯(주제에 답하는 세 문장)
const varOf = uid => UNS.filter(t => t.of === uid)[0] || null;   // 예전에 따로 외우던 주제 글 → 그 주제의 변형
function unseenPlan(t) {
  if (t.same) {
    let h = (t.cp > 1 ? "<li>첫 문장: 시험지의 주제를 <b>그대로 베끼고</b> 「" + ANS_TAIL[t.cp] + "」를 붙여요(밑줄): " + esc(t.fko || "") + "</li>"
      : t.cp ? "<li>첫 문장: 시험지의 주제를 <b>그대로 베껴서</b> 써요" + (t.fh ? "(밑줄): " + esc(t.fko || "") : " — 이 주제는 길어서 「このテーマについて、…」 그대로") + "</li>"
      : GAL(t) ? "<li>첫머리 = <b>이 갈래의 세 문장</b>(밑줄): " + esc(t.fko || "") + "</li>"
      : "<li>첫 문장만 <b>외운 문장</b>으로 바꿔요(밑줄): " + esc(t.fko || "") + "</li>") + "<li>그 뒤는 만능 작문 그대로: " + esc(comboText(U[t.same]).replace("첫 문장 → ", "")) + "</li>";
    if (t.sw) Object.keys(t.sw).forEach(sid => { h += "<li>본문 한 문장을 바꿔요(밑줄): " + esc(t.sw[sid].ko) + "</li>"; });
    if (t.lko) h += "<li>끝 문장도 주제로 돌아오게 바꿔요(밑줄): " + esc(t.lko) + "</li>";
    return h;
  }
  if (t.fko) return "<li>2번 방법: <b>첫 문장부터 주제에 답해요</b>(밑줄): " + esc(t.fko) + "</li><li>→ " + (t.x.length ? "답하는 문장 " + t.x.length + "개 더 → " : "") + (t.brn ? "연결 문장 " + (t.brn === 2 ? "②" : "①") + " → " : "") + t.blocks.map(b => "블록 " + CIRC[U[b].no - 1]).join(" → ") + " → 끝 문장" + (t.lko ? "(주제로 돌아오게 바꿔요, 밑줄: " + esc(t.lko) + ")" : "") + "</li>" +
    "<li>답하는 문장(밑줄)은 그 자리에서 쓰는 문장의 보기예요. 첫 문장만이라도 주제의 말을 넣어 쓰면, 그 주제를 보고 쓴 글이 돼요.</li>" +
    t.x.map((x, i) => "<li>답하는 문장 " + (i + 2) + ": " + esc(x.ko) + "</li>").join("");
  return "<li>2번 방법: 만능 작문의 첫 문장(「このテーマ」 그대로) → 주제에 답하는 문장 " + t.x.length + "개 → " + (t.brn ? "연결 문장 " + (t.brn === 2 ? "②" : "①") + " → " : "") + t.blocks.map(b => "블록 " + CIRC[U[b].no - 1]).join(" → ") + " → 끝 문장" + (t.lko ? "(주제로 돌아오게 바꿔요, 밑줄: " + esc(t.lko) + ")" : "") + "</li>" +
    "<li>답하는 문장(밑줄)은 그 자리에서 쓰는 문장의 보기예요. 똑같이 외우지 않아도 돼요. 첫째 문장(주제의 말이 들어간 문장)만이라도 쓰면 되고, 그러면 글이 조금 짧아질 뿐이에요.</li>" +
    t.x.map((x, i) => "<li>답하는 문장 " + (i + 1) + ": " + esc(x.ko) + "</li>").join("");
}
function essayParas(u, sw) {   // sw = 처음 보는 주제에서 바꿔 쓰는 문장 {문장 id: {h}}
  let body = "";
  const one = sid => (sw && sw[sid] ? '<span class="xs">' + sw[sid].h + "</span>" : SE[sid].html);
  u.body.forEach(it => { body += it.b ? U[it.b].s.map(one).join("") : one(it.s); });
  return [SE[u.s[0]].html, body, SE[u.s[u.s.length - 1]].html];
}
const essayHtml = (u, fh) => { const ps = essayParas(u); if (fh) ps[0] = '<span class="xs">' + fh + "</span>"; return '<div class="essay">' + ps.map(p => '<p class="ja">' + p + "</p>").join("") + "</div>"; };   // fh = 주제에 맞게 고쳐 쓴 첫 문장
function comboText(u) {
  const parts = [];
  let x = 0;
  u.body.forEach(it => { if (it.b) { if (x) { parts.push("전용 문장 " + x + "개"); x = 0; } parts.push("블록 " + CIRC[U[it.b].no - 1]); } else x++; });
  if (x) parts.push("전용 문장 " + x + "개");
  return "첫 문장 → " + parts.join(" → ") + " → 끝 문장";
}
function strokeFig(ch) {
  const ds = D.strokes[ch];
  if (!ds) return "";
  let g = '<line x1="54.5" y1="4" x2="54.5" y2="105"/><line x1="4" y1="54.5" x2="105" y2="54.5"/>';
  ds.forEach((d, i) => {
    g += '<path d="' + d + '"/>';
    const m = /^M\s*([\d.]+)[ ,]+([\d.]+)/i.exec(d);
    if (m) g += '<text x="' + (Math.max(4, +m[1] - 6)).toFixed(1) + '" y="' + (Math.max(8, +m[2] - 1)).toFixed(1) + '">' + (i + 1) + "</text>";
  });
  return '<figure><svg viewBox="0 0 109 109" data-act="strokes" role="img" aria-label="' + ch + ' 획순">' + g + "</svg><figcaption>" + ds.length + "획 · 누르면 순서대로</figcaption></figure>";
}
// 20판(12/11 본인 말: "이 한자가 무슨 한자인지 알려 줘야 · 알아야 할 정도의 훈독·음독과 뜻만, 간단하게"): 한자마다 뜻(훈음) · 음 · 훈 — 단어장 앱의 한자 카드에서
// 22판: 부품마다 그 부분의 획만 그린 작은 글자(한자카드의 획 번호 · 보이는 범위 그대로) + 이름
function kzg(c, p) {
  if (typeof p[1] === "string") return '<span class="ja" style="font-size:20px;color:var(--ink)">' + esc(p[1]) + "</span>";
  const st = D.strokes && D.strokes[c];
  if (!st || !p[2]) return "";
  return '<svg viewBox="' + [p[2][0], p[2][1], p[2][2], p[2][2]].join(" ") + '" style="width:26px;height:26px;vertical-align:-8px;color:var(--ink)" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="' + (p[2][2] * 0.055).toFixed(1) +
    '" stroke-linecap="round" stroke-linejoin="round">' + p[1].map(i => st[i] ? '<path d="' + st[i] + '"/>' : "").join("") + "</g></svg>";
}
function kzParts(c, k) {
  if (!k[4] || !k[4].length) return esc(k[3] || "");
  return k[4].map(p => kzg(c, p) + " " + esc(p[0]) + (p[3] ? " (" + p[3].map(q => kzg(c, q) + " " + esc(q[0])).join(" + ") + ")" : "")).join(" + ");
}
function kzHtml(w, full) {
  const ks = w.chars.filter(c => D.kz && D.kz[c]);
  if (!ks.length) return "";
  return '<div class="kzbox" style="margin-top:12px">' + ks.map(c => { const k = D.kz[c];
    return '<p class="small" style="margin:4px 0"><span class="ja" style="font-size:22px;color:var(--ink)">' + c + "</span> <b>" + esc(k[0]) + "</b>" +
      (full && k[1].length ? " · 음 <span class=\"ja\">" + esc(k[1].join("、")) + "</span>" : "") + (full && k[2].length ? " · 훈 <span class=\"ja\">" + esc(k[2].join("、")) + "</span>" : "") + "</p>" +
      (full && k.length > 3 ? '<p class="small kzp" style="margin:0 0 10px 30px">' + (k[3] || (k[4] && k[4].length) ? "부품: " + kzParts(c, k) : "기본 글자 · 더 안 쪼개져요") + "</p>" : ""); }).join("") + "</div>";   // 21판: 부품(단어장 한자카드 그대로)
}
function wordModel(w) {
  return '<div class="glyph ja">' + esc(w.w) + '</div><p class="gread ja">' + esc(w.r) + '</p><p class="ko sub">' + esc(w.ko) + "</p>" +
    '<div class="kvg">' + w.chars.map(strokeFig).join("") + "</div>" + kzHtml(w, 1) +
    (SE[w.ex] ? '<p class="hint">이 문장에 나와요</p><p class="jmid ja">' + SE[w.ex].html + "</p>" : w.exh ? '<p class="hint">이 문장에 나와요(갈래)</p><p class="jmid ja">' + w.exh + "</p>" : "");
}
let toastT = 0;
function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200);
}

/* ---------- 그리기: 홈 ---------- */
function meterHtml() {
  const c = k => { const a = COURSE.filter(u => u.kind === k); return a.filter(u => isDone(u.id)).length + " / " + a.length; };
  return '<div class="meter m5"><div><b>' + c("b") + "</b><span>블록</span></div><div><b>" + c("t") + "</b><span>작문 주제</span></div><div><b>" + c("i") +
    "</b><span>면접 답</span></div><div><b>" + S.log.essay.length + "편</b><span>통째 쓰기</span></div>" +
    (QM.length ? '<div><b>' + qTried() + " / " + QM.length + '</b><span><a href="#/q">예상 질문</a></span></div>' : "") + "</div>";
}
const factCount = () => factItems().length;
function factNote() {
  const n = factCount();
  return n ? '<p class="small" style="margin-top:14px">내 답을 일본어로 옮긴 문장이 ' + n + '개 있어요. <a href="#/fact">뜻이 내 말과 같은지 보기</a></p>' : "";
}
const kindCount = ids => { const c = {}; ids.forEach(id => { const k = U[id].kind; c[k] = (c[k] || 0) + 1; }); return c; };
function eNames(x) {   // 날짜표에서 그날 새로 하는 '인사' 단위의 이름(순서대로)
  const es = D.order.filter(id => U[id].kind === "e");
  let before = 0;
  Object.keys(D.days).sort().forEach(k => { if (k < x) before += D.days[k].e || 0; });
  return es.slice(before, before + ((D.days[x] || {}).e || 0)).map(id => U[id].ko).join(" · ") || "인사";
}
function rowText(row, x) {   // 날짜표 한 줄을 말로
  const p = [];
  if (row.b) p.push("새 블록 " + row.b);
  if (row.t) p.push("주제 " + row.t);
  if (row.i) p.push("면접 답 " + row.i);
  if (row.e) p.push(x ? eNames(x) : "인사");
  if (row.w) p.push("한자 낱말 " + row.w);
  if (row.q) p.push("예상 질문 " + row.q);
  if (row.qall) p.push("예상 질문 전부");
  if (row.essay) p.push("만능 작문 쓰기 " + row.essay + "편");
  if (row.un) p.push("주제별 첫 문장 쓰기 " + row.un);
  if (row.mock) p.push("면접 모의" + (row.mock > 1 ? " " + row.mock + "번" : ""));
  if (row.blocks) p.push("블록 전부 손으로");
  if (row.full) p.push(row.full >= 2 ? "전체 복습 두 번" : "전체 복습");
  if (!p.length || row.only === "rev" && !row.full) p.push("복습만");
  return p.join(" · ");
}
const minText = m => (m >= 60 ? Math.floor(m / 60) + "시간" + (m % 60 ? " " + (m % 60) + "분" : "") : m + "분");
function tableHtml(d) {
  let h = '<ol class="tasks dates" style="margin-top:24px">';
  for (let x = D.start; x < D.exam; x = addDays(x, 1)) {
    const row = D.days[x];
    h += '<li class="' + (x < d ? "done" : x === d ? "now" : "") + '"><span class="tn">' + (S.pin && roundNo(x) ? roundNo(x) + "회분" : md(x)) + '</span><span class="tt">' + esc(row ? rowText(row, x) : "없음" + (restName(x) ? "(" + restName(x) + ")" : "")) +
      '</span><span class="ts">' + (row ? minText(row.min) : "") + "</span></li>";
  }
  return h + '<li><span class="tn">' + md(D.exam) + '</span><span class="tt">시험</span><span class="ts"></span></li></ol>';
}
function tomorrowText(d) {
  const t = addDays(d, 1);
  if (t === D.exam) return "내일은 시험 날이에요.";
  if (t > D.exam) return "";
  if (!D.days[t]) return "내일은 할 것이 없어요" + (restName(t) ? "(" + restName(t) + ")" : "") + "." + (addDays(t, 1) === D.exam ? " 모레가 시험 날이에요." : "");
  const c = kindCount(newUnitsFor(t)), row = dayRow(t), p = [];
  if (c.b) p.push("새 블록 " + c.b + "개");
  if (c.t) p.push("주제 " + c.t + "개");
  if (c.i) p.push("면접 답 " + c.i + "개");
  if (c.e) p.push(newUnitsFor(t).filter(id => U[id].kind === "e").map(id => U[id].ko).join(" · "));
  const nw = newWordsFor(t).length;
  if (nw) p.push("새 한자 낱말 " + nw + "개");
  if (row.q) p.push("예상 질문 " + row.q + "개");
  if (row.qall) p.push("예상 질문 전부");
  if (row.essay) p.push("만능 작문 쓰기 " + row.essay + "편");
  if (row.un) p.push("주제별 첫 문장 쓰기 " + row.un + "개");
  if (row.mock) p.push("면접 모의 " + row.mock + "번");
  p.push(row.full >= 2 ? "전체 복습 두 번" : row.full ? "전체 복습" : "복습");
  return "내일: " + p.join(" · ");
}
const NAV = '<nav class="links"><a class="btn ghost" href="#/cards">면접 카드</a><a class="btn ghost" href="#/ko">한국어 작문</a><a class="btn ghost" href="#/var">작문 변형</a><a class="btn ghost" href="#/q">예상 질문 전체</a><a class="btn ghost" href="#/list">전체 목록</a><a class="btn ghost" href="#/words">낱말 목록</a><a class="btn ghost" href="#/plan">날짜별 분량</a><a class="btn ghost" href="#/free">자유 연습</a>' +
  '<a class="btn ghost" href="#/log">기록</a><a class="btn ghost" href="#/exam">시험 날 볼 것</a><a class="btn ghost" href="#/set">설정</a></nav>';
// 미리 보기 판(D.notes.preview)에서만: 시작 전에도 날짜를 바꿔 가며 화면을 볼 수 있게. 실제 판에는 안 나옴.
const PV = !!(D.notes && D.notes.preview);
function fakeNow() { try { return localStorage.getItem("sakubun-now"); } catch (e) { return null; } }
function bannerHtml() {
  if (!D.notes || !D.notes.banner) return "";
  let h = '<div class="small" style="margin:-12px 0 22px;padding:10px 12px;background:var(--soft)">' + esc(D.notes.banner);
  if (PV) h += '<div style="margin-top:8px">' + (fakeNow() ? "지금 <b>" + md(today()) + "</b>로 보는 중 · " + '<button class="btn ghost" data-act="pv-day">다음 날로</button> <button class="btn ghost" data-act="pv-end">미리 보기 끝내기(기록 지움)</button>' :
    '<button class="btn ghost" data-act="pv-go">첫날(' + md(D.start) + ') 화면 미리 해 보기</button>') + "</div>";
  return h + "</div>";
}
function roundsHtml(d) {
  if (!roundNo(d)) return "";
  return '<div class="rounds" role="group" aria-label="회분 고르기">' + DAYS.map((x, i) => '<button class="btn ' + (x === d ? "primary" : "ghost") + '" data-act="round" data-d="' + x + '" aria-pressed="' + (x === d) + '">' + (i + 1) + "회분</button>").join("") + "</div>" +
    '<p class="small" style="margin-top:8px">날짜가 바뀌어도 저절로 넘어가지 않아요. 다음 회분은 하고 싶을 때 눌러요. 못 끝낸 새 단원은 다음 회분에 따라와요.</p>';
}
const ESEC = "작문 · 만능 작문 외우기", CORE_END = D.order.indexOf("e2");   // 날짜표 순서에서 '시험 날에 쓰는 말'(e2) 앞까지가 꼭 나오는 질문의 답
const taskSec = t => t.t === "review" ? "복습" : t.t === "unit" ? (FRU && (t.id === FRU.id || FRU.blocks.indexOf(t.id) >= 0) ? ESEC : CORE_END < 0 ? "면접 · 답 외우기" : D.order.indexOf(t.id) <= CORE_END ? "면접 · 꼭 나오는 답" : "면접 · 그 밖의 답") :
  t.t === "words" || t.t === "wrev" ? "작문 · 한자" : t.t === "un" || t.t === "essay" || t.t === "cw" ? "작문 · 쓰기" : "면접 · 질문에 답하기";
function showHome() {
  autoPin();
  const d = today(), ph = phase(d), pin = !!S.pin, rn = roundNo(d), cd = clockDay();
  if (S.sess && S.sess.fin) { S.sess = null; save(); }
  let h = topHome(false) + '<main class="wrap">' + bannerHtml();
  const live = liveSess();
  if (ph === "before" && !live) {
    h += '<section class="today"><p class="eyebrow">' + dayLabel(d) + " · 시험까지 " + diffDays(d, D.exam) + "일</p>" +
      "<h1>" + dayLabel(D.start) + '에 시작해요</h1><p class="lede">그때까지는 할 것이 없어요. 시작하는 날 여기에 그날 할 것이 떠요.<br>' + planLine() + '</p><p class="small" style="margin-top:10px">진도는 이 브라우저에만 저장돼요. 과정 동안 같은 브라우저로 여세요(다른 브라우저로 옮길 때는 설정 → 진도 옮기기).</p></section>' +
      factNote() + '<h2 class="sec-h">날짜별 분량</h2>' + tableHtml(d).replace(' style="margin-top:24px"', "") + NAV + "</main>";
    app.innerHTML = h;
    checkVersion();
    return;
  }
  if (ph === "after" && !live) {
    h += '<section class="today"><p class="eyebrow">' + dayLabel(d) + '</p><h1>과정이 끝났어요</h1><p class="lede">문장은 전체 목록과 자유 연습에서 계속 볼 수 있어요.</p></section>' +
      '<h2 class="sec-h">진도 <span class="small">전체 ' + COURSE.filter(u => isDone(u.id)).length + " / " + COURSE.length + "</span></h2>" + meterHtml() + NAV + "</main>";
    app.innerHTML = h;
    return;
  }
  const T = tasks(d), nx = nextAfter(d, S.lastFrom);
  const left = T.filter(t => !t.done).reduce((a, t) => a + t.sec, 0);   // 7판: 아직 잠긴 것(작문 한 편 등)도 오늘 할 것이라 시간에 넣음
  const none = !D.units.some(u => isDone(u.id)) && !D.words.some(w => S.w[w.id]);
  if (pin && cd >= D.exam) h += '<a class="btn primary wide" href="#/exam" style="margin-bottom:22px">' + (cd === D.exam ? "오늘은 시험 날이에요 · " : "") + "시험 날 볼 것</a>";
  h += '<section class="today"><p class="eyebrow">' + (pin ? dayLabel(cd) + " · " + rn + "회분" + (cd < D.exam ? " · 시험까지 " + diffDays(cd, D.exam) + "일" : "") :
    dayLabel(d) + (ph === "on" ? (isRest(d) ? " · " + (restName(d) || "쉬는") + " 날" : " · " + (diffDays(D.start, d) + 1) + "일차") : "") + (ph === "exam" ? " · 시험 날" : ph === "on" ? " · 시험까지 " + diffDays(d, D.exam) + "일" : "")) + "</p>";
  if (live) {
    h += "<h1>" + esc(live.title) + '</h1><p class="t-sub">하던 것이 있어요 · ' + (live.pos + 1) + " / " + (live.steps.length - 1) + "</p>" +
      '<button class="btn primary wide" data-act="resume">이어서 하기</button>';
  } else if (nx) {
    h += "<h1>" + esc(nx.title) + '</h1><p class="t-sub">' + esc(nx.sub ? nx.sub + " · " : "") + durText(nx.sec) + "</p>" +
      (none ? '<p class="lede tip">소리 내어 말하면서 외워요. 종이와 펜은 작문 한 편 쓸 때만 있으면 돼요.<br><span class="small">진도는 이 브라우저에만 저장돼요. 과정 동안 같은 브라우저로 여세요.</span></p>' : "") +
      '<button class="btn primary wide" data-act="next">시작</button>';
  } else {
    const rest = isRest(d), more = ph === "on" && !rest && remainingUnits().length && dayRow(d).only !== "rev";
    const dl = ph === "on" && (rest || isRest(addDays(d, 1)) || diffDays(d, D.exam) <= 2) ? '<p class="lede tip" style="margin-top:14px">' + "일본에 가기 전에" +
      ' <a href="#/set">설정</a> → \'음성 전부 받아 두기\'를 눌러 두세요. 비행기나 일본에서 인터넷이 안 돼도 소리가 나요.</p>' : "";
    const warm = (ph === "exam" || rest) && buildReview(d).steps.length ? '<button class="btn wide" data-act="warm" style="margin-top:10px">말로 한 번 훑어보기 · ' + durText(sumSec(buildReview(d).steps)) + "</button>" : "";
    h += "<h1>" + (ph === "exam" ? "오늘은 시험 날이에요" : rest ? "오늘은 할 것이 없어요" : pin ? rn + "회분을 다 했어요" : "오늘 할 것을 다 했어요") + '</h1><p class="t-sub">' +
      (ph === "exam" ? "한자가 안 떠오르면 히라가나로 쓰고 멈추지 마세요." : rest ? (restName(d) ? restName(d) + " 날이라 비워 뒀어요. " : "") + (addDays(d, 1) === D.exam ? "내일은 시험 날이에요." : "") :
        pin ? (rn < DAYS.length ? "아래에서 " + (rn + 1) + "회분을 누르면 이어서 할 수 있어요." : ["", "한", "두", "세"][DAYS.length] + " 회분을 다 했어요. 자유 연습과 '시험 날 볼 것'으로 계속 볼 수 있어요.") : tomorrowText(d)) + "</p>" +
      (ph === "exam" ? '<a class="btn primary wide" href="#/exam">시험 가는 길에 볼 것</a>' + warm : rest ? warm :
        more && !pin ? '<button class="btn wide" data-act="more">내일 것 미리 하기</button>' : "") + dl;
  }
  h += '<a class="btn wide" href="#/cards" style="margin-top:10px">면접 카드 · 질문 보고 답 떠올리기</a>' +
    '<a class="btn wide" href="#/ko" style="margin-top:10px">작문 · 한국어로 먼저 외우기 (만능 작문 + 갈래 5)</a>' +
    '<p class="small" style="margin:14px 0 4px">작문 집중 연습 (문장 + 한자) · 차례대로</p><div style="display:flex;gap:6px;flex-wrap:wrap">' +
    [["b2", "블록 ② 경험"], ["b1", "블록 ① 배운 것"], ["b9", "블록 ⑨ 어디서든"], ["t16", "만능 작문 전체"]].map(x => '<a class="btn ghost" href="#/u/' + x[0] + '">' + x[1] + "</a>").join("") + "</div>" +
    '<a class="btn wide" href="#/var" style="margin-top:10px">작문 변형 · 주제별로 만능 작문 바꾸는 법</a>';
  h += roundsHtml(d) + "</section>";
  if (T.length) {
    h += '<h2 class="sec-h">' + (pin ? rn + "회분에 할 것" : "오늘 할 것") + ' <span class="small">' + (left ? "남은 것 " + durText(left) : "끝") + "</span></h2><ol class=\"tasks\">";
    // 13판(12/9 22:57 본인 말: "작문 자체를 일단 외우는 것 · 면접 암기하는 것처럼"): 만능 작문 11문장을 글의 순서대로 말해 보는 줄(기록 없이 몇 번이든)
    const coreRow = FRU && isDone(FRU.id) ? '<li class="re" data-act="fr" data-k="coreall" role="button" tabindex="0"><span class="tn">＋</span><span class="tt">만능 작문 10문장 이어서 말하기</span><span class="ts">몇 번이든</span></li>' : "";
    const h0 = h; h = "";
    let seenNow = false, sec = "", put = false;
    T.forEach((t, i) => {
      const isNow = !t.done && !t.off && !seenNow; if (isNow) seenNow = true;
      const can = !t.done && !t.off;   // 7판: 눌러서 바로 시작(순서대로 안 해도 됨)
      const sn = taskSec(t);
      if (sn !== sec) { if (sec === ESEC && coreRow) { h += coreRow; put = true; } sec = sn; h += '<li class="sep">' + sn + "</li>"; }   // 13판: 묶음 이름(작문 · 면접) — 어디를 할지 바로 고르게
      const re = t.done && t.t === "unit";   // 13판: 끝낸 단원도 눌러서 다시 볼 수 있음(단원 화면 → 다시 연습하기)
      h += '<li class="' + (t.done ? "done" : isNow ? "now" : "") + (can ? " go" : "") + (re ? " re" : "") + '"' + (can ? ' data-act="task" data-i="' + i + '" role="button" tabindex="0"' : re ? ' data-act="unit-open" data-u="' + t.id + '" role="button" tabindex="0"' : "") + '><span class="tn">' + (i + 1) + '</span><span class="tt">' + esc(t.title) +
        '</span><span class="ts">' + (t.done ? (re ? "✓ 다시 보기" : "✓") : t.off ? "아직 잠김" : esc(t.sub || "")) + "</span></li>";
    });
    if (sec === ESEC && coreRow && !put) { h += coreRow; put = true; }
    h = h0 + (coreRow && !put ? '<li class="sep">' + ESEC + "</li>" + coreRow : "") + h + "</ol>";
  }
  h += '<h2 class="sec-h">진도 <span class="small">전체 ' + COURSE.filter(u => isDone(u.id)).length + " / " + COURSE.length + "</span></h2>" + meterHtml() + factNote() + NAV + "</main>";
  app.innerHTML = h;
  checkVersion();
}

/* ---------- 그리기: 연습 화면 ---------- */
let tick = 0;
function stageBar(sess, idx) {
  const names = [];
  sess.steps.forEach(s => { if (s.st && names.indexOf(s.st) < 0) names.push(s.st); });
  if (names.length < 2) return "";
  const cur = sess.steps[idx == null ? sess.pos : idx].st, ci = names.indexOf(cur);
  return '<div class="stages">' + names.map((n, i) => '<span class="' + (i === ci ? "on" : i < ci || ci < 0 ? "past" : "") + '">' + esc(n) + "</span>").join("") + "</div>";
}
const bar = inner => '<footer class="bar"><div class="bar-in">' + inner + "</div></footer>";
const B = (act, label, cls, attrs) => '<button class="btn ' + (cls || "") + '" data-act="' + act + '"' + (attrs || "") + ">" + label + "</button>";

const V = {};
V.view = function (st) {
  const u = U[st.u];
  let h = "";
  if (u.fr) {
    h += '<p class="eyebrow">작문은 이 글 하나로</p><h2>' + esc(u.ko) + '</h2><ul class="plan3"><li>작문은 이 글 하나만 외워요: ' + esc(comboText(u)) + " (" + u.n + "자). 어떤 주제가 나와도 이 글을 조금 바꿔서 써요.</li>" + VAR_RULES +
      "</ul><p class=\"inst\" style=\"margin-top:18px\">여기서는 만능 작문의 첫 문장과 끝 문장(" + u.s.length + "개)을 외워요. 가운데 " + u.blocks.reduce((n, b) => n + U[b].s.length, 0) + "문장은 블록 ② · ①이에요.</p>";
  } else if (u.kind === "t") {
    h += '<p class="eyebrow">작문 주제</p><h2 class="ja">' + u.ja + '</h2><p class="ko sub">' + esc(u.ko) + "</p>" +
      '<ul class="plan3"><li>' + esc(comboText(u)) + "</li><li>조립하면 " + u.n + "자 · 원고지 " + u.rows + "줄</li></ul><p class=\"inst\" style=\"margin-top:18px\">이 주제의 첫 문장과 끝 문장" + (u.s.length > 2 ? ", 전용 문장" : "") + "을 외워요.</p>";
  } else if (u.q) {
    h += '<div class="qbox"><p class="eyebrow">면접에서는 이렇게 물어요</p><div class="sent" style="border:0;padding:0"><div class="row"><p class="jmid ja">' + u.q.html + "</p>" + playBtn([qau(u.q)]) +
      '</div><p class="kr">' + esc(u.q.ko) + "</p></div>" + qwHtml(u.q) + "</div>";
  } else {
    h += '<p class="inst">짧은 말이에요. 상황과 같이 외워요.</p>';
  }
  h += u.s.map(s => sentRow(s, false, true)).join("");
  if (u.kind === "t" && u.body.length) h += '<details style="margin-top:18px"><summary class="small">' + (u.fr ? "만능 작문 전체 글 보기" : "조립한 전체 글 보기") + "</summary>" + essayHtml(u) + "</details>";
  preload(u.s.map(s => SE[s].au));
  return {body: h, bar: playBtn(u.s.map(s => SE[s].au), "전체 듣기").replace('class="play txt"', 'class="btn narrow"') + B("pass", "다음", "primary")};
};
V.hw = function (st) {
  const w = W[st.w];
  if (st.ph === 0) return {body: '<p class="inst">종이에 3번 따라 쓰세요. 네모를 누르면 획순이 보여요.</p>' + wordModel(w), bar: B("hw-next", "이미 쓸 수 있어요", "narrow") + B("hw-next", "3번 썼어요", "primary")};
  if (st.ph === 1) return {
    body: '<p class="inst">안 보고 종이에 쓰세요.</p><p class="gread ja" style="font-size:32px;color:var(--ink)">' + esc(w.r) + '</p><p class="ko sub">' + esc(w.ko) + "</p>" + (D.kz ? '<p class="small" style="margin-top:6px">' + w.chars.filter(c => D.kz[c]).map(c => esc(D.kz[c][0])).join(" · ") + "</p>" : "") + '<div class="cover" data-act="hw-next" role="button" style="margin-top:22px;cursor:pointer">다 쓰면 여기를 누르세요 · 정답 보기</div>',
    bar: B("hw-next", "정답 보기", "primary")};
  return {body: '<p class="inst">쓴 것과 비교하세요.</p>' + wordModel(w), bar: B("ng", "틀림", "ng") + B("ok", "맞음", "primary")};
};
V.cloze = function (st) {
  const s = SE[st.s], c = s.cloze[st.c], picked = st.pick != null;
  let h = '<p class="inst">빈칸에 들어갈 말을 고르세요.</p><p class="jbig ja">' + c.pre + '<span class="blank' + (picked ? " fill" : "") + '">' + (picked ? c.opts[0] : "　") + "</span>" + c.post +
    '</p><p class="ko sub">' + esc(s.ko) + '</p><div class="opts">' +
    st.o.map(i => '<button class="opt ja' + (picked ? (i === 0 ? " ok" : i === st.pick ? " bad" : " dim") : "") + '" data-act="opt" data-i="' + i + '"' + (picked ? " disabled" : "") + ">" + c.opts[i] + "</button>").join("") + "</div>";
  if (picked) h += '<div class="fb"><span class="mark' + (st.pick === 0 ? "" : " bad") + '">' + (st.pick === 0 ? "○ 정답" : "✕ 오답") + "</span>" + playBtn([s.au], "문장 듣기") +
    (st.pick === 0 ? "" : czLine(st.s, st.c)) + glossHtml(st.s, false) + "</div>";
  return {body: h, bar: picked ? B("next", "다음", "primary") : ""};
};
V.order = function (st) {
  const s = SE[st.s], ch = s.chunks;
  const chip = (i, act) => '<button class="chip ja" data-act="' + act + '" data-i="' + i + '"' + (st.chk ? " disabled" : "") + ">" + ch[i].h + "</button>";
  let h = '<p class="inst">조각을 순서대로 눌러 문장을 만드세요.</p><p class="ko">' + esc(s.ko) + '</p><div class="built">' + st.built.map(i => chip(i, "chip-del")).join("") +
    '</div><div class="pool">' + st.perm.filter(i => st.built.indexOf(i) < 0).map(i => chip(i, "chip-add")).join("") + "</div>";
  if (st.chk) {
    h += '<div class="fb"><span class="mark' + (st.res ? "" : " bad") + '">' + (st.res ? "○ 정답" : "✕ 오답") + "</span>" + playBtn([s.au], "문장 듣기") + '<p class="jmid ja" style="margin-top:10px">' + s.html + "</p>" + glossHtml(st.s, !st.res) + "</div>";
    return {body: h, bar: B("next", "다음", "primary")};
  }
  return {body: h, bar: B("o-clear", "다시", "narrow") + B("o-check", "확인", "primary", st.built.length === ch.length ? "" : " disabled")};
};
V.recall = function (st) {
  const s = SE[st.s], wr = st.mode === "write";
  let h = '<p class="inst">' + (wr ? "한국어 뜻을 보고 종이에 일본어로 쓰세요." : "한국어 뜻을 보고 소리 내어 일본어로 말하세요.") + "</p>" +
    (s.when ? '<p class="eyebrow">' + esc(s.when) + "</p>" : "") + '<p class="ko">' + esc(s.ko) + "</p>";
  if (st.hint && !st.shown) h += '<p class="hint">첫머리</p><p class="jmid ja">' + (s.chunks.length ? s.chunks[0].h : esc(s.kana.slice(0, 4))) + "…</p>";
  if (!st.shown) return {body: h, bar: (st.hint ? "" : B("r-hint", "힌트", "narrow")) + B("r-show", "정답 보기", "primary")};
  h += '<div class="reveal"><p class="jbig ja">' + s.html + "</p>" + (wr ? '<p class="small" style="margin-top:10px">한자까지 모범 글대로 썼으면 맞음. 한자를 틀렸거나 빠졌으면 틀림 — 뒤에서 한 번 더 나와요.</p>' : "") + glossHtml(st.s, false) + "</div>";
  return {body: h, bar: playBtn([s.au]).replace('class="play"', 'class="btn narrow"') + B("ng", "틀림", "ng") + B("ok", "맞음", "primary")};
};
V.copy = function (st) {   // 19판: 보면서 종이에 그대로 쓰기
  const s = SE[st.s];
  return {body: '<p class="inst">보면서 종이에 그대로 쓰세요. 한자도 그대로 써요.</p><p class="jbig ja">' + s.html + '</p><p class="ko sub">' + esc(s.ko) + "</p>",
    bar: playBtn([s.au]).replace('class="play"', 'class="btn narrow"') + B("pass", "다 썼어요", "primary")};
};
V.para = function (st) {   // 19판: 단원 통째로 안 보고 쓰기
  const u = U[st.u];
  let h = '<p class="inst">한국어를 보고, 안 보고 종이에 이어서 쓰세요.</p>' + u.s.map((s, i) => '<p class="ko">' + (i + 1) + ". " + esc(SE[s].ko) + "</p>").join("");
  if (!st.shown) return {body: h, bar: B("p-show", "정답 보기", "primary")};
  h += '<div class="reveal">' + u.s.map(s => '<p class="jmid ja" style="margin-top:8px">' + SE[s].html + "</p>").join("") + '<p class="small" style="margin-top:10px">한 문장이라도 틀리거나 빠졌으면 틀림 — 뒤에서 한 번 더 나와요.</p></div>';
  return {body: h, bar: B("ng", "틀림", "ng") + B("ok", "맞음", "primary")};
};
V.speak = function (st) {
  const u = U[st.u];
  let h = '<p class="inst">질문을 듣고 소리 내어 답하세요.</p><div class="qbox">' + playBtn([qau(u.q)], "질문 듣기") +
    (st.qshow || st.shown ? '<p class="jmid ja" style="margin-top:8px">' + u.q.html + '</p><p class="kr small">' + esc(u.q.ko) + "</p>" + qwHtml(u.q) : ' <button class="btn ghost" data-act="q-show">질문 글자 보기</button>') + "</div>";
  if (!st.shown) return {body: h, bar: B("s-show", "정답 보기", "primary"), enter: [qau(u.q)]};
  h += '<p class="eyebrow">이렇게 답해요</p>' + u.say.map(s => sentRow(s, true)).join("");
  return {body: h, bar: playBtn(u.say.map(s => SE[s].au)).replace('class="play"', 'class="btn narrow"') + B("ng", "틀림", "ng") + B("ok", "맞음", "primary")};
};
V.pick = function (st) {
  const u = U[st.u], need = u.blocks.length;
  let h = '<p class="inst">이 주제에 쓸 블록 ' + need + '개를 고르세요.</p><h2 class="ja">' + u.ja + '</h2><p class="ko sub">' + esc(u.ko) + '</p><div class="pick">' +
    BLOCKS.map(b => '<button class="pk' + (st.chk && u.blocks.indexOf(b.id) >= 0 ? " must" : "") + (st.chk && st.sel.indexOf(b.id) >= 0 && u.blocks.indexOf(b.id) < 0 ? " wrong" : "") + '" data-act="pk" data-b="' + b.id + '" aria-pressed="' + (st.sel.indexOf(b.id) >= 0) + '"' + (st.chk ? " disabled" : "") + ">" + CIRC[b.no - 1] + " " + esc(b.ko) + "</button>").join("") + "</div>";
  if (st.chk) {
    h += '<div class="fb"><span class="mark' + (st.res ? "" : " bad") + '">' + (st.res ? "○ 정답" : "✕ 오답") + '</span><p style="margin-top:8px">맞는 블록: ' + u.blocks.map(b => CIRC[U[b].no - 1]).join(" · ") + " — " + esc(comboText(u)) + "</p></div>";
    return {body: h, bar: B("next", "다음", "primary")};
  }
  return {body: h, bar: B("p-check", "확인", "primary", st.sel.length === need ? "" : " disabled")};
};
/* 10판(12/9 21:05 본인 말: "히라가나로 쓸 순 없으며 한자 잘 섞어서 제대로 된 일본어 문장으로" · 한자 쓰기는 거의 모름) → 처음 한두 번은 모범 글을 보고 베껴 쓰면서 한자를 익힘 */
const KANJI_NOTE = '<li>한자는 모범 글에 나온 대로 써요. 처음 한두 번은 <b>글을 보면서 베껴 쓰고</b>, 그다음부터는 안 보고 써요.</li>';
const copyBox = html => '<details class="vitem" style="margin-top:16px"><summary><span class="vt">글 보면서 쓰기</span><span class="vs">처음 한두 번은 보고 베껴 써요</span></summary>' + html + "</details>";
function essayElapsed(st) { return (st.el || 0) + (st.run ? Date.now() - st.t0 : 0); }
function clock(ms) { const neg = ms < 0; ms = Math.abs(ms); const s = Math.floor(ms / 1000); return (neg ? "+" : "") + pad(Math.floor(s / 60)) + ":" + pad(s % 60); }
V.essay = function (st) {
  const u = U[st.u], ut = u.fr && st.un ? UNI[st.un] : null;   // 만능 작문: 첫 편은 그대로, 다음 편부터는 주제 하나를 내놓고 바꿔 쓰게 함
  let h = '<p class="eyebrow">' + (u.fr ? "만능 작문 · " : "") + (st.timed ? "통째 쓰기 · 30분 · 종이에 400자" : "통째 쓰기 · 시간은 재지 않아요") + (ut ? vtag(ut) : "") + '</p><h2 class="ja">' + (ut ? ut.ja : u.ja) + '</h2><p class="ko sub">' +
    esc(ut ? ut.ko + " — 이 주제가 나왔다고 생각하고, 만능 작문을 바꿔서 써요" : u.fr ? "만능 작문을 그대로 써요" : u.ko) + "</p>";
  if (!st.shown) {
    if (st.timed) h += '<p class="timer num" id="clock" style="margin-top:22px">' + clock(ESSAY_MS - essayElapsed(st)) + "</p>";
    h += '<ul class="plan3" style="margin-top:18px">' + (ut ? VAR_RULES : (u.fr ? "<li>1. 첫 문장(「このテーマ」)을 쓰고 줄을 바꿔요.</li><li>2. 블록 ② → ① → ⑤를 이어서 써요.</li><li>3. 줄을 바꾸고 끝 문장.</li>" :
      "<li>1. 첫 문장: 주제에 바로 답하고 줄을 바꿔요.</li><li>2. 블록을 이어서 써요.</li><li>3. 줄을 바꾸고 끝 문장.</li>") + "<li>한자가 안 떠오르면 히라가나로 쓰고 멈추지 않아요.</li>") + (u.fr ? KANJI_NOTE : "") + "</ul>";
    if (u.fr) h += copyBox(ut ? unseenHtml(ut) : essayHtml(u));
    if (!st.timed) return {body: h, bar: B("e-done", "다 썼어요 · 모범 글 보기", "primary")};
    if (!st.run && !st.el) return {body: h, bar: B("e-start", "시작", "primary")};
    return {body: h, bar: B(st.run ? "e-pause" : "e-start", st.run ? "잠깐 멈춤" : "이어서", "narrow") + B("e-done", "다 썼어요", "primary"), clock: st.run};
  }
  h += (st.timed ? '<p class="small" style="margin-top:14px">걸린 시간 ' + clock(st.el || 0) + "</p>" : "") +
    (ut ? '<p class="eyebrow" style="margin-top:20px">이렇게 쓸 수 있어요 · ' + ut.n + '자</p><ul class="plan3">' + unseenPlan(ut) + (ut.tip ? "<li>" + esc(ut.tip) + "</li>" : "") + "</ul>" + unseenHtml(ut) +
        '<details style="margin-top:14px"><summary class="small">만능 작문 그대로 (못 바꾸겠을 때는 이대로 써요)</summary>' + essayHtml(u) + "</details>"
      : '<p class="eyebrow" style="margin-top:20px">모범 글 · ' + u.n + "자 · " + esc(comboText(u)) + "</p>" + essayHtml(u)) +
    '<ul class="checks"><li>끝 문장까지 썼나요?</li><li>글자 수가 360자쯤 되나요? (20자 × 18줄)</li><li>블록을 빠뜨리지 않았나요?</li></ul>';
  return {body: h, bar: B("ng", "막혔음", "ng") + B("ok", "끝까지 씀", "primary")};
};
V.mockq = function (st) {
  const q = QI[st.q];
  return {body: '<p class="eyebrow">면접 모의 · 질문 ' + st.k + " / " + st.n + '</p><p class="inst">질문을 듣고 소리 내어 답하세요. 한 번에 20초 안쪽으로. 답은 마지막에 한꺼번에 봐요.</p>' + playBtn([qau(q)], "질문 다시 듣기") +
      (st.qshow ? '<p class="jmid ja" style="margin-top:8px">' + q.html + "</p>" : ' <button class="btn ghost" data-act="q-show">질문 글자 보기</button>'),
    bar: B("pass", st.k === st.n ? "답했어요 · 돌아보기" : "답했어요 · 다음 질문", "primary"), enter: [qau(q)]};
};
V.mockend = function (st) {
  let h = '<p class="inst">막힌 질문에 표시하세요. 표시한 것은 내일 복습에 다시 나와요.</p>';
  st.qs.forEach(id => {
    const q = QI[id];
    h += '<div class="sent"><span class="role">' + esc(chLabel(q)) + qtags(q) + '</span><div class="row"><p class="jmid ja">' + q.html + "</p>" + playBtn([qau(q)]) + '</div><p class="kr">' + esc(q.ko) + "</p>" +
      q.a.map(a => (a.sa ? [a.sa.html] : a.s.map(s => SE[s].html)).map(x => '<p class="jmid ja" style="font-size:19px;margin-top:6px">' + x + "</p>").join("")).join("") +
      '<button class="btn ' + (st.flag[id] ? "ng" : "ghost") + '" data-act="m-flag" data-u="' + id + '" style="margin-top:8px">' + (st.flag[id] ? "✕ 막혔음" : "막혔으면 누르기") + "</button></div>";
  });
  return {body: h, bar: B("m-fin", "끝내기", "primary")};
};
V.qa = function (st) {
  const q = QI[st.q];
  let h = '<p class="eyebrow">' + (st.st === "막힌 질문" ? "막힌 질문 " : "예상 질문 ") + st.k + " / " + st.n + " · " + esc(chLabel(q)) + qtags(q) + '</p><p class="inst">' + qInst(q) + '</p><div class="qbox">' + playBtn([qau(q)], chOf(q).talk ? "말 듣기" : "질문 듣기") +
    (st.qshow || st.shown ? '<p class="jmid ja" style="margin-top:8px">' + q.html + '</p><p class="kr small">' + esc(q.ko) + "</p>" + qwHtml(q) : ' <button class="btn ghost" data-act="q-show">질문 글자 보기</button>') + "</div>";
  if (!st.shown) return {body: h + talkBox(q), bar: B("qa-show", "답 보기", "primary"), enter: [qau(q)]};
  h += '<p class="eyebrow">이렇게 답해요</p>' + ansHtml(q) + (q.note ? '<p class="hint">' + esc(q.note) + "</p>" : "");
  return {body: h, bar: playBtn(ansClips(q)).replace('class="play"', 'class="btn narrow"') + B("ng", "막혔음", "ng") + B("ok", "답했음", "primary")};
};
V.unseen = function (st) {   // 11판: 주제(한자 그대로)를 읽고 → 바뀌는 문장만 종이에 쓰고 → 답과 비교
  const t = UNI[st.n], key = KEYUN.indexOf(t) >= 0;
  const head = '<p class="eyebrow">' + (key ? "갈래 세 문장 쓰기" : "작문 변형 연습") + (st.m > 1 ? " " + st.k + " / " + st.m : "") + vtag(t) + "</p>";
  const sent = (role, html, ko) => '<div class="sent"><span class="role">' + role + '</span><div class="row"><p class="jmid ja">' + html + '</p></div>' + (ko ? '<p class="ko sub">' + esc(ko) + "</p>" : "") + "</div>";
  if (!st.shown) {
    const h = head + '<h2 class="ja">' + esc(t.jap) + '</h2><details style="margin-top:8px"><summary class="small">주제 읽기 · 뜻 보기</summary><p class="jmid ja" style="margin-top:8px">' + t.ja + '</p><p class="ko sub">' + esc(t.ko) + "</p></details>" +
      '<ul class="plan3" style="margin-top:18px"><li>시험지에는 주제가 이렇게 나와요. 먼저 무슨 주제인지 읽어 봐요.</li><li><b>' + (GAL(t) ? "갈래 세 문장만" : "첫 문장만") + ' 종이에</b> 써요: ' +
        (!t.same ? "주제에 답하는 첫 문장 · 이어지는 답 문장 · 끝 문장." : GAL(t) ? "이 갈래의 세 문장(주제에 답하는 부분)." : !t.cp ? "이 주제의 외운 첫 문장." : t.cp > 1 ? "주제를 그대로 베끼고 「" + ANS_TAIL[t.cp] + "」" : t.fh ? "주제를 그대로 베껴서 「(주제)について、私は自分の経験から考えたことをかきます。」" : "이 주제는 길어서 「このテーマについて、私は自分の経験から考えたことをかきます。」 그대로.") +
        "</li><li>그 뒤는 만능 작문 그대로라서 쓰지 않아요(블록 ② → ① → 끝 문장).</li></ul>" +
      '<details style="margin-top:14px"><summary class="small">바꾸는 법 다시 보기</summary><ul class="plan3">' + VAR_RULES + "</ul></details>";
    return {body: h, bar: B("un-show", "다 썼어요 · 답 보기", "primary")};
  }
  let rows = "";
  if (t.same) {
    rows += sent(t.cp > 1 ? "첫 문장 · 주제 + 「" + ANS_TAIL[t.cp] + "」" : t.cp ? (t.fh ? "첫 문장 · 주제를 베껴서" : "첫 문장 · 「このテーマ」 그대로") : "첫 문장 · 외운 문장", t.fh || SE[U[t.same].s[0]].html, t.fko || SE[U[t.same].s[0]].ko);
    if (t.sw) Object.keys(t.sw).forEach(sid => { rows += sent("본문에서 바꾸는 문장", t.sw[sid].h, t.sw[sid].ko); });
    if (t.lh) rows += sent("끝 문장", t.lh, t.lko || "");
  } else {
    rows += sent("첫 문장", t.fh || SE[t.f].html, t.fko || SE[t.f].ko);
    t.x.forEach((x, i) => { rows += sent("답 문장 " + (i + 2), x.html, x.ko); });
    rows += t.lh ? sent("끝 문장", t.lh, t.lko || "") : sent("끝 문장 (그대로)", SE[t.l].html, SE[t.l].ko);
  }
  const h = head + '<h2 class="ja">' + t.ja + '</h2><p class="ko sub">' + esc(t.ko) + '</p><p class="eyebrow" style="margin-top:20px">바뀌는 문장 · 쓴 것과 비교해요</p>' + rows +
    '<ul class="plan3" style="margin-top:14px"><li>순서: ' + (t.same ? (GAL(t) ? "갈래 세 문장" : "첫 문장만 바꾸고") + " → 만능 작문 그대로(블록 ② → ① → 끝 문장)" :
      "첫 문장 → " + (t.x.length ? "답 문장 " + t.x.length + "개 → " : "") + (t.brn ? "연결 문장 " + (t.brn === 2 ? "②" : "①") + " → " : "") + t.blocks.map(b => "블록 " + CIRC[U[b].no - 1]).join(" → ") + " → 끝 문장" + (t.lh ? "(주제로 돌아오게)" : "")) + "</li>" +
      (t.tip ? "<li>" + esc(t.tip) + "</li>" : "") + "</ul>" +
    '<details class="vitem" style="margin-top:14px"><summary><span class="vt">글 전체 보기</span><span class="vs">' + t.n + "자</span></summary>" + unseenHtml(t) + "</details>";
  return {body: h, bar: B("ng", "막혔음", "ng") + B("ok", "쓸 수 있었음", "primary")};
};
V.done = function (st, sess) {
  let h = '<p class="eyebrow">끝</p><h1>' + esc(sess.title) + "</h1>";
  if (sess.n1) h += '<p class="lede">' + (sess.kind === "mock" ? "막히지 않은 것" : "처음에 바로 맞은 것") + ' <b class="num">' + sess.ok1 + " / " + sess.n1 + "</b></p>";
  const ms = sess.missed.filter((x, i, a) => a.indexOf(x) === i && SE[x]);
  if (ms.length) h += '<h2 class="sec-h">틀렸던 문장 <span class="small">내일 복습에 다시 나와요</span></h2>' + ms.map(s => sentRow(s, true)).join("");
  if (sess.from && S.lastFrom !== sess.from) { S.lastFrom = sess.from; save(); }
  const nx = nextAfter(today(), sess.from || S.lastFrom);
  return {body: h, bar: B("home", "홈", "narrow") + (sess.orig ? B("redo", "다시 하기", "narrow") : "") + (nx ? B("next", "다음: " + esc(nx.title), "primary") : B("home", "오늘 할 것 끝", "primary"))};
};

/* 앞 문제 다시 보기: RVK = 지금 문제에서 몇 개 앞을 보고 있는지(0 = 지금 문제). 저장하지 않음(새로고침하면 지금 문제).
   다시 보는 화면에서는 보기·소리·획순만 되고, 답 고르기·채점·진도는 막음(RV_OK 말고는 누르기를 무시). */
let RVK = 0;
const RV_OK = {play: 1, furi: 1, strokes: 1, voc: 1, home: 1, "rv-back": 1, "rv-fwd": 1, "rv-now": 1};
function pauseEssay() { const st = S.sess && S.sess.steps[S.sess.pos]; if (st && st.t === "essay" && st.run) { st.el = essayElapsed(st); st.run = 0; save(); } }
function showRun() {
  const sess = S.sess;
  if (!sess) { RVK = 0; go("#/"); return; }
  clearInterval(tick);
  const cst = sess.steps[sess.pos];
  if (cst.t === "done" && !sess.fin) { sess.fin = true; if (sess.kind === "review") { const P = planFor(today()); P.rev = 1; P.lt = 1; P.rb = (P.rb || 0) + 1; } save(); }
  if (!(RVK > 0)) RVK = 0;
  if (RVK > sess.pos) RVK = sess.pos;
  const rv = RVK > 0, idx = sess.pos - RVK, st = sess.steps[idx];
  const v = rv ? V[st.t](Object.assign({}, st, {qshow: 1}), sess) : V[st.t](st, sess);
  const total = sess.steps.length - 1;
  const left = idx > 0 ? '<button class="tbtn" data-act="rv-back">← 앞 문제</button><button class="tbtn" data-act="home">홈</button>' : '<button class="tbtn" data-act="home">← 홈</button>';
  app.innerHTML = '<header class="top">' + left + '<span class="rtitle">' + esc(sess.title) + '</span><span class="top-sp"></span>' +
    (st.t === "done" ? "" : '<span class="dchip">' + (idx + 1) + " / " + total + "</span>") + furiBtn() + "</header>" + stageBar(sess, idx) +
    '<main class="wrap run' + (rv ? " rv" : "") + '" data-step="' + st.t + '"' + (rv ? ' data-rv="' + RVK + '"' : "") + ">" +
    (rv ? '<p class="rvnote">앞에서 한 문제를 다시 보는 중이에요. 점수와 진도는 바뀌지 않아요.</p>' : "") + v.body + "</main>" +
    (rv ? bar((RVK > 1 ? B("rv-fwd", "다음 문제", "narrow") : "") + B("rv-now", "지금 문제로", "primary")) : v.bar ? bar(v.bar) : "");
  if (rv) {
    app.querySelectorAll("main [data-act]").forEach(el => { if (!RV_OK[el.dataset.act]) { el.setAttribute("aria-disabled", "true"); if (el.tagName === "BUTTON") el.disabled = true; } });
    return;
  }
  if (v.clock) tick = setInterval(() => { const el = document.getElementById("clock"); if (el) el.textContent = clock(ESSAY_MS - essayElapsed(st)); }, 500);
  if (v.enter && !st.entered) { st.entered = 1; save(); if (S.set.auto) play(v.enter); }
  const nx = sess.steps[sess.pos + 1];
  if (nx) preload(nx.s ? [SE[nx.s].au] : nx.q && QI[nx.q] ? [qau(QI[nx.q])] : nx.u && U[nx.u].q ? [qau(U[nx.u].q)] : []);
}

/* ---------- 채점·진행 ---------- */
const cur = () => S.sess.steps[S.sess.pos];
function resetStep(c) {
  delete c.res; delete c.pick; delete c.chk; delete c.shown; delete c.hint; delete c.qshow; delete c.entered;
  if (c.t === "order") { c.built = []; c.perm = scramble(SE[c.s].chunks.length); }
  if (c.t === "cloze") c.o = shuffle([0, 1, 2, 3]);
  if (c.t === "pick") c.sel = [];
  if (c.t === "hw") c.ph = c.isNew ? 0 : 1;
  if (c.t === "essay") { c.el = 0; c.run = 0; }
  return c;
}
function sidOf(st) { return st.s || null; }
function settle(ok) {
  const sess = S.sess, st = cur(), d = today();
  st.res = ok ? 1 : 0;
  const first = !st.retry;
  if (first && st.t !== "view" && st.t !== "mockq" && st.t !== "mockend") { sess.n1++; if (ok) sess.ok1++; }
  if (first && sess.kind === "review") { const P = planFor(d); P.rs = (P.rs || 0) + stepSec(st); }
  if (st.t === "qa" && first) { const r = S.q[st.q] || (S.q[st.q] = {n: 0, m: 0}); r.n++; r.ok = ok ? 1 : 0; r.d = d; if (!ok) r.m = (r.m || 0) + 1;
    if (d >= D.start && d <= D.exam) { const P = planFor(d); (P.qd = P.qd || {})[st.q] = 1; } }   // 11판: 오늘 한 질문
  if (!ok) {
    const sids = st.t === "speak" ? U[st.u].say : st.t === "qa" ? ansSids(QI[st.q]) : sidOf(st) ? [sidOf(st)] : [];
    sids.forEach(id => { const r = S.s[id] || (S.s[id] = {m: 0}); r.m++; if (st.t === "recall" || st.t === "speak" || st.t === "qa") { r.x = addDays(d, 1); sess.missed.push(id); } });
    if (st.t === "hw") { const r = S.w[st.w]; if (r) { r.m = (r.m || 0) + 1; r.f = d; } }
    const c = resetStep(JSON.parse(JSON.stringify(st)));
    c.retry = (st.retry || 0) + 1;
    let end = sess.pos + 1;
    while (end < sess.steps.length && sess.steps[end].st === st.st && sess.steps[end].t !== "done") end++;
    sess.steps.splice(Math.min(sess.pos + 4, end), 0, c);
  } else {
    if (st.t === "hw") {
      const r = S.w[st.w];
      if (!r) S.w[st.w] = {i: d, k: 0, due: addDays(d, 1), m: 0};
      else if (st.g && st.g.indexOf("w:") === 0) {
        if (r.f === d) { r.due = addDays(d, 1); delete r.f; }
        else { r.k = (r.k || 0) + 1; r.due = r.k < OFF.length ? (addDays(r.i, OFF[r.k]) > d ? addDays(r.i, OFF[r.k]) : addDays(d, 1)) : null; }
      }
    }
    if (st.g && st.g.indexOf("x:") === 0) { const r = S.s[st.g.slice(2)]; if (r && first) delete r.x; }
    if (st.g && sess.groups[st.g] != null) {
      sess.groups[st.g]--;
      if (sess.groups[st.g] === 0) groupDone(st.g, sess);
    }
  }
  sess.pos++;
  save();
  showRun();
  window.scrollTo(0, 0);
}
function groupDone(g, sess) {
  const d = today(), k = g.split(":")[0], id = g.slice(k.length + 1);
  if (k === "unit" || k === "free") {
    if (!isDone(id)) S.u[id] = {st: "done", done: d, k: 0, due: addDays(d, 1)};
  } else if (k === "rev") {
    const r = S.u[id];
    r.k = (r.k || 0) + 1;
    r.due = r.k < OFF.length ? (addDays(r.done, OFF[r.k]) > d ? addDays(r.done, OFF[r.k]) : addDays(d, 1)) : null;
    const P = planFor(d); P.rev = 1; (P.sw = P.sw || {})[id] = 1;
  } else if (k === "asm") { S.log.asm.push({d: d, t: id, ok: cur().bad ? 0 : 1}); }
  else if (k === "essay") { const st = cur(); S.log.essay.push({d: d, t: id, sec: Math.round((st.el || 0) / 1000), ok: st.bad ? 0 : 1}); }
  else if (k === "mock") { S.log.mock.push({d: d, n: sess.n1 || 0, ok: sess.ok1 || 0}); }
  else if (k === "un") { S.log.un.push({d: d, t: id, ok: cur().bad ? 0 : 1}); }
  if (k === "lt") { const P = planFor(d); (P.sw = P.sw || {})[id] = 1; }
  if (k === "ag") { const P = planFor(d); (P.ag = P.ag || {})[id] = 1; }
  if (k === "cw") { const P = planFor(d); P.cw = (P.cw || 0) + 1; }
  if (k === "w") { const P = planFor(d); (P.wd = P.wd || {})[id] = 1; }   // 11판: 오늘 복습한 낱말
  if (k === "lt" || k === "x" || k === "w") planFor(d).rev = 1;
}

/* ---------- 면접 카드: 질문을 보고 답을 떠올리기. 아이폰·아이패드에서 아무 데서나 빨리. 진도·기록에는 안 들어감 ---------- */
const CVK = "sakubun-cards";
let CV = {i: 0, f: "ab", o: "seq", seed: 1}, CVshow = 0;
try { CV = Object.assign(CV, JSON.parse(localStorage.getItem(CVK) || "{}")); } catch (e) {}
function cvSave() { try { localStorage.setItem(CVK, JSON.stringify(CV)); } catch (e) {} }
function cardDeck() {
  let a = QM.filter(q => CV.f === "all" || q.cat === "A" || q.cat === "B");
  if (CV.o === "mix") {
    let seed = CV.seed || 1;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  }
  return a;
}
function showCards() {
  const deck = cardDeck(), n = deck.length;
  if (!(CV.i >= 0 && CV.i < n)) CV.i = 0;
  const q = deck[CV.i];
  const seg = (act, v, on, label) => '<button class="cvb' + (on ? " on" : "") + '" data-act="' + act + '" data-v="' + v + '" aria-pressed="' + on + '">' + label + "</button>";
  let h = '<header class="top">' + backBtns("#/") + '<span class="rtitle">면접 카드</span><span class="top-sp"></span><span class="dchip">' + (CV.i + 1) + " / " + n + "</span>" + furiBtn() + "</header>" +
    '<main class="wrap run cards" data-step="card"><div class="cvopt">' + seg("cv-f", "ab", CV.f !== "all", "자주 나오는 것") + seg("cv-f", "all", CV.f === "all", "전체") +
    '<span class="cvsp"></span>' + seg("cv-o", "seq", CV.o !== "mix", "차례대로") + seg("cv-o", "mix", CV.o === "mix", "섞기") + "</div>";
  h += '<p class="eyebrow">' + esc(chLabel(q)) + qtags(q) + '</p><div class="qbox">' + playBtn([qau(q)], "질문 듣기") +
    '<p class="jbig ja" style="margin-top:10px">' + q.html + '</p><p class="kr">' + esc(q.ko) + "</p>" + qwHtml(q) + "</div>";
  if (!CVshow) h += '<div class="cover" data-act="cv-show" role="button" style="margin-top:18px;cursor:pointer">답을 소리 내어 말해 본 뒤 여기를 누르세요 · 답 보기</div>';
  else h += '<p class="eyebrow" style="margin-top:20px">이렇게 답해요</p>' + ansHtml(q) + (q.note ? '<p class="hint">' + esc(q.note) + "</p>" : "");
  // 아래 버튼: 답을 안 봤을 때도 '다음'으로 건너뛸 수 있음(아는 질문은 빨리 넘김)
  h += "</main>" + bar(B("cv-prev", "← 앞", "narrow") + (CVshow ? playBtn(ansClips(q), "답 듣기").replace('class="play txt"', 'class="btn narrow"') + B("cv-next", "다음 →", "primary") : B("cv-next", "다음", "narrow") + B("cv-show", "답 보기", "primary")));
  app.innerHTML = h;
}

/* ---------- 작문 변형 보기: 주제마다 만능 작문을 어떻게 바꾸는지(8판). 보기만 · 진도에는 안 들어감 ---------- */
// 27판(12/11 17:23 본인 말): 작문을 한국어로 먼저 외우고, 시험장에서 한 문장씩 일본어로 — 만능 작문 7 + 갈래 5×3
let KOM = 0, KOJ = false;   // KOM: 0 전체 · 1 첫 글자 · 2 가리기
const KO_FR = ["b2.1", "b2.2", "b2.3", "b1.1", "b1.2", "b1.3", "b9.1", "b9.2", "b9.3", "b9.4", "b9.5", "b9.6", "t16.l"];
const koCue = k => k.split(" ").map(w => w ? w[0] + (/[,.]$/.test(w) && w.length > 1 ? w.slice(-1) : "") : "").join(" ");
function showKo() {
  const sp = (x, re) => (x || "").match(re) || [];
  const sets = [{t: "그 밖의 주제일 때 첫 문장 (갈래 대신)", ko: [SE["t16.f"].ko], ja: [SE["t16.f"].plain]}, {t: "만능 작문 (틀) · 13문장 — 블록 ② → ① → ⑨ → 끝", ko: KO_FR.map(id => SE[id].ko), ja: KO_FR.map(id => SE[id].plain)}]
    .concat(byPri(UNS).filter(GAL).map(t => ({t: t.ko + " · 3문장 — 맨 앞에", ko: sp(t.fko, /[^.?!]+[.?!]?/g).map(x => x.trim()).filter(Boolean), ja: sp(t.fp, /[^。]+。?/g)})));
  let h = '<header class="top">' + backBtns("#/") + '<span class="rtitle">한국어로 먼저 외우기</span><span class="top-sp"></span></header><main class="wrap">' +
    '<p class="lede">글 = 갈래 3문장 → 만능 작문 13문장(약 400자). 한국어로 외우고, 시험장에서 한 문장씩 일본어로 써요. 갈래에 없는 주제면 가장 가까운 갈래에 주제의 말만 끼워 써요.</p>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">' + ["전체 보기", "첫 글자만", "가리기"].map((x, i) => '<button class="btn' + (KOM === i ? "" : " ghost") + '" data-kom="' + i + '">' + x + "</button>").join("") +
    '<button class="btn' + (KOJ ? "" : " ghost") + '" data-koj="1">일본어도 보기</button></div><p class="small">첫 글자만 · 가리기에서는 문장을 누르면 전체가 보여요.</p>';
  sets.forEach((st, si) => {
    h += '<h2 class="sec-h">' + esc(st.t) + "</h2>";
    st.ko.forEach((k, i) => {
      h += '<div class="kor" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="small">' + (i + 1) + ".</span> " +
        '<span class="kt">' + esc(KOM === 0 ? k : KOM === 1 ? koCue(k) : "(눌러서 보기)") + '</span><span class="kfull" style="display:none">' + esc(k) + "</span>" +
        (KOJ && st.ja[i] ? '<p class="ja" style="margin:4px 0 0">' + esc(st.ja[i]) + "</p>" : "") + "</div>";
    });
  });
  app.innerHTML = h + "</main>";
  app.querySelectorAll("[data-kom]").forEach(b => b.onclick = () => { KOM = +b.dataset.kom; showKo(); });
  app.querySelector("[data-koj]").onclick = () => { KOJ = !KOJ; showKo(); };
  app.querySelectorAll(".kor").forEach(r => r.onclick = () => { if (!KOM) return; const f = r.querySelector(".kfull"), t = r.querySelector(".kt"), on = f.style.display === "none"; f.style.display = on ? "" : "none"; t.style.display = on ? "none" : ""; });
}

function showVar(open) {
  const all = byPri(UNS), gal = all.filter(GAL), old = all.filter(t => !GAL(t));   // 20판: 갈래 다섯이 위 · 예전 주제 변형은 접어서 참고로
  const item = t => '<details class="vitem" id="v-' + t.id + '"' + (t.id === open ? " open" : "") + '><summary><span class="vt ja">' + t.ja + '</span><span class="vs">' + esc(t.ko) + vtag(t) + "</span></summary>" +
    '<ul class="plan3">' + unseenPlan(t) + (t.tip ? "<li>" + esc(t.tip) + "</li>" : "") + "</ul>" + unseenHtml(t) + "</details>";
  let h = '<header class="top">' + backBtns("#/") + '<span class="rtitle">작문 변형</span><span class="top-sp"></span>' + furiBtn() + '</header><main class="wrap">' +
    '<p class="eyebrow">작문은 만능 작문 하나로</p><h1>주제별로 바꾸는 법</h1><ul class="plan3" style="margin-top:14px">' + VAR_RULES + "</ul>" +
    (FRU ? '<details class="vitem"><summary><span class="vt">만능 작문 그대로</span><span class="vs">' + FRU.n + "자 · " + esc(comboText(FRU)) + "</span></summary>" + essayHtml(FRU) + "</details>" : "") +
    '<h2 class="sec-h">갈래 ' + gal.length + '개 <span class="small">외울 것 · 갈래마다 주제에 답하는 세 문장</span></h2>' + gal.map(item).join("") +
    '<h2 class="sec-h">예전 주제별 바꾸기 <span class="small">' + old.length + "개 · 참고 · 외우지 않아도 돼요</span></h2>" +
    '<details class="vitem"' + (old.some(t => t.id === open) ? " open" : "") + '><summary><span class="vt">펼쳐 보기</span><span class="vs">시험에서는 가장 가까운 갈래를 써요</span></summary>' + old.map(item).join("") + "</details>" +
    '<p class="small" style="margin-top:22px">밑줄이 주제에 답하는 문장이에요.</p></main>';
  app.innerHTML = h;
  if (open) { const el = document.getElementById("v-" + open); if (el) setTimeout(() => el.scrollIntoView({block: "start"}), 0); }
}

/* ---------- 그리기: 목록·낱말·설정 ---------- */
function unitStatus(u) {
  const r = urec(u.id);
  if (r.st !== "done") return "아직";
  return md(r.done) + " · 복습 " + Math.min(r.k || 0, 3) + "/3";
}
function showList() {
  let h = topHome(true) + '<main class="wrap"><h1>전체 목록</h1><p class="lede">누르면 문장을 볼 수 있어요.</p>';
  ["b", "t", "i", "e"].forEach(k => {
    const us = COURSE.filter(u => u.kind === k);
    if (!us.length) return;
    h += '<h2 class="sec-h">' + kindName[k] + ' <span class="small">' + us.filter(u => isDone(u.id)).length + " / " + us.length + '</span></h2><div class="list">' +
      us.map(u => '<a class="rowl" href="#/u/' + u.id + '"><span class="tt">' + esc(utitle(u)) + '</span><span class="ts">' + unitStatus(u) + "</span></a>").join("") + "</div>";
  });
  const skRow = u => '<a class="rowl" href="#/u/' + u.id + '"><span class="tt">' + esc(utitle(u)) + '</span><span class="ts">' + unitStatus(u) + "</span></a>";
  const skI = SKIP.filter(u => u.kind === "i"), skB = SKIP.filter(u => u.kind === "b"), skT = SKIP.filter(u => u.kind !== "i" && u.kind !== "b");
  // 9판: 꼭 나오는 질문(묶음 1~6) 밖의 면접 답은 외우지 않음 — 나오면 아는 문장으로 짧게
  if (skI.length) h += '<h2 class="sec-h">외우지 않는 면접 답 <span class="small">나오면 아는 문장으로 짧게 · 예상 질문·면접 모의·면접 카드에서 대처 연습</span></h2><div class="list">' + skI.map(skRow).join("") + "</div>";
  // 17판: 만능 작문(블록 ② ① ⑤)에 들어가지 않는 블록은 일정에서 뺌 — 보기만
  if (skB.length) h += '<h2 class="sec-h">일정에서 뺀 블록 <span class="small">만능 작문에 들어가지 않아요 · 외우지 않아도 돼요</span></h2><div class="list">' + skB.map(skRow).join("") + "</div>";
  if (skT.length) h += '<h2 class="sec-h">일정에서 뺀 작문 주제 <span class="small">외우지 않아요 · 나오면 만능 작문을 바꿔 써요</span></h2><p class="small"><a href="#/var">주제별로 바꾸는 법 보기 →</a></p><div class="list">' + skT.map(skRow).join("") + "</div>";
  app.innerHTML = h + "</main>";
}
function showUnit(id) {
  const u = U[id];
  if (!u) { go("#/list"); return; }
  let h = '<header class="top">' + backBtns("#/list") + '<span class="top-sp"></span>' + furiBtn() + '</header><main class="wrap"><p class="eyebrow">' + kindName[u.kind] + " · " + unitStatus(u) + "</p><h1>" + esc(utitle(u)) + "</h1>" +
    (SKIP.indexOf(u) >= 0 && u.kind === "i" ? '<p class="hint" style="margin-top:14px">이 답은 통째로 외우지 않아요. 이 질문이 나오면 아래 답의 첫 문장처럼 짧게 말하고, 막히면 비상 문장으로 넘겨요.</p>' +
      '<button class="btn wide" data-act="free" data-u="' + u.id + '" style="margin-top:10px">그래도 이 답을 연습하기</button>' :
    SKIP.indexOf(u) >= 0 && u.kind === "b" ? '<p class="hint" style="margin-top:14px">이 블록은 만능 작문에 들어가지 않아요. 외우지 않아도 돼요.</p>' +
      '<button class="btn wide" data-act="free" data-u="' + u.id + '" style="margin-top:10px">그래도 이 블록을 연습하기</button>' :
    SKIP.indexOf(u) >= 0 ? (() => { const vt = varOf(u.id); return '<p class="hint" style="margin-top:14px">이 글은 외우지 않아요. 이 주제가 나오면 만능 작문을 바꿔서 써요.</p>' +
      (vt ? '<a class="btn primary wide" href="#/var/' + vt.id + '" style="margin-top:10px">이 주제로 바꿔 쓴 글 보기</a>' : "") +
      '<button class="btn wide" data-act="free" data-u="' + u.id + '" style="margin-top:10px">그래도 이 글을 연습하기</button>'; })() :
    '<button class="btn primary wide" data-act="free" data-u="' + u.id + '" style="margin-top:14px">' + (isDone(u.id) ? "다시 연습하기" : "지금 연습하기") + "</button>");
  if (u.kind === "t" && !u.fr) h += '<p class="lede ja" style="font-size:20px">' + u.ja + '</p><ul class="plan3"><li>' + esc(comboText(u)) + "</li><li>조립하면 " + u.n + "자 · 원고지 " + u.rows + "줄</li></ul>";
  if (u.fr) h += '<p class="lede">작문은 이 글 하나만 외워요. 어떤 주제가 나와도 이 글을 조금 바꿔서 써요. 아무것도 안 떠오르면 이대로: ' + esc(comboText(u)) + " (" + u.n + "자 · 원고지 " + u.rows + '줄).</p><ul class="plan3">' + VAR_RULES + '</ul><a class="btn wide" href="#/var" style="margin-top:12px">주제별로 바꾸는 법 보기</a>';
  if (u.q) h += '<div class="qbox" style="margin-top:18px"><div class="sent" style="border:0;padding:0"><div class="row"><p class="jmid ja">' + u.q.html + "</p>" + playBtn([qau(u.q)]) + '</div><p class="kr">' + esc(u.q.ko) + "</p></div>" + qwHtml(u.q) + "</div>";
  h += '<div style="margin-top:18px">' + u.s.map(s => sentRow(s, false, true)).join("") + "</div>";
  if (u.kind === "t" && u.body.length) h += '<h2 class="sec-h">' + (u.fr ? "만능 작문 · 이대로 쓰면 되는 글" : "조립한 전체 글") + "</h2>" + essayHtml(u);
  const qs = QS.filter(q => !q.x && unitsOfQ(q).indexOf(u.id) >= 0);
  if (qs.length) h += '<h2 class="sec-h">이 문장으로 답하는 질문 <span class="small">' + qs.length + '개</span></h2><div class="list">' + qs.map(q => '<a class="rowl" href="#/q/' + q.id + '"><span class="tt">' + esc(q.ko) + '</span><span class="ts">' + qstat(q.id) + "</span></a>").join("") + "</div>";
  h += '<div style="margin-top:28px"><button class="btn wide" data-act="free" data-u="' + u.id + '">' + (isDone(u.id) ? "다시 연습하기" : "지금 연습하기") + "</button></div></main>";
  app.innerHTML = h;
}
function wordStatus(w) { const r = S.w[w.id]; return !r ? "아직" : r.due ? "복습 " + Math.min(r.k || 0, 3) + "/3" : "복습 끝"; }
function showWords() {
  let h = topHome(true) + '<main class="wrap"><h1>손으로 쓸 낱말</h1><p class="lede">작문에 나오는 한자·가타카나 낱말 ' + D.words.length + "개예요. 날짜표에는 없어요 — 작문 한 편을 쓰다가 막힌 한자만 찾아보세요. 안 떠오르면 히라가나로 써도 돼요.</p>" +
    '<div class="list" style="margin-top:24px">' + D.worder.map(id => W[id]).map(w => '<a class="rowl" href="#/w/' + w.id + '"><span class="wj ja">' + esc(w.w) + '</span><span class="tt"><span class="ja">' + esc(w.r) + "</span> · " + esc(w.ko) +
    '</span><span class="ts">' + wordStatus(w) + "</span></a>").join("") + "</div></main>";
  app.innerHTML = h;
}
function showWord(id) {
  const w = W[id];
  if (!w) { go("#/words"); return; }
  app.innerHTML = '<header class="top">' + backBtns("#/words") + '<span class="top-sp"></span>' + furiBtn() + '</header><main class="wrap">' + wordModel(w) + "</main>";
}
function showPlan() {
  app.innerHTML = topHome(true) + '<main class="wrap"><h1>날짜별 분량</h1><p class="lede">' + planLine() + ' 빠뜨린 날의 것은 남은 날에 나눠서 들어가요.</p>' + tableHtml(today()) + "</main>";
}
function showFree() {   // 11판(12/9 21:31 "자유 연습은 중요도순으로"): 날짜와 상관없이 전부 다시 — 중요한 것부터
  const ready = topicsReady().length, mp = mockPool().length, ivn = COURSE.filter(u => u.kind === "i" && isDone(u.id)).length, wl = WNEED.filter(id => S.w[id]).length;
  const qa = qDayPool(QGI.a).length, qt = qDayPool(QGI.t).length, qb = qDayPool(QGI.b).length, lock = "만능 작문(블록 ②①⑤ 포함)을 끝내면 열려요";
  const row = (k, on, tt, ts, off) => '<button class="rowl" data-act="fr" data-k="' + k + '"' + (on ? "" : " disabled") + '><span class="tt">' + tt + '</span><span class="ts">' + (on ? ts : off) + "</span></button>";
  let h = topHome(true) + '<main class="wrap"><h1>자유 연습</h1><p class="lede">날짜와 상관없이 더 하고 싶을 때 써요. 중요한 것부터 늘어놓았어요. 오늘 할 것에는 영향이 없어요.</p><div class="list" style="margin-top:24px">';
  h += row("ivall", ivn > 0, "1. 면접 답 한 바퀴", "질문 " + ivn + "개 · 듣고 한 문장으로", "면접 답을 외우면 열려요");
  h += row("qa", qa > 0, "2. 예상 질문 · 꼭", qa + "개 · 꼭 하는 말 · 꼬리 질문", "답을 외우면 열려요");
  h += row("qt", qt > 0, "3. 토크 대응", qt + "개 · 가벼운 말 · 막혔을 때", "인사·비상 문장을 외우면 열려요");
  h += row("essay", ready, "4. 만능 작문 쓰기 (30분)", S.log.essay.length + "편 씀", lock);
  h += row("key", unReady(), "5. 갈래 세 문장 쓰기", "갈래 " + KEYUN.length + "개", lock);
  h += row("coreall", !!FRU && isDone(FRU.id), "6. 만능 작문 문장 말하기", "틀 문장 + 블록 ② ① ⑤", lock);
  h += row("corewr", !!FRU && isDone(FRU.id), "6-1. 만능 작문 안 보고 쓰기", "한 문장씩 손으로 · 틀리면 다시", lock);
  h += row("wrev", wl > 0, "7. 한자 쓰기", "배운 낱말 " + wl + "개", "한자 낱말을 배우면 열려요");
  h += row("mock", mp >= 5, "8. 면접 모의 (질문 9개쯤)", S.log.mock.length + "번 함", "답을 외운 질문이 5개가 되면 열려요");
  h += row("qb", qb > 0, "9. 예상 질문 · 그 밖", qb + "개", "답을 외우면 열려요");
  h += row("un", unReady(), "10. 그 밖의 작문 주제", "덜 해 본 것부터 하나씩", lock);
  h += row("asm", ready, "11. 조립 드릴", "주제 " + ready + "개 가능 · " + S.log.asm.length + "번 함", lock);
  h += '<a class="rowl" href="#/cards"><span class="tt">면접 카드</span><span class="ts">질문 보고 답 떠올리기 · 기록 없음</span></a>';
  h += '<a class="rowl" href="#/var"><span class="tt">작문 변형 보기</span><span class="ts">주제 ' + UNS.length + "개</span></a>";
  h += '<a class="rowl" href="#/q"><span class="tt">예상 질문 전체</span><span class="ts">' + qTried() + " / " + QM.length + "</span></a></div></main>";
  app.innerHTML = h;
}
function showExam() {   // 11판: 시험장에서 기다리면서 볼 것 — 중요한 순서(규칙 → 만능 작문 → 핵심 주제의 바뀌는 문장 → 면접 한 문장 답 → 인사·비상)
  const em = D.units.filter(u => u.kind === "e"), ivs = COURSE.filter(u => u.kind === "i");
  const line = (role, html) => '<div class="sent"><span class="role">' + role + '</span><div class="row"><p class="jmid ja">' + html + "</p></div></div>";
  let h = topHome(true) + '<main class="wrap"><p class="eyebrow">시험 날 볼 것</p><h1>기다리면서 이것만</h1><ul class="checks">' +
    "<li>1. 작문: 주제에 가장 가까운 갈래의 세 문장 → 만능 작문 그대로(블록 ② → ① → 끝 문장). 합쳐서 255~280자.</li>" +
    "<li>2. 갈래: ① 내 나라·장소 ② 장래·꿈·유학 ③ 패션 ④ 일본 ⑤ 나(장점·노력). 주제의 말이 조금 다르면 갈래 안내대로 한 문장만 바꿔요. 어디에도 안 맞으면 가장 비슷한 갈래.</li>" +
    "<li>3. 주제의 한자는 시험지를 보고 베껴요. 한자가 안 떠오르면 히라가나로 쓰고 멈추지 않아요. 끝 문장은 꼭 써요.</li>" +
    "<li>4. 면접: 질문 하나에 한 문장. 질문이 아닌 말(칭찬 · 확인 · 충고 · 안내)에는 한마디만 — 아래 '어떤 말이 와도'.</li>" +
    "<li>5. 처음 듣는 질문은 가장 가까운 준비한 답 한 문장으로. 앞에서 한 말과 같으면 「先ほども言いましたが、」를 붙여요.</li></ul>";
  if (FRU) h += '<h2 class="sec-h">만능 작문</h2>' + essayHtml(FRU);
  const mem = byPri(UNS.filter(t => !t.cp && t.fh));   // 12판: 첫 문장을 외우는 주제(나올 만한 순서)
  const ansT = byPri(UNS.filter(t => t.cp > 1 && t.p));   // 15판: 답이 '가방'인 주제 가운데 나올 만한 것
  if (ansT.length) h += '<h2 class="sec-h">답이 \'가방\'인 주제 <span class="small">주제를 베끼고 「は、かばんを作ることです。」</span></h2>' + ansT.map(t => line(esc(t.ko), t.fh)).join("");
  if (mem.length) h += '<h2 class="sec-h">첫 문장을 외운 주제</h2>' + mem.map(t => line(esc(t.ko), t.fh)).join("") +
    (FRU ? line("그 밖의 주제 — 「このテーマ」 자리에 주제를 베껴 써요", SE[FRU.s[0]].html) : "");
  const tk = QCH.filter(c => c.talk)[0];
  h += '<h2 class="sec-h">면접 · 어떤 말이 와도 <span class="small">질문이 아닌 말에는 한마디만</span></h2><ul class="plan3">' + TALK_RULES + "</ul>" +
    (tk ? tk.q.map(q => line(esc(q.ko), q.a.map(a => a.sa ? a.sa.html : a.s.map(x => SE[x].html).join("")).join(" "))).join("") : "");
  h += '<h2 class="sec-h">면접 · 한 문장 답 <span class="small">나올 확률이 높은 순서</span></h2>' +
    ivs.map(u => '<div class="sent"><span class="role">' + esc(u.ko) + '</span>' + u.s.map(x => '<div class="row"><p class="jmid ja">' + SE[x].html + "</p>" + playBtn([SE[x].au]) + "</div>").join("") + "</div>").join("");
  em.forEach(u => { h += '<h2 class="sec-h">' + esc(u.ko) + "</h2>" + u.s.map(s => sentRow(s, false, false, true)).join(""); });
  app.innerHTML = h + "</main>";
}
function seg(act, cur, opts) { return '<span class="seg">' + opts.map(o => '<button data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + "</button>").join("") + "</span>"; }
function showSet() {
  let h = topHome(true) + '<main class="wrap"><h1>설정</h1><div class="set" style="margin-top:24px">' +
    '<div><span class="sl">후리가나<br><span class="small">숨김일 때 문장 속 한자를 누르면 읽기가 잠깐 보여요(버튼 안 글자는 빼고).</span></span>' + seg("set-furi", S.set.furi ? 1 : 0, [[1, "보임"], [0, "숨김"]]) + "</div>" +
    '<div><span class="sl">음성 속도</span>' + seg("set-rate", S.set.rate, [[0.85, "느리게"], [1, "보통"]]) + "</div>" +
    '<div><span class="sl">정답·질문을 열 때 자동으로 듣기</span>' + seg("set-auto", S.set.auto ? 1 : 0, [[1, "켬"], [0, "끔"]]) + "</div>" +
    '<div><span class="sl">면접관 질문 목소리<br><span class="small">답 문장은 언제나 나나미예요.</span></span>' + seg("set-qv", S.set.qv === "k" ? "k" : "n", [["n", "나나미"], ["k", "게이타"]]) + "</div>" +
    '<div><span class="sl">음성 전부 받아 두기<br><span class="small" id="dlmsg">인터넷이 없어도 소리가 나게 해요.</span></span><button class="btn" data-act="dl">받기</button></div>' +
    '<div><span class="sl">아이폰·아이패드 진도 주고받기<br><span class="small">보내는 기기에서 \'코드 만들기\'(복사됨) → 받는 기기에서 \'붙여 넣기\'에 넣고 한 번 더 누르기. 받는 기기에 진도가 있으면 둘이 합쳐져요. 기기를 바꿀 때마다 한 번씩. 인터넷 없어도 돼요(메모·에어드롭·카톡으로 옮기기).</span></span><button class="btn" data-act="exp">코드 만들기</button><button class="btn" data-act="imp">붙여 넣기</button><textarea id="code" hidden></textarea></div>' +
    '<div><span class="sl">처음부터 다시<br><span class="small">진도를 전부 지워요.</span></span><button class="btn ng" data-act="reset">초기화</button></div>' +
    '<div><span class="sl small">획순 자료: KanjiVG (© Ulrich Apel, CC BY-SA 3.0, kanjivg.tagaini.net)<br>음성: Microsoft Nanami · Keita · 단어장 낱말: 내 단어장(BJT 단어장)<br>판 ' + esc(D.stamp || "") + " · " + esc(D.ver || "") + "</span></div></div></main>";
  app.innerHTML = h;
}

/* ---------- 예상 질문 전체 ---------- */
function qcell(q) {   // 묶음 안에서: 큰 질문 = ●(거의 확실하면 ★), 이어지는 질문 = 1, 2, 3 …
  const r = qrec(q.id), k = chOf(q).q.indexOf(q);
  return '<a class="qc' + (r.n ? (r.ok ? " ok" : " ng") : "") + (q.par ? " sub" : " main") + (q.core ? " core" : "") + '" href="#/q/' + q.id + '" title="' + esc(q.ko) + '" aria-label="' + esc(q.ko) + " · " + qstat(q.id) + '">' + (k <= 0 ? (q.core ? "★" : "●") : k) + "</a>";
}
function chainBlock(c) {
  const done = c.q.filter(q => qrec(q.id).n).length;
  return '<section class="chain"><div class="chh"><b>' + c.no + ". " + esc(c.ko) + '</b><span class="small">' + done + " / " + c.q.length + '</span><button class="btn ghost chgo" data-act="ch-go" data-k="' + c.k + '">' + (done === c.q.length ? "다시 연습" : "이어서 연습") + "</button></div>" +
    '<p class="small">근거: ' + esc(c.ev) + "</p>" + (c.talk ? '<ul class="plan3">' + TALK_RULES + "</ul>" : "") + '<div class="qgrid">' + c.q.map(qcell).join("") + "</div>" +
    '<details class="qlist"><summary class="small">질문을 글로 보기</summary><div class="list">' + c.ids.map(id => QI[id]).map(q => '<a class="rowl' + (q.par ? " sub" : "") + '" href="#/q/' + q.id + '"><span class="tt">' + (q.rel === "fu" ? "↳ " : q.rel === "var" ? "≈ " : "") + esc(q.ko) +
    '</span><span class="ts">' + (q.rel === "var" ? "바꿔 묻는 말" : q.x ? "뺀 질문 · 읽기만" : qstat(q.id)) + "</span></a>").join("") + "</div></details></section>";
}
function showQ() {
  const tried = qTried(), ng = qStuck().length, ready = QM.filter(q => !qrec(q.id).n && qKnown(q)).length;
  let h = topHome(true) + '<main class="wrap"><h1>예상 질문 전체</h1><p class="lede">실제로 나올 확률이 높은 것부터 늘어놓았어요. 묶음 하나는 큰 질문과, 거기서 이어지는 꼬리 질문이에요. 질문 ' + QM.length + "개를 전부 한 번씩 답해 보는 것이 목표예요. 같은 것을 바꿔 묻는 말 " + QVN + "개와, 연습에서 뺀 질문 " + QXN + "개(나올 가능성이 낮거나 답이 겹치는 것)는 묶음마다 '질문을 글로 보기'에 있어요. 읽어만 두면 돼요.</p>" +
    '<div class="meter" style="margin-top:20px;grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>' + tried + " / " + QM.length + "</b><span>해 본 질문</span></div><div><b>" + ng + "</b><span>막힌 질문</span></div><div><b>" + ready +
    "</b><span>답을 외웠고 아직 안 해 본 것</span></div></div>" +
    '<div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" data-act="qs-go" data-k="new"' + (tried < QM.length ? "" : " disabled") + ">안 해 본 질문 10개</button>" +
    '<button class="btn" data-act="qs-go" data-k="ng"' + (ng ? "" : " disabled") + ">막힌 질문만</button></div>" +
    '<p class="small" style="margin-top:14px">★·● = 묶음의 큰 질문 · 숫자 = 이어지는 꼬리 질문 · 검은 칸 = 답했음 · 빨간 테 = 막혔음 · 빈칸 = 아직</p>';
  (D.qcats || []).forEach(c => {
    const chs = QCH.filter(x => x.cat === c[0]), qs = QM.filter(q => q.cat === c[0]);
    if (!chs.length) return;
    h += '<h2 class="sec-h">' + esc(c[1]) + ' <span class="small">' + qs.filter(q => qrec(q.id).n).length + " / " + qs.length + "</span></h2>" + chs.map(chainBlock).join("");
  });
  app.innerHTML = h + "</main>";
}
let QV = {};
function showQOne(id) {
  const q = QI[id];
  if (!q) { go("#/q"); return; }
  if (QV.id !== id) QV = {id: id};
  const i = QS.indexOf(q), prev = QS[i - 1], next = QS[i + 1], r = qrec(id);
  let h = '<header class="top">' + backBtns("#/q") + '<span class="top-sp"></span><span class="dchip">' + (QM.indexOf(q) >= 0 ? (QM.indexOf(q) + 1) + " / " + QM.length : q.x ? "뺀 질문" : "바꿔 묻는 말") + "</span>" + furiBtn() + '</header><main class="wrap run" data-step="qone"><p class="eyebrow">' +
    esc(chLabel(q)) + qtags(q) + " · " + (r.n ? qstat(id) + " (" + r.n + "번 해 봄)" : "아직 안 해 봄") + "</p>";
  if (q.par) h += '<p class="small" style="margin-bottom:10px">앞 질문: <a href="#/q/' + q.par + '">' + esc(QI[q.par].ko) + "</a></p>";
  h += '<div class="qbox">' + playBtn([qau(q)], "질문 듣기") + (QV.qshow || QV.shown ? '<p class="jmid ja" style="margin-top:8px">' + q.html + '</p><p class="kr small">' + esc(q.ko) + "</p>" + qwHtml(q) : ' <button class="btn ghost" data-act="qv-q">질문 글자 보기</button>') + "</div>";
  let barh;
  if (!QV.shown) { h += '<p class="inst">질문을 듣고 소리 내어 답한 다음에 답을 보세요.</p>'; barh = B("qv-show", "답 보기", "primary"); }
  else {
    h += '<p class="eyebrow">이렇게 답해요</p>' + ansHtml(q) + (q.note ? '<p class="hint">' + esc(q.note) + "</p>" : "");
    const us = unitsOfQ(q).filter((x, k, a) => a.indexOf(x) === k);
    if (us.length) h += '<p class="small" style="margin-top:12px">이 답을 외우는 곳: ' + us.map(u => '<a href="#/u/' + u + '">' + esc(utitle(U[u])) + "</a>" + (isDone(u) ? "" : " (아직 안 외움)")).join(" · ") + "</p>";
    const kids = QKIDS[id] || [];
    if (kids.length) h += '<h2 class="sec-h">이어서 물을 수 있는 질문</h2><div class="list">' + kids.map(k => '<a class="rowl" href="#/q/' + k + '"><span class="tt">' + (QI[k].rel === "fu" ? "↳ " : "≈ ") + esc(QI[k].ko) + '</span><span class="ts">' + (QI[k].x ? "뺀 질문 · 읽기만" : qstat(k)) + "</span></a>").join("") + "</div>";
    barh = playBtn(ansClips(q)).replace('class="play"', 'class="btn narrow"') + B("qv-ng", "막혔음", "ng") + B("qv-ok", "답했음", "primary");
  }
  h += '<nav class="links" style="margin-top:28px">' + (prev ? '<a class="btn ghost" href="#/q/' + prev.id + '">← 앞 질문</a>' : "") + (next ? '<a class="btn ghost" href="#/q/' + next.id + '">다음 질문 →</a>' : "") + "</nav></main>" + bar(barh);
  app.innerHTML = h;
  if (!QV.entered) { QV.entered = 1; if (S.set.auto) play([qau(q)]); }
}

/* ---------- 사실 확인: 내가 채운 말이 들어간 문장을 한국어 뜻으로 보고, 다른 것만 누름 ---------- */
function factItems() {   // 내 답에서 옮긴 문장. 같은 문장이나 같은 뜻(한국어)은 처음 나온 곳에서 한 번만
  const out = [], seen = {}, seenKo = {};
  const add = (id, st, html, ko, where) => { if (!st || st === "ok" || seen[html] || seenKo[ko]) return; seen[html] = 1; seenKo[ko] = 1; out.push({id: id, st: st, html: html, ko: ko, where: where}); };
  D.order.forEach(uid => U[uid].s.forEach(sid => { const s = SE[sid]; if (!s.ref) add(sid, s.st, s.html, s.ko, utitle(U[uid]).replace(" (확인 필요)", "")); }));
  QS.forEach(q => { let k = 0; if (q.x) return; q.a.forEach(a => { if (a.sa && a.sa.st) { k++; add(q.id + ".sa" + (k > 1 ? k : ""), a.sa.st, a.sa.html, a.sa.ko, "질문: " + q.ko); } }); });
  UNS.forEach(t => {
    const w = "작문 변형 · " + t.ko;
    if (t.fh) add(t.id + ".f", t.fst, t.fh, t.fko, w + " (바꾼 첫 문장)");
    if (t.sw) Object.keys(t.sw).forEach(sid => add(t.id + ".sw", t.sw[sid].st, t.sw[sid].h, t.sw[sid].ko, w + " (바꾼 문장)"));
    if (t.lh) add(t.id + ".l", t.lst, t.lh, t.lko, w + " (바꾼 끝 문장)");
    (t.x || []).forEach((x, i) => add(t.id + ".x" + (i + 1), x.st, x.html, x.ko, w + " (보기 문장)"));
  });
  return out;
}
function showFact() {
  const items = factItems(), fx = S.fx || (S.fx = {});
  let h = topHome(true) + '<main class="wrap"><h1>뜻 확인</h1><p class="lede">내가 답한 말을 일본어로 옮긴 문장 ' + items.length + "개예요. 한국어 뜻을 보고 <b>내 말과 다른 것만</b> 누르세요. 다 본 뒤 맨 아래에서 복사해서 대화창에 붙여 주면 고칠게요.</p>";
  [["chk", "내 답에서 옮긴 문장 — 뜻이 내 말과 다르면 누르기"], ["pend", "답을 기다리는 초안"]].forEach(g => {
    const xs = items.filter(x => x.st === g[0]);
    if (!xs.length) return;
    h += '<h2 class="sec-h">' + g[1] + ' <span class="small">' + xs.length + "개</span></h2>" + xs.map(x => '<button class="fx" data-act="fx" data-id="' + x.id + '" aria-pressed="' + !!fx[x.id] + '"><span class="fxm">' + (fx[x.id] ? "✕ 내 말과 다름" : "맞으면 그대로 두기") +
      '</span><span class="fxk">' + esc(x.ko) + '</span><span class="fxj ja">' + x.html + '</span><span class="small">' + esc(x.where) + "</span></button>").join("");
  });
  const bad = items.filter(x => fx[x.id]).length;
  h += '<div style="margin-top:28px"><p class="small" id="fxn">다르다고 표시한 것 ' + bad + '개</p><button class="btn primary wide" data-act="fx-copy">표시한 것 복사하기</button><textarea id="fxout" hidden style="width:100%;min-height:140px;margin-top:10px;padding:8px;border:1px solid var(--line);background:var(--bg);font-size:14px"></textarea></div></main>';
  app.innerHTML = h;
}

/* ---------- 기록 ---------- */
function showLog() {
  const row = (a, b) => '<div class="rowl"><span class="tt">' + a + '</span><span class="ts">' + b + "</span></div>";
  let h = topHome(true) + '<main class="wrap"><h1>기록</h1>';
  h += '<h2 class="sec-h">통째 쓰기 <span class="small">' + S.log.essay.length + "편</span></h2>" + (S.log.essay.length ? '<div class="list">' + S.log.essay.slice().reverse().map(x => row(md(x.d) + " · " + esc(U[x.t] ? U[x.t].ko : x.t), clock((x.sec || 0) * 1000) + " · " + (x.ok ? "끝까지 씀" : "막혔음"))).join("") + "</div>" : '<p class="small">아직 없어요.</p>');
  h += '<h2 class="sec-h">면접 모의 <span class="small">' + S.log.mock.length + "번</span></h2>" + (S.log.mock.length ? '<div class="list">' + S.log.mock.slice().reverse().map(x => row(md(x.d), x.n ? "막히지 않은 것 " + x.ok + " / " + x.n : "")).join("") + "</div>" : '<p class="small">아직 없어요.</p>');
  h += '<h2 class="sec-h">작문 변형 연습 <span class="small">' + S.log.un.length + "번</span></h2>" + (S.log.un.length ? '<div class="list">' + S.log.un.slice().reverse().map(x => row(md(x.d) + " · " + esc(UNI[x.t] ? UNI[x.t].ko : x.t), x.ok ? "쓸 수 있었음" : "막혔음")).join("") + "</div>" : '<p class="small">아직 없어요.</p>');
  h += '<h2 class="sec-h">예상 질문 <span class="small">' + qTried() + " / " + QM.length + '</span></h2><div class="list">' + (D.qcats || []).map(c => { const qs = QM.filter(q => q.cat === c[0]); return row(c[0] + ". " + esc(c[1]), "해 봄 " + qs.filter(q => qrec(q.id).n).length + " / " + qs.length + " · 막힘 " + qs.filter(q => qrec(q.id).n && !qrec(q.id).ok).length); }).join("") + "</div>";
  const stuck = qStuck();
  if (stuck.length) h += '<h2 class="sec-h">막힌 질문 <span class="small">' + stuck.length + '개</span></h2><div class="list">' + stuck.map(q => '<a class="rowl" href="#/q/' + q.id + '"><span class="tt">' + esc(q.ko) + '</span><span class="ts">' + (qrec(q.id).m || 1) + "번</span></a>").join("") + "</div>";
  app.innerHTML = h + "</main>";
}

/* ---------- 새 판 확인 ---------- */
let verT = 0;
function checkVersion() {
  if (location.protocol === "file:" || Date.now() - verT < 60000) return;
  verT = Date.now();
  fetch("version.json?" + Date.now(), {cache: "no-store"}).then(r => r.json()).then(v => {
    if (v && v.ver && v.ver !== D.ver && sessionStorage.getItem("sakubun-rl") !== v.ver && atHome()) {
      sessionStorage.setItem("sakubun-rl", v.ver);
      location.reload();
    }
  }).catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && atHome()) showHome(); });

/* ---------- 누르기 ---------- */
function startTask(task) {
  const s = buildSession(task);
  if (!s || s.steps.length < 2) { toast("지금은 할 수 있는 것이 없어요"); return; }
  s.from = tkey(task); S.sess = s; save();
  RVK = 0;
  go("#/run");
}
const ACT = {
  next() { const live = liveSess(); if (live) { go("#/run"); return; } const t = nextAfter(today(), S.lastFrom); if (t) startTask(t); else go("#/"); },
  redo() {   // 19판: 방금 끝낸 것을 그대로 한 번 더(연습만 — 진도·기록은 안 바뀜)
    const s0 = S.sess; if (!s0 || !s0.orig) { go("#/"); return; }
    const steps = JSON.parse(s0.orig).map(x => { x = resetStep(x); delete x.retry; if (x.g) x.g = "fp:" + x.g; return x; });
    S.sess = makeSession(s0.kind, s0.id, s0.title.replace(/ · 다시$/, "") + " · 다시", steps); S.sess.from = s0.from; save(); RVK = 0; go("#/run"); showRun(); window.scrollTo(0, 0);
  },
  resume() { go("#/run"); },
  "unit-open"(el) { if (U[el.dataset.u]) go("#/u/" + el.dataset.u); },
  round(el) { const x = el.dataset.d; if (!D.days[x]) return; S.pin = x; save(); showHome(); window.scrollTo(0, 0); },
  warm() { startTask({t: "review"}); },
  "pv-go"() { if (!PV) return; try { localStorage.setItem("sakubun-now", D.start + "T10:00:00"); } catch (e) {} showHome(); },
  "pv-day"() { if (!PV) return; try { localStorage.setItem("sakubun-now", addDays(today(), 1) + "T10:00:00"); } catch (e) {} showHome(); },
  "pv-end"() { if (!PV) return; try { localStorage.removeItem("sakubun-now"); localStorage.removeItem(KEY); } catch (e) {} S = load(); furiClass(); showHome(); },
  more() { const P = planFor(today()); P.new = P.new.concat(remainingUnits().filter(id => P.new.indexOf(id) < 0).slice(0, 2)); save(); showHome(); },
  back(el) { stopAudio(); goBack(el.dataset.fb); },
  task(el) {   // 홈의 '오늘 할 것'을 눌러서 바로 시작. 하던 것이 있으면 한 번 더 눌러야 바꿈
    const t = tasks(today())[+el.dataset.i];
    if (!t || t.done || t.off) return;
    const live = liveSess();
    if (live && live.kind === t.t && (live.id || "") === (t.id || "")) { go("#/run"); return; }
    if (live && el.dataset.sure !== "1") { el.dataset.sure = "1"; toast("하던 것(" + live.title + ")을 그만두고 이걸 할까요? 한 번 더 누르세요"); return; }
    startTask(t);
  },
  "cv-show"() { CVshow = 1; stopAudio(); showCards(); },
  "cv-next"() { const n = cardDeck().length; CV.i = (CV.i + 1) % n; CVshow = 0; cvSave(); stopAudio(); showCards(); window.scrollTo(0, 0); },
  "cv-prev"() { const n = cardDeck().length; CV.i = (CV.i - 1 + n) % n; CVshow = 0; cvSave(); stopAudio(); showCards(); window.scrollTo(0, 0); },
  "cv-f"(el) { CV.f = el.dataset.v; CV.i = 0; CVshow = 0; cvSave(); stopAudio(); showCards(); },
  "cv-o"(el) { CV.o = el.dataset.v; if (CV.o === "mix") CV.seed = 1 + Math.floor(Math.random() * 99999); CV.i = 0; CVshow = 0; cvSave(); stopAudio(); showCards(); },
  "rv-back"() { const s = S.sess; if (!s || s.pos - RVK <= 0) return; stopAudio(); pauseEssay(); RVK++; showRun(); window.scrollTo(0, 0); },
  "rv-fwd"() { if (RVK > 0) RVK--; stopAudio(); showRun(); window.scrollTo(0, 0); },
  "rv-now"() { RVK = 0; stopAudio(); showRun(); window.scrollTo(0, 0); },
  home() { stopAudio(); clearInterval(tick); const st = S.sess && cur(); if (st && st.t === "essay" && st.run) { st.el = essayElapsed(st); st.run = 0; save(); } go("#/"); },
  furi() { S.set.furi = !S.set.furi; save(); furiClass(); document.querySelectorAll('[data-act="furi"]').forEach(b => b.setAttribute("aria-pressed", !!S.set.furi)); },
  play(el) { play(el.dataset.au.split(",")); },
  free(el) { startTask({t: "unit", id: el.dataset.u, free: isDone(el.dataset.u)}); },
  fr(el) { const k = el.dataset.k;   // 11판: 자유 연습(중요한 순서) — 날짜와 상관없이 전부 다시
    startTask(k === "key" ? {t: "un", key: 1, all: 1} : k === "qa" || k === "qb" || k === "qt" ? {t: "qs", ids: qDayPool(QGI[k.slice(1)]).map(q => q.id)} : k === "wrev" ? {t: "wrev", free: 1} : {t: k}); },
  voc(el) {
    const v = VOC[el.dataset.v], box = el.parentNode.querySelector(".vd");
    if (!v || !box) return;
    const on = el.getAttribute("aria-pressed") === "true";
    el.parentNode.querySelectorAll(".vc").forEach(b => b.setAttribute("aria-pressed", "false"));
    if (on) { box.textContent = ""; return; }
    el.setAttribute("aria-pressed", "true");
    box.innerHTML = '<span class="ja">' + esc(v.w) + " · " + esc(v.r) + "</span> — " + esc(v.m) + ' <span class="small">(' + esc(v.t) + ")</span>";
  },
  "ch-go"(el) { const c = CHI[el.dataset.k]; if (c) startTask({t: "qs", ids: c.q.map(q => q.id), title: c.ko}); },
  "qs-go"(el) { startTask(el.dataset.k === "ng" ? {t: "qs", n: 15, stuck: 1} : {t: "qs", n: QBATCH}); },
  "qa-show"() { const st = cur(); st.shown = 1; save(); showRun(); if (S.set.auto) play(ansClips(QI[st.q])); },
  "un-show"() { const st = cur(); st.shown = 1; save(); showRun(); window.scrollTo(0, 0); },
  "qv-q"() { QV.qshow = 1; showQOne(QV.id); },
  "qv-show"() { QV.shown = 1; showQOne(QV.id); if (S.set.auto) play(ansClips(QI[QV.id])); },
  "qv-ok"() { ACT.qvDone(true); },
  "qv-ng"() { ACT.qvDone(false); },
  qvDone(ok) {
    stopAudio();
    const id = QV.id, pool = QI[id].rel === "var" || QI[id].x ? QS : QM, i = pool.indexOf(QI[id]);   // 바꿔 묻는 말 · 뺀 질문은 건너뛰고 다음 질문으로
    markQ(id, ok); save();
    const nx = pool.slice(i + 1).filter(x => !qrec(x.id).n)[0] || pool[i + 1];
    QV = {};
    go(nx ? "#/q/" + nx.id : "#/q");
  },
  fx(el) {
    const fx = S.fx || (S.fx = {}), id = el.dataset.id;
    if (fx[id]) delete fx[id]; else fx[id] = 1;
    save();
    el.setAttribute("aria-pressed", !!fx[id]);
    el.querySelector(".fxm").textContent = fx[id] ? "✕ 내 말과 다름" : "맞으면 그대로 두기";
    const n = document.getElementById("fxn"); if (n) n.textContent = "다르다고 표시한 것 " + Object.keys(fx).length + "개";
  },
  "fx-copy"() {
    const fx = S.fx || {}, bad = factItems().filter(x => fx[x.id]);
    const txt = "뜻 확인 (판 " + (D.stamp || "") + ") — 다른 것 " + bad.length + "개" + (bad.length ? "\n" + bad.map(x => "· [" + x.id + "] " + x.ko).join("\n") : " (전부 맞음)");
    const ta = document.getElementById("fxout");
    ta.hidden = false; ta.value = txt;
    const no = () => { ta.focus(); ta.select(); toast("아래 글을 길게 눌러 복사해 주세요"); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast("복사했어요. 대화창에 붙여 주세요"), no); else no(); } catch (e) { no(); }
  },
  pass() { settle(true); },
  ok() { stopAudio(); settle(true); },
  ng() {
    stopAudio();
    const st = cur();
    if (st.t === "essay" || st.t === "unseen") {   // 통째 쓰기·처음 보는 주제는 바로 다시 시키지 않음: 기록만 하고 그 문장을 내일 복습에 넣음
      const d = today();
      st.bad = 1;
      (st.t === "essay" ? U[st.u].s : UNI[st.n].same ? U[UNI[st.n].same].s : [UNI[st.n].f, UNI[st.n].br, UNI[st.n].l]).filter(Boolean).forEach(id => { const r = S.s[id] || (S.s[id] = {m: 0}); r.m++; r.x = addDays(d, 1); S.sess.missed.push(id); });
      S.sess.n1++;
      st.retry = 1;
      settle(true);
      return;
    }
    settle(false);
  },
  "hw-next"() { const st = cur(); st.ph++; save(); showRun(); window.scrollTo(0, 0); },
  opt(el) { const st = cur(); if (st.pick != null) return; st.pick = +el.dataset.i; save(); showRun(); if (S.set.auto) play([SE[st.s].au]); },
  "chip-add"(el) { const st = cur(); st.built.push(+el.dataset.i); save(); showRun(); },
  "chip-del"(el) { const st = cur(); st.built = st.built.filter(i => i !== +el.dataset.i); save(); showRun(); },
  "o-clear"() { const st = cur(); st.built = []; save(); showRun(); },
  "o-check"() { const st = cur(), ch = SE[st.s].chunks; st.chk = 1; st.res = st.built.map(i => ch[i].p).join("") === ch.map(c => c.p).join("") ? 1 : 0; save(); showRun(); if (S.set.auto) play([SE[st.s].au]); },
  "r-hint"() { const st = cur(); st.hint = 1; save(); showRun(); },
  "p-show"() { const st = cur(); st.shown = 1; save(); showRun(); },
  "r-show"() { const st = cur(); st.shown = 1; save(); showRun(); if (S.set.auto) play([SE[st.s].au]); },
  "q-show"() { const st = cur(); st.qshow = 1; save(); showRun(); },
  "s-show"() { const st = cur(); st.shown = 1; save(); showRun(); if (S.set.auto) play(U[st.u].say.map(s => SE[s].au)); },
  pk(el) { const st = cur(), b = el.dataset.b, i = st.sel.indexOf(b); if (i >= 0) st.sel.splice(i, 1); else if (st.sel.length < U[st.u].blocks.length) st.sel.push(b); save(); showRun(); },
  "p-check"() { const st = cur(), u = U[st.u]; st.chk = 1; st.res = u.blocks.length === st.sel.length && u.blocks.every(b => st.sel.indexOf(b) >= 0) ? 1 : 0; save(); showRun(); },
  "e-start"() { const st = cur(); st.run = 1; st.t0 = Date.now(); save(); showRun(); },
  "e-pause"() { const st = cur(); st.el = essayElapsed(st); st.run = 0; save(); showRun(); },
  "e-done"() { const st = cur(); st.el = essayElapsed(st); st.run = 0; st.shown = 1; save(); showRun(); window.scrollTo(0, 0); },
  "m-flag"(el) { const st = cur(), u = el.dataset.u; if (st.flag[u]) delete st.flag[u]; else st.flag[u] = 1; save(); const y = window.scrollY; showRun(); window.scrollTo(0, y); },
  "m-fin"() {
    const st = cur();
    st.qs.forEach(id => { markQ(id, !st.flag[id]); if (st.flag[id]) ansSids(QI[id]).forEach(s => S.sess.missed.push(s)); });
    S.sess.n1 = st.qs.length; S.sess.ok1 = st.qs.length - Object.keys(st.flag).length;
    settle(true);
  },
  strokes(el) {
    const ps = Array.prototype.slice.call(el.querySelectorAll("path"));
    clearInterval(el._t); ps.forEach(p => p.classList.add("off"));
    let i = 0; el._t = setInterval(() => { if (i >= ps.length) { clearInterval(el._t); return; } ps[i++].classList.remove("off"); }, 380);
  },
  "set-furi"(el) { S.set.furi = el.dataset.v === "1"; save(); furiClass(); showSet(); },
  "set-rate"(el) { S.set.rate = +el.dataset.v; save(); showSet(); },
  "set-auto"(el) { S.set.auto = el.dataset.v === "1"; save(); showSet(); },
  "set-qv"(el) { S.set.qv = el.dataset.v === "k" ? "k" : "n"; save(); showSet(); },
  dl(el) {
    if (D.pk) { toast("미리 보기 판에서는 들을 때 받아 와요"); return; }
    if (!window.caches) { toast("이 브라우저에서는 받아 둘 수 없어요"); return; }
    el.disabled = true;
    const hs = allClips(), msg = document.getElementById("dlmsg");
    let n = 0, fail = 0, i = 0;
    caches.open("sakubun-audio-1").then(c => {
      const one = () => {
        if (i >= hs.length) return Promise.resolve();
        const url = new URL(clipUrl(hs[i++]), location.href).href;
        return c.match(url).then(hit => hit || fetch(url).then(r => { if (!r.ok) throw 0; return c.put(url, r.clone()); }))
          .then(() => { n++; }, () => { fail++; }).then(() => { if (msg) msg.textContent = (n + fail) + " / " + hs.length + (fail ? " · 실패 " + fail : ""); return one(); });
      };
      return Promise.all([one(), one(), one(), one(), one(), one()]);
    }).then(() => { if (msg) msg.textContent = fail ? "받지 못한 것 " + fail + "개. 다시 눌러 주세요." : "다 받아 두었어요 (" + n + "개)."; el.disabled = false; });
  },
  exp() {
    const ta = document.getElementById("code"), code = "SK1:" + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    ta.hidden = false; ta.value = code;
    const ok = () => toast("복사했어요. 다른 브라우저의 설정 → 붙여 넣기에 넣어 주세요"), no = () => { ta.focus(); ta.select(); toast("아래 코드를 길게 눌러 복사해 주세요"); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, no); else no(); } catch (e) { no(); }
  },
  imp() {
    const ta = document.getElementById("code");
    if (ta.hidden || !ta.value.trim()) { ta.hidden = false; ta.value = ""; ta.placeholder = "여기에 코드를 붙여 넣고 다시 누르세요"; ta.focus(); return; }
    try { const o = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim().replace(/^SK1:/, ""))))); if (!o || o.v !== 1) throw 0;
      const has = st => Object.keys(st.u || {}).some(k => st.u[k].st === "done") || Object.keys(st.w || {}).length > 0;   // 20판: 이 기기에도 진도가 있으면 합침(둘 다 남김)
      const merged = has(S); localStorage.setItem(KEY, JSON.stringify(merged ? mergeState(S, o) : o)); S = load(); furiClass(); toast(merged ? "두 기기의 진도를 합쳤어요" : "진도를 가져왔어요"); go("#/"); }
    catch (e) { toast("코드가 맞지 않아요"); }
  },
  reset(el) { if (el.dataset.sure) { localStorage.removeItem(KEY); S = load(); furiClass(); go("#/"); toast("처음으로 돌렸어요"); } else { el.dataset.sure = "1"; el.textContent = "정말 지우기"; } }
};
app.addEventListener("click", e => {   // document 가 아니라 #app: 아이패드 사파리는 버튼이 아닌 것을 눌렀을 때 document 까지 click 을 올려 보내지 않기도 함
  const rb = e.target.closest && e.target.closest("ruby");
  if (rb && !S.set.furi) rb.classList.toggle("peek");
  const lk = e.target.closest && e.target.closest('a[href^="#/"]');
  if (lk) { e.preventDefault(); go(lk.getAttribute("href")); return; }
  const el = e.target.closest && e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const a = el.dataset.act;
  if (RVK > 0 && CUR === "#/run" && !RV_OK[a]) return;   // 앞 문제 다시 보기: 보기·소리 말고는 아무것도 바꾸지 않음
  if (a === "next" && CUR === "#/run" && S.sess && cur().t !== "done") {
    const st = cur();
    settle(st.t === "cloze" ? st.pick === 0 : !!st.res);
    return;
  }
  if (a === "next" && S.sess && S.sess.fin) { S.sess = null; save(); }
  if (ACT[a]) ACT[a](el, e);
});

/* ---------- 길 찾기 (화면은 CUR 기준: 주소 바꾸기가 막혀도 화면은 맞게) ---------- */
let CUR = location.hash;
const atHome = () => CUR === "" || CUR === "#" || CUR === "#/";
/* 지나온 화면(뒤로 버튼용): [주소, 떠날 때의 스크롤 위치]. 같은 탭이면 새로고침해도 남음(sessionStorage). */
let NAVH = [];
try { NAVH = JSON.parse(sessionStorage.getItem("sakubun-nav") || "[]"); if (!Array.isArray(NAVH) || !NAVH.every(e => Array.isArray(e) && typeof e[0] === "string")) NAVH = []; } catch (e) { NAVH = []; }
const navKey = h => (!h || h === "#") ? "#/" : h;
function navSave() { try { sessionStorage.setItem("sakubun-nav", JSON.stringify(NAVH)); } catch (e) {} }
function navMark() { const t = NAVH[NAVH.length - 1]; if (t && t[0] === navKey(CUR)) { t[1] = Math.round(window.scrollY || 0); navSave(); } }
function navPush(h) {   // 바로 앞 화면으로 돌아온 것이면 true
  const n = NAVH.length;
  if (n && NAVH[n - 1][0] === h) return false;
  if (n > 1 && NAVH[n - 2][0] === h) { NAVH.pop(); navSave(); return true; }
  if (h === "#/") NAVH = [["#/", 0]]; else NAVH.push([h, 0]);
  if (NAVH.length > 60) NAVH.splice(1, NAVH.length - 60);
  navSave();
  return false;
}
function goBack(fb) {
  if (NAVH.length > 1) go(NAVH[NAVH.length - 2][0]);
  else { NAVH = []; go(fb || "#/"); }
}
function route() {
  stopAudio(); clearInterval(tick);
  const back = navPush(navKey(CUR));
  const hsh = CUR.replace(/^#\/?/, ""), p = hsh.split("/");
  if (p[0] !== "run") RVK = 0;
  if (p[0] === "run") showRun();
  else if (p[0] === "list") showList();
  else if (p[0] === "u") showUnit(p[1]);
  else if (p[0] === "words") showWords();
  else if (p[0] === "w") showWord(p[1]);
  else if (p[0] === "free") showFree();
  else if (p[0] === "plan") showPlan();
  else if (p[0] === "exam") showExam();
  else if (p[0] === "set") showSet();
  else if (p[0] === "q") { if (p[1]) showQOne(p[1]); else showQ(); }
  else if (p[0] === "fact") showFact();
  else if (p[0] === "log") showLog();
  else if (p[0] === "cards") { CVshow = 0; showCards(); }
  else if (p[0] === "var") showVar(p[1] || "");
  else if (p[0] === "ko") showKo();
  else showHome();
  const t = NAVH[NAVH.length - 1];
  window.scrollTo(0, back && t ? t[1] || 0 : 0);
}
function go(hsh) { navMark(); CUR = hsh; if (location.hash !== hsh) { try { location.hash = hsh; } catch (e) {} } route(); }
window.addEventListener("hashchange", () => { if (location.hash === CUR) return; navMark(); CUR = location.hash; route(); });
furiClass();
autoPin();

/* 20판(12/11 본인 말: "카타카나 글자 크기 차이가 별로 없어서 ア와 ッ가 헷갈림"): 작은 가나(ぁ っ ゃ ァ ッ ョ …)를 화면 어디서나 눈에 띄게 작게 */
const SKG = /[ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰ-ㇿ]+/g, SK1 = /[ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰ-ㇿ]/;
function markSmallKana(root) {
  if (!root || !root.ownerDocument && root !== document) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => {
    const p = n.parentNode;
    if (!p || !SK1.test(n.nodeValue) || (p.classList && p.classList.contains("sk")) || /^(TEXTAREA|SCRIPT|STYLE|INPUT|OPTION|TITLE)$/.test(p.nodeName) || (p.closest && p.closest("svg"))) return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT; }});
  const list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(n => { const f = document.createDocumentFragment(), t = n.nodeValue; let last = 0;
    t.replace(SKG, (m, i) => { if (i > last) f.appendChild(document.createTextNode(t.slice(last, i))); const sp = document.createElement("span"); sp.className = "sk"; sp.textContent = m; f.appendChild(sp); last = i + m.length; return m; });
    if (last < t.length) f.appendChild(document.createTextNode(t.slice(last)));
    if (n.parentNode) n.parentNode.replaceChild(f, n); });
}
const skObs = new MutationObserver(ms => { skObs.disconnect();
  try { ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) markSmallKana(n); else if (n.nodeType === 3 && n.parentNode && n.parentNode.nodeType === 1) markSmallKana(n.parentNode); })); } catch (e) {}
  skObs.observe(document.body, {childList: true, subtree: true}); });
skObs.observe(document.body, {childList: true, subtree: true});

route();
try { markSmallKana(document.body); } catch (e) {}
window.__sakubun = {clockDay: clockDay, autoPin: autoPin, S: () => S, D: D, today: today, tasks: tasks, planFor: planFor, quotaK: quotaK, phase: phase, buildReview: buildReview, sumSec: sumSec, qTried: qTried, mockPool: mockPool, mockSeq: mockSeq, pickQs: pickQs, WNEED: WNEED, KEYUN: KEYUN, qDayPool: qDayPool, QGRP: QGRP, reload: () => { S = load(); route(); }};
})();
