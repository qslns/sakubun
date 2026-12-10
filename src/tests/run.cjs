/* 작문·면접 드릴 — 앱 자동 시험.
   node src/tests/run.cjs [site 폴더] [all|course|resume|layout|gloss|audio]
   - course : 날짜표대로 12/9부터 날짜를 넘기며 매일 '오늘 할 것'을 끝까지 자동 풀이 + 하루·이틀 밀린 경우
   - resume : 풀다가 새로고침 → 같은 자리 / 진도 코드 내보내기 → 다른 브라우저에서 가져오기
   - layout : 아이패드 가로·세로·폰에서 모든 화면 종류의 가로 넘침·버튼 보임 검사 + 화면 사진
   - gloss  : 풀이(끊어 읽기 · 문법 · 단어) 자료 검사, 단계마다 답을 보기 전에는 안 보이고 틀리면 한 줄이 보이는지, 다 펼쳐도 넘침·겹침 없음
   - audio  : 음성 파일 누락 0, 실제 재생 */
const path = require("path"), fs = require("fs"), http = require("http");
const gl = require("child_process").execSync("npm root -g").toString().trim();
const pw = require(path.join(gl, "playwright"));
const SITE = path.resolve(process.argv[2] || path.join(__dirname, "..", "..", "site"));
const WHAT = process.argv[3] || "all";
const SHOTS = path.join(__dirname, "shots");
const MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".mp3": "audio/mpeg", ".svg": "image/svg+xml"};
let pass = 0, fail = 0;
const fails = [];
let lastOk = Date.now();
function ok(cond, name, extra) { lastOk = Date.now(); if (cond) pass++; else { fail++; fails.push(name + (extra ? " — " + extra : "")); console.log("  ✕ " + name + (extra ? " — " + extra : "")); } }
// 브라우저가 멈춰 서는 일이 있어서: 4분 동안 검사가 하나도 안 지나가면 스스로 끝냄
setInterval(() => { if (Date.now() - lastOk > 240000) { console.log("\n멈춤: 4분 동안 진행 없음 (통과 " + pass + " · 실패 " + fail + ")"); process.exit(3); } }, 5000).unref();

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(SITE, p);
      if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end("no"); return; }
      rsp.writeHead(200, {"Content-Type": MIME[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store"});
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res({srv, url: "http://127.0.0.1:" + srv.address().port + "/"}));
  });
}

/* 페이지 안에서 도는 자동 풀이. wrong = 일부러 틀릴 확률. 한 화면씩 처리하고, 화면 종류·넘침을 기록. */
function solverSrc() {
  return function (opt) {
    const A = window.__sakubun, D = A.D, U = {};
    D.units.forEach(u => { U[u.id] = u; });
    let seed = opt.seed || 1;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const q = s => document.querySelector(s);
    const click = s => { const el = typeof s === "string" ? q(s) : s; if (!el) throw new Error("no element: " + s + " @ " + location.hash + " step=" + (q("main") && q("main").dataset.step)); if (el.disabled) throw new Error("disabled: " + s); el.click(); };
    const log = {steps: 0, kinds: {}, overflow: [], sessions: [], barHidden: [], gl: {n: 0, bad: []}, rv: {n: 0, bad: [], kinds: {}}, hand: 0};
    const GLD = D.gl || {}, gid = s => (D.sents[s] && (D.sents[s].ref || s)), hasGl = s => !!GLD[gid(s)];
    const glBad = (m) => { if (opt.gl) log.gl.bad.push(m + " @" + location.hash); };
    const below = (a, b) => { const A = q(a), Bx = q(b); if (!A || !Bx) return true; return A.getBoundingClientRect().top >= Bx.getBoundingClientRect().bottom - 1; };
    const check = () => {
      const m = q("main"), k = m ? (m.dataset.step || location.hash) : "?";
      log.kinds[k] = (log.kinds[k] || 0) + 1;
      if (document.documentElement.scrollWidth > window.innerWidth + 1) log.overflow.push(k);
      const b = q(".bar .btn.primary");
      if (b && opt.checkBar) { const r = b.getBoundingClientRect(); if (r.width < 40 || r.left < 0 || r.right > window.innerWidth + 1) log.barHidden.push(k); }
    };
    // 앞 문제 다시 보기: 1~3개 앞으로 갔다가, 막힌 버튼을 다 눌러 보고, 지금 문제로 돌아옴. 기록·자리가 그대로인지 봄.
    const RVOK = /^(play|furi|strokes|voc|home|rv-back|rv-fwd|rv-now)$/;
    const rvTrip = st => {
      const pos = A.S().sess.pos, b = q('header.top [data-act="rv-back"]');
      if (!b) { if (pos > 0) log.rv.bad.push("앞 문제 버튼 없음 pos=" + pos); return; }
      if (pos === 0) { log.rv.bad.push("첫 문제인데 앞 문제 버튼이 있음"); return; }
      const before = localStorage.getItem("sakubun-v6"), k = 1 + Math.floor(rnd() * Math.min(3, pos));
      for (let i = 0; i < k; i++) click('header.top [data-act="rv-back"]');
      const m = q("main.rv"), want = A.S().sess.steps[pos - k];
      if (!m || m.dataset.rv !== String(k) || m.dataset.step !== want.t) log.rv.bad.push("다시 보기 화면이 아님 " + st.t + " k=" + k);
      if (!q("main .rvnote")) log.rv.bad.push("다시 보기 안내 줄 없음");
      const chip = q("header.top .dchip");
      if (!chip || chip.textContent.indexOf((pos - k + 1) + " / ") !== 0) log.rv.bad.push("번호가 다시 보는 문제가 아님 " + (chip && chip.textContent));
      check();
      log.rv.n++; log.rv.kinds[want.t] = (log.rv.kinds[want.t] || 0) + 1;
      if ((q("main") || {}).textContent.length < 20) log.rv.bad.push("다시 보기 내용이 비어 있음 " + want.t);
      document.querySelectorAll("main [data-act]").forEach(el => { if (!RVOK.test(el.dataset.act)) el.click(); });
      document.querySelectorAll(".bar [data-act]").forEach(el => { if (!/^rv-/.test(el.dataset.act)) log.rv.bad.push("아래 버튼에 다른 동작 " + el.dataset.act); });
      if (localStorage.getItem("sakubun-v6") !== before) log.rv.bad.push("기록이 바뀜 " + want.t);
      if (A.S().sess.pos !== pos) log.rv.bad.push("자리가 바뀜 " + want.t);
      if (!q("main.rv")) log.rv.bad.push("막힌 버튼을 누르자 다시 보기에서 나감 " + want.t);
      if (k > 1) { click('.bar [data-act="rv-fwd"]'); const m2 = q("main.rv"); if (!m2 || m2.dataset.rv !== String(k - 1)) log.rv.bad.push("다음 문제 버튼"); }
      else if (q('.bar [data-act="rv-fwd"]')) log.rv.bad.push("바로 앞 문제인데 '다음 문제'가 있음");
      click('.bar [data-act="rv-now"]');
      if (q("main.rv") || q("main").dataset.step !== st.t || A.S().sess.pos !== pos) log.rv.bad.push("지금 문제로 안 돌아옴 " + st.t);
      if (localStorage.getItem("sakubun-v6") !== before) log.rv.bad.push("돌아온 뒤 기록이 바뀜 " + st.t);
    };
    const rvDone = () => {   // 끝 화면에서 마지막 문제 다시 보기
      const pos = A.S().sess.pos, before = localStorage.getItem("sakubun-v6");
      if (!q('header.top [data-act="rv-back"]')) { log.rv.bad.push("끝 화면에 앞 문제 버튼 없음"); return; }
      click('header.top [data-act="rv-back"]');
      const m = q("main.rv"), want = A.S().sess.steps[pos - 1];
      if (!m || m.dataset.step !== want.t) log.rv.bad.push("끝 화면에서 앞 문제로 안 감");
      check(); log.rv.n++; log.rv.kinds[want.t] = (log.rv.kinds[want.t] || 0) + 1;
      document.querySelectorAll("main [data-act]").forEach(el => { if (!RVOK.test(el.dataset.act)) el.click(); });
      if (localStorage.getItem("sakubun-v6") !== before) log.rv.bad.push("끝 화면 다시 보기에서 기록이 바뀜 " + want.t);
      click('.bar [data-act="rv-now"]');
      if (q("main").dataset.step !== "done" || q("main.rv")) log.rv.bad.push("끝 화면으로 안 돌아옴");
    };
    const stepOnce = () => {
      const S = A.S(), st = S.sess.steps[S.sess.pos], wrong = rnd() < (opt.wrong || 0);
      check();
      if (opt.rv) rvTrip(st);
      if (st.t === "hw" || (st.t === "recall" && st.mode === "write")) log.hand++;
      log.steps++;
      switch (st.t) {
        case "view": {
          if (opt.gl) {
            const u = U[st.u], want = u.s.filter(hasGl).length, got = document.querySelectorAll("main .sent .gl > .glc").length;
            log.gl.n++; if (got !== want) glBad("보기 단계 끊어 읽기 " + got + "/" + want + " " + st.u);
            document.querySelectorAll("main .sent").forEach(el => { const g = el.querySelector(".gl"), k = el.querySelector(".kr"); if (g && k && g.getBoundingClientRect().top < k.getBoundingClientRect().bottom - 1) glBad("풀이가 뜻 줄과 겹침 " + st.u); });
          }
          click('[data-act="pass"]'); break;
        }
        case "hw": while (q('[data-act="hw-next"]')) click('[data-act="hw-next"]'); click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        case "cloze": {
          if (opt.gl && q("main .gl, main .gl-cz")) glBad("빈칸: 고르기 전에 풀이가 보임 " + st.s);
          click('.opt[data-i="' + (wrong ? 1 : 0) + '"]'); check();
          if (opt.gl && hasGl(st.s)) {
            log.gl.n++;
            const cz = (GLD[gid(st.s)].cz || [])[st.c];
            if (wrong && cz && !q("main .gl-cz")) glBad("빈칸을 틀렸는데 한 줄이 없음 " + st.s);
            if (!wrong && q("main .gl-cz")) glBad("빈칸을 맞혔는데 한 줄이 보임 " + st.s);
            if (!q("main .fb .glx")) glBad("빈칸: 고른 뒤 풀이 버튼 없음 " + st.s);
            if (!below("main .gl-cz", "main .opts")) glBad("빈칸: 한 줄이 보기와 겹침 " + st.s);
          }
          click('.bar [data-act="next"]'); break;
        }
        case "order": {
          const n = D.sents[st.s].chunks.length, idx = Array.from({length: n}, (_, i) => i);
          if (wrong) idx.reverse();
          if (opt.gl && q("main .gl")) glBad("어순: 확인 전에 풀이가 보임 " + st.s);
          idx.forEach(i => click('.pool .chip[data-i="' + i + '"]'));
          click('[data-act="o-check"]'); check();
          if (opt.gl && hasGl(st.s)) {
            log.gl.n++;
            const res = A.S().sess.steps[A.S().sess.pos].res;
            if (!res && !q("main .fb .gl > .glc")) glBad("어순을 틀렸는데 끊어 읽기 줄이 없음 " + st.s);
            if (!q("main .fb .glx")) glBad("어순: 확인 뒤 풀이 버튼 없음 " + st.s);
          }
          click('.bar [data-act="next"]'); break;
        }
        case "recall": if (rnd() < 0.3 && q('[data-act="r-hint"]')) click('[data-act="r-hint"]');
          if (opt.gl && q("main .gl")) glBad("떠올리기: 정답 보기 전에 풀이가 보임 " + st.s);
          click('[data-act="r-show"]'); check();
          if (opt.gl && hasGl(st.s)) { log.gl.n++; if (!q("main .reveal .glx")) glBad("떠올리기: 정답 뒤 풀이 버튼 없음 " + st.s); }
          click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        case "speak": if (rnd() < 0.3) click('[data-act="q-show"]');
          if (opt.gl && q("main .gl")) glBad("질문 답하기: 정답 보기 전에 풀이가 보임 " + st.u);
          click('[data-act="s-show"]'); check(); click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        case "pick": {
          const u = U[st.u];
          const want = wrong ? D.units.filter(x => x.kind === "b" && u.blocks.indexOf(x.id) < 0).slice(0, u.blocks.length).map(x => x.id) : u.blocks;
          want.forEach(b => click('.pk[data-b="' + b + '"]'));
          click('[data-act="p-check"]'); check(); click('.bar [data-act="next"]'); break;
        }
        case "essay": if (st.timed) { click('[data-act="e-start"]'); check(); } click('[data-act="e-done"]'); check(); click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        case "copy": click('[data-act="pass"]'); break;
        case "para": click('[data-act="p-show"]'); check(); click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        case "mockq": click('[data-act="pass"]'); break;
        case "mockend": if (wrong) click('[data-act="m-flag"]'); click('[data-act="m-fin"]'); break;
        case "qa": if (rnd() < 0.3 && q('[data-act="q-show"]')) click('[data-act="q-show"]');
          if (opt.gl && q("main .gl")) glBad("예상 질문: 답 보기 전에 풀이가 보임 " + st.q);
          if (opt.gl && q("main .glq") && !q("main .qbox .jmid")) glBad("예상 질문: 질문 글자를 안 봤는데 질문 낱말이 보임 " + st.q);
          click('[data-act="qa-show"]'); check();
          if (opt.gl) { const qq = (D.qs || []).find(x => x.id === st.q); log.gl.n++; if (qq && (D.qw || {})[qq.plain] && !q("main .qbox .glq")) glBad("예상 질문: 답을 본 뒤 질문 낱말이 없음 " + st.q); }
          click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        case "unseen": click('[data-act="un-show"]'); check(); click(wrong ? '[data-act="ng"]' : '[data-act="ok"]'); break;
        default: throw new Error("unknown step " + st.t);
      }
    };
    const runSession = () => {
      let guard = 0;
      while (true) {
        const S = A.S();
        if (!S.sess) throw new Error("no session");
        const st = S.sess.steps[S.sess.pos];
        if (st.t === "done") { check(); if (opt.rv && S.sess.pos > 0) rvDone(); log.sessions.push({title: S.sess.title, n1: S.sess.n1, ok1: S.sess.ok1, len: S.sess.steps.length - 1}); return; }
        stepOnce();
        if (++guard > 3000) throw new Error("끝나지 않는 세션: " + S.sess.title);
      }
    };
    // 홈에서 시작: 오늘 할 것을 전부
    let guard = 0;
    if (location.hash !== "" && location.hash !== "#/") { location.hash = "#/"; A.reload(); }
    A.reload();
    check();
    const before = A.tasks(A.today()).map(t => ({t: t.t, id: t.id, title: t.title, sub: t.sub, sec: t.sec, done: t.done, off: !!t.off, n: t.n, grp: t.grp}));
    while (true) {
      const b = q('[data-act="start"]') || q('[data-act="resume"]') || q('main [data-act="next"]');
      if (!b) break;
      b.click();
      if (!A.S().sess) break;
      runSession();
      // 결과 화면에서 '다음'이 있으면 그걸로, 없으면 홈
      const nx = q('.bar [data-act="next"]');
      if (nx && opt.viaNext) { nx.click(); if (A.S().sess && !A.S().sess.fin) { runSession(); } }
      click('.bar [data-act="home"]');
      A.reload();
      if (++guard > 140) throw new Error("오늘 할 것이 끝나지 않음 " + A.today() + " " + JSON.stringify(A.tasks(A.today()).filter(t => !t.done).map(t => [t.t, t.title, t.sub, !!t.off])) + " 마지막 세션 " + JSON.stringify(log.sessions.slice(-3)));
      if (opt.maxSessions && guard >= opt.maxSessions) break;
    }
    const S = A.S();
    log.before = before;
    log.after = A.tasks(A.today()).map(t => ({t: t.t, title: t.title, done: t.done, off: !!t.off, n: t.n, grp: t.grp}));
    { const P = A.S().plan[A.today()] || {}; log.qd = Object.keys(P.qd || {}).length; log.wd = Object.keys(P.wd || {}).length;
      log.qpool = A.QGRP ? A.QGRP.filter(g => !(D.days[A.today()] || {}).qg || D.days[A.today()].qg.indexOf(g.id) >= 0).reduce((a, g) => a + A.qDayPool(g).length, 0) : 0; log.wnew = (P.words || []).length; }
    log.doneUnits = D.units.filter(u => S.u[u.id] && S.u[u.id].st === "done").length;
    log.words = Object.keys(S.w).length;
    log.qTried = A.qTried();
    log.qTotal = (D.qs || []).filter(q => q.rel !== "var" && !q.x).length;
    log.h1 = (q("h1") || {}).textContent;
    return log;
  };
}

async function newPage(browser, vp, url, nowIso, state) {
  const ctx = await browser.newContext({viewport: vp, deviceScaleFactor: 1, hasTouch: true});
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|ERR_|net::/i.test(m.text())) errs.push("console: " + m.text()); });
  await page.addInitScript(([n, st]) => { if (n) localStorage.setItem("sakubun-now", n); if (st && !localStorage.getItem("sakubun-v6")) localStorage.setItem("sakubun-v6", st); }, [nowIso, state || null]);
  await page.goto(url, {waitUntil: "load"});
  return {ctx, page, errs};
}
const setNow = (page, iso) => page.evaluate(n => { localStorage.setItem("sakubun-now", n); window.__sakubun.reload(); }, iso);
function addDays(s, n) { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

const START = "2026-12-09", LATE = "2026-12-10";   // 9판(12/8 밤): 12/9에 전부 보고 12/10 · 12/11(출국 날)은 날마다 전체 복습 두 번. 뒤쪽 화면 검사는 12/9를 한 상태로 12/10
async function runDays(page, days, wrong, seed0) {
  const rows = [];
  for (const d of days) {
    await setNow(page, d + "T10:00:00");
    const log = await page.evaluate(solverSrc(), {wrong, seed: (seed0 || 7) + rows.length, viaNext: rows.length % 2 === 0});
    const units = log.before.filter(t => t.t === "unit");
    const k = units.reduce((a, t) => { a[t.id[0]] = (a[t.id[0]] || 0) + 1; return a; }, {});
    const wt = log.before.find(t => t.t === "words");
    const sec = log.before.filter(t => !t.done && !t.off).reduce((a, t) => a + t.sec, 0);
    const cnt = log.before.reduce((a, t) => { a[t.t] = (a[t.t] || 0) + 1; return a; }, {});
    rows.push({d, b: k.b || 0, t: k.t || 0, i: k.i || 0, e: k.e || 0, w: wt ? +(wt.title.match(/\d+/) || [0])[0] : 0, rev: (log.before.find(t => t.t === "review") || {}).sub || "-",
      essay: cnt.essay || 0, mock: cnt.mock || 0, un: log.before.filter(t => t.t === "un").reduce((a, t) => a + (t.n || 0), 0), ag: cnt.again || 0, qs: log.before.filter(t => t.t === "qs" && !t.grp).reduce((a, t) => a + (t.n || 0), 0), qd: log.qd, qpool: log.qpool, wd: log.wd, wnew: log.wnew, qTried: log.qTried, qTotal: log.qTotal,
      min: Math.round(sec / 60), done: log.doneUnits, words: log.words, steps: log.steps, after: log.after, overflow: log.overflow, h1: log.h1, hand: log.hand});
  }
  return rows;
}
const dayList = (a, b, skip) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) if (!skip || skip.indexOf(d) < 0) out.push(d); return out; };
function firstDay(rows, pred) { const r = rows.find(pred); return r ? r.d : null; }

async function testCourse(browser, url, wrong, show) {
  // 표대로(하루도 안 빠뜨림)
  const {ctx, page, errs} = await newPage(browser, {width: 1180, height: 820}, url, "2026-11-23T10:00:00");
  const info = await page.evaluate(() => { const D = window.__sakubun.D; return {exam: D.exam, days: D.days, total: D.order.length, skip: D.skip || [], nb: D.units.filter(u => u.kind === "b").length, nw: D.words.length}; });
  // 시작 전(12/6 JLPT 날 · 12/7 · 12/8 쉰 날): 할 것이 없어야 함
  for (const d of ["2026-11-29", "2026-12-06", "2026-12-07", "2026-12-08"]) {
    await setNow(page, d + "T10:00:00");
    const pre = await page.evaluate(() => ({n: window.__sakubun.tasks(window.__sakubun.today()).length, h1: document.querySelector("h1").textContent, btn: !!document.querySelector('main [data-act="next"], main [data-act="start"]')}));
    ok(pre.n === 0 && !pre.btn && /시작해요/.test(pre.h1), "시작 전 " + d + " · 할 것 없음, 시작 날짜 안내", JSON.stringify(pre));
  }
  const rows = await runDays(page, dayList(START, info.exam), wrong);
  const tag = "표대로(틀릴 확률 " + wrong + ")";
  rows.forEach(r => {
    const row = info.days[r.d] || {};
    ok(r.after.every(t => t.done || t.off), tag + " · " + r.d + " 오늘 할 것이 전부 끝남", JSON.stringify(r.after.filter(t => !t.done)));
    ok(r.overflow.length === 0, tag + " · " + r.d + " 가로 넘침 없음", r.overflow.join(","));
    ok(["b", "t", "i", "e"].every(k => r[k] === (row[k] || 0)) && r.wnew <= (row.w || 0), tag + " · " + r.d + " 새로 하는 양이 날짜표와 같음(새 한자 낱말은 표의 수까지)", JSON.stringify([r.b, r.t, r.i, r.e, r.wnew]) + " vs " + JSON.stringify(row));
    ok(r.essay === (row.essay || 0) && r.mock === (row.mock || 0) && r.un === (row.un || 0), tag + " · " + r.d + " 통째 쓰기·면접 모의·작문 변형 횟수가 날짜표와 같음", r.essay + "/" + r.mock + "/" + r.un);
    {
      // 예상 질문: 표의 누적 수까지(면접 모의에서 해 본 것도 셈). 그날 시작할 때 해 본 수를 앞 줄에서 가져옴
      const i = rows.indexOf(r), prev = i > 0 ? rows[i - 1].qTried : 0;
      const cum = Object.keys(info.days).filter(x => x <= r.d).reduce((a, x) => a + (info.days[x].q || 0), 0);
      const want = row.q ? Math.max(0, Math.min(60, cum - prev, r.qTotal - prev)) : 0;
      if (row.qall) ok(r.qpool >= 40 && r.qpool <= 50 && r.qd >= r.qpool, tag + " · " + r.d + " 예상 질문(꼭 · 토크 대응)을 그날 전부 함(외우는 답의 큰 질문 빼고)", r.qd + " / " + r.qpool);
      else ok(r.qs === want, tag + " · " + r.d + " 예상 질문 수가 날짜표의 누적 수와 맞음", r.qs + " / 기대 " + want + " (표 " + (row.q || 0) + ")");
    }
    if (row.min) ok(r.min <= row.min * 1.1 + 2, tag + " · " + r.d + " 예상 시간이 표의 시간 안(+10%)", "약 " + r.min + "분 / 표 " + row.min + "분");
  });
  const get = d => rows.find(r => r.d === d) || {};
  ok(get("2026-12-09").done === info.total && info.total === 23, tag + " · 12/9에 외울 것 전부(블록 2(② ①) + 만능 작문 + 면접 답 18 + 인사·비상 문장 + 시험 날 말)", "누적 " + get("2026-12-09").done + "/" + info.total);
  const wn = await page.evaluate(() => { const A = window.__sakubun, S = A.S(); return {need: A.WNEED.length, got: A.WNEED.filter(id => S.w[id]).length, other: Object.keys(S.w).filter(id => A.WNEED.indexOf(id) < 0).length, key: A.KEYUN.map(t => t.id).join(",")}; });
  ok(wn.need >= 40 && wn.need <= 55 && wn.got === wn.need && wn.other === 0 && rows.slice(0, 2).every(r => r.hand > 0), tag + " · 한자 쓰기: 작문(만능 작문 · 주제별 첫 문장)에 나오는 낱말만, 두 회분 안에 전부 배움", JSON.stringify(wn) + " " + JSON.stringify(rows.map(r => r.hand)));
  ok(get("2026-12-10").wd === get("2026-12-09").wnew && get("2026-12-09").wnew + get("2026-12-10").wnew === wn.need, tag + " · 한자 쓰기 복습: 앞 회분에서 배운 낱말을 전부", JSON.stringify(rows.map(r => [r.wnew, r.wd])));
  ok(get("2026-12-09").essay === 1 && get("2026-12-10").essay === 1, tag + " · 만능 작문 쓰기 회분마다 1편", JSON.stringify(rows.map(r => r.essay)));
  const skipDone = await page.evaluate(sk => sk.filter(id => (window.__sakubun.S().u[id] || {}).st === "done"), info.skip);
  ok(info.skip.filter(id => /^t/.test(id)).length === 7 && info.skip.filter(id => /^b/.test(id)).join(",") === "b3,b4,b8,b6,b7,b5" && info.skip.filter(id => /^i/.test(id)).sort().join(",") === "i12,i17,i2,i25,i27,i28,i29,i3,i43" && info.skip.length === 22 && skipDone.length === 0, tag + " · 주제 글 7개 · 만능 작문에 안 들어가는 블록 6개 · 외우지 않는 면접 답 9개는 일정에 안 나옴", JSON.stringify([info.skip, skipDone]));
  ok(get("2026-12-09").ag === 1 && get("2026-12-09").mock === 1 && get("2026-12-09").un === 5 && get("2026-12-09").after.filter(t => t.t === "again").every(t => t.done), tag + " · 12/9 한 번 더(면접 답) + 예상 질문 전부 + 주제별 바꿔 쓰기 10 + 모의", JSON.stringify([get("2026-12-09").ag, get("2026-12-09").mock, get("2026-12-09").un]));
  ok(Object.keys(info.days).join(",") === "2026-12-09,2026-12-10" && get("2026-12-11").after.length === 0, tag + " · 18판: 회분은 둘(12/9 · 12/10 자리) — 그 뒤 날짜에는 시키는 것이 없음", JSON.stringify([Object.keys(info.days), (get("2026-12-11").after || []).length]));
  for (const d of ["2026-12-10"]) {
    const r = get(d);
    ok(r.b + r.t + r.i + r.e === 0 && r.mock === 1 && r.un === 5 && r.rev !== "-" && r.ag === 1 && r.after.filter(t => t.t === "again").every(t => t.done), tag + " · " + d.slice(5) + " 새 단원 없이 전체 복습 + 쓰기 + 예상 질문 전부 + 주제별 바꿔 쓰기 10 + 모의 + 한 번 더(면접 답)", JSON.stringify([r.b, r.i, r.e, r.rev, r.ag, r.un, r.mock]));
  }
  const lg = await page.evaluate(() => { const A = window.__sakubun, S = A.S(), D = A.D, Q = {}; D.qs.forEach(q => { Q[q.id] = q; });
    const tried = id => !!(S.q[id] && S.q[id].n), qs = c => c.ids.filter(id => Q[id].rel !== "var" && !Q[id].x);
    const cope = D.qch.filter(c => /처음 듣는/.test(c.ko)), one = D.qs.filter(q => q.a.filter(a => !(a.sa && a.sa.plain.length <= 9)).length > 2).map(q => q.id);
    return {un: S.log.un.map(x => x.t), und: S.log.un.map(x => x.d.slice(8)).join(""), essay: S.log.essay.map(x => x.t), proc: D.qch.filter(c => c.proc).every(c => qs(c).every(tried)), cope: cope.length === 1 && qs(cope[0]).every(tried), one: one,
      iv: D.units.filter(u => u.kind === "i").map(u => u.s.length).join("")}; });
  ok(lg.un.length === 10 && [0, 5].every(k => lg.un.slice(k, k + 5).join(",") === wn.key) && wn.key === "n34,n35,n36,n37,n38" && lg.essay.length === 2 && lg.essay.every(t => t === "t16"), tag + " · 주제별 바꿔 쓰기: 핵심 주제 10개를 두 회분 모두(나올 만한 순서), 쓰기 2편은 만능 작문", JSON.stringify(lg.un.slice(0, 12)) + " " + JSON.stringify(lg.essay));
  ok(lg.proc && lg.cope, tag + " · 예상 질문: 처음과 끝 · 막혔을 때 · 가벼운 말(토크 대응) · 처음 듣는 질문(대처)을 전부 해 봄", JSON.stringify([lg.proc, lg.cope]));
  ok(lg.one.length === 0 && /^[123]+$/.test(lg.iv) && lg.iv.replace(/1/g, "").length === 7 && lg.iv[0] === "3", tag + " · 한 질문에 답 하나(면접 답은 한 문장, 자기소개 · 장단점은 세 문장, 졸업 작품 · 왜 가방이 맞는지 · 왜 일본 · 가방 만든 적 · 끝까지는 두 문장)", JSON.stringify([lg.one, lg.iv]));
  ok(/시험 날/.test(get(info.exam).h1 || ""), tag + " · 12/12 홈이 시험 날 화면", get(info.exam).h1);
  ok(errs.length === 0, tag + " · 스크립트 오류 0", errs.slice(0, 3).join(" | "));
  if (show) { console.log("  " + tag); rows.forEach(r => console.log("   " + r.d.slice(5) + "  블록 " + r.b + " · 주제 " + r.t + " · 면접 " + r.i + " · 인사 " + r.e + " · 글자 " + r.w + " · 복습 " + r.rev + " · 질문 " + r.qs + "(누적 " + r.qTried + ") · 통째 " + r.essay + " · 처음 " + r.un + " · 모의 " + r.mock + " · 약 " + r.min + "분(표 " + ((info.days[r.d] || {}).min || "-") + "분) · 누적 " + r.done + "/" + info.total)); }
  await ctx.close();
  return rows;
}

async function testSlip(browser, url, name, skip, expect, show) {
  // 밀린 경우: skip 날짜를 통째로 빠뜨림 → 남은 날에 나눠 넣어 기한을 지키는지
  const {ctx, page, errs} = await newPage(browser, {width: 1180, height: 820}, url, START + "T10:00:00");
  const info = await page.evaluate(() => { const D = window.__sakubun.D; return {exam: D.exam, total: D.order.length, nb: D.units.filter(u => u.kind === "b").length}; });
  const rows = await runDays(page, dayList(START, info.exam, skip), 0.15, 3);
  const st = await page.evaluate(() => { const A = window.__sakubun, S = A.S(), D = A.D, U = {}; D.units.forEach(u => { U[u.id] = u; }); const day = k => D.order.filter(id => U[id].kind === k).map(id => (S.u[id] || {}).done || "9999").sort().pop(); return {b: day("b"), all: ["b", "t", "i", "e"].map(day).sort().pop()}; });
  ok(rows.every(r => r.after.every(t => t.done || t.off)), name + " · 한 날은 그날 할 것이 전부 끝남");
  ok(st.b <= expect.blocks, name + " · 블록 3개(② ① ⑤)가 " + expect.blocks.slice(5) + "까지", "끝난 날 " + st.b);
  ok(st.all <= expect.all, name + " · 전 단위 1회가 " + expect.all.slice(5) + "까지", "끝난 날 " + st.all);
  ok(errs.length === 0, name + " · 스크립트 오류 0", errs.slice(0, 3).join(" | "));
  if (show) { console.log("  " + name + " (빠뜨린 날 " + skip.map(x => x.slice(5)).join(", ") + ")"); rows.forEach(r => console.log("   " + r.d.slice(5) + "  블록 " + r.b + " · 주제 " + r.t + " · 면접 " + r.i + " · 인사 " + r.e + " · 글자 " + r.w + " · 통째 " + r.essay + " · 모의 " + r.mock + " · 약 " + r.min + "분 · 누적 " + r.done + "/" + info.total)); }
  await ctx.close();
}

async function testResume(browser, url) {
  const {ctx, page, errs} = await newPage(browser, {width: 1180, height: 820}, url, START + "T10:00:00");
  // 첫 판(블록 ①) 도중에 새로고침 → 같은 자리
  await page.click('main [data-act="next"]');
  await page.click('[data-act="pass"]');
  const w0 = await page.evaluate(() => { const S = window.__sakubun.S(); return JSON.stringify([S.sess.pos, S.sess.steps[S.sess.pos]]); });
  await page.reload({waitUntil: "load"});
  const w1 = await page.evaluate(() => { const S = window.__sakubun.S(); return JSON.stringify([S.sess.pos, S.sess.steps[S.sess.pos]]); });
  ok(w0 === w1, "첫 판 도중 새로고침 뒤 같은 자리·같은 단계", w0 + " vs " + w1);
  await page.goto(url, {waitUntil: "load"});
  await page.evaluate(solverSrc(), {wrong: 0, seed: 1, maxSessions: 1});
  await page.click('main [data-act="next"]');
  // 몇 단계 진행
  for (let i = 0; i < 6; i++) {
    const t = await page.evaluate(() => { const S = window.__sakubun.S(); return S.sess.steps[S.sess.pos].t; });
    if (t === "view") await page.click('[data-act="pass"]');
    else if (t === "hw") { while (await page.$('[data-act="hw-next"]')) await page.click('[data-act="hw-next"]'); await page.click('[data-act="ok"]'); }
    else if (t === "cloze") { await page.click('.opt[data-i="0"]'); await page.click('.bar [data-act="next"]'); }
    else break;
  }
  // 빈칸 문제에서 답만 고르고(다음 누르기 전) 새로고침
  let t = await page.evaluate(() => { const S = window.__sakubun.S(); return S.sess.steps[S.sess.pos].t; });
  if (t === "cloze") await page.click('.opt[data-i="1"]');
  const before = await page.evaluate(() => { const S = window.__sakubun.S(); return {pos: S.sess.pos, st: JSON.stringify(S.sess.steps[S.sess.pos]), html: document.querySelector("main").innerHTML.length}; });
  await page.reload({waitUntil: "load"});
  const after = await page.evaluate(() => { const S = window.__sakubun.S(); return {hash: location.hash, pos: S.sess.pos, st: JSON.stringify(S.sess.steps[S.sess.pos]), html: document.querySelector("main").innerHTML.length, picked: !!document.querySelector(".opt.bad")}; });
  ok(after.hash === "#/run" && after.pos === before.pos && after.st === before.st, "새로고침 뒤 같은 문제·같은 상태", JSON.stringify([before.pos, after.pos]));
  if (t === "cloze") ok(after.picked, "새로고침 뒤 고른 답이 그대로 보임");
  // 탭을 닫았다 다시 열기(홈으로) → '이어서 하기'
  await page.goto(url, {waitUntil: "load"});
  const resume = await page.$('[data-act="resume"]');
  ok(!!resume, "홈에 '이어서 하기'가 보임");
  await resume.click();
  const pos2 = await page.evaluate(() => window.__sakubun.S().sess.pos);
  ok(pos2 === before.pos, "이어서 하기 → 같은 자리", pos2 + " vs " + before.pos);
  // 진도 코드 내보내기 → 새 브라우저에 가져오기
  await page.goto(url + "#/set", {waitUntil: "load"}); await page.waitForTimeout(150);
  await page.click('[data-act="exp"]');
  const code = await page.$eval("#code", el => el.value);
  const stateA = await page.evaluate(() => localStorage.getItem("sakubun-v6"));
  const b = await newPage(browser, {width: 820, height: 1180}, url + "#/set", START + "T10:00:00");
  await b.page.click('[data-act="imp"]');
  await b.page.fill("#code", code);
  await b.page.click('[data-act="imp"]');
  await b.page.waitForFunction(() => location.hash === "#/" || location.hash === "");
  const stateB = await b.page.evaluate(() => localStorage.getItem("sakubun-v6"));
  const dI = [...stateA].findIndex((c, i) => c !== stateB[i]);
  ok(stateA === stateB, "진도 코드로 옮긴 기록이 같음", dI < 0 ? "" : stateA.slice(Math.max(0, dI - 60), dI + 60) + " ‖ " + stateB.slice(Math.max(0, dI - 60), dI + 60));
  ok(!!(await b.page.$('[data-act="resume"]')), "옮긴 브라우저에서도 '이어서 하기'");
  // 후리가나 끄기 → 유지
  await b.page.click('[data-act="furi"]');
  await b.page.reload({waitUntil: "load"});
  ok(await b.page.evaluate(() => document.body.classList.contains("nofuri")), "후리가나 끄기가 새로고침 뒤에도 유지");
  // 초기화
  await b.page.goto(url + "#/set", {waitUntil: "load"}); await b.page.waitForTimeout(150);
  await b.page.click('[data-act="reset"]'); await b.page.click('[data-act="reset"]');
  ok(await b.page.evaluate(() => { const S = window.__sakubun.S(); return !S.sess && !Object.keys(S.u).length && !Object.keys(S.w).length; }), "초기화하면 처음 상태");
  ok(errs.length === 0 && b.errs.length === 0, "이어서 하기·옮기기 · 스크립트 오류 0", errs.concat(b.errs).slice(0, 3).join(" | "));
  await b.ctx.close(); await ctx.close();
}

async function testQ(browser, url, lateState) {
  const {ctx, page, errs} = await newPage(browser, {width: 1180, height: 820}, url + "#/q", LATE + "T10:00:00", lateState);
  const info = await page.evaluate(() => { const A = window.__sakubun, D = A.D;
    const heads = [...document.querySelectorAll(".chain")].map(c => { const a = c.querySelector(".qc"); return a ? a.getAttribute("href").slice(4) : ""; });
    return {n: D.qs.filter(q => q.rel !== "var" && !q.x).length, all: D.qs.length, cells: document.querySelectorAll(".qc").length,
      x: D.qs.filter(q => q.x).length, xbad: D.qs.filter(q => q.x && (q.rel !== "fu" || D.qch.some(c => c.main === q.id) || D.qs.some(k => k.par === q.id))).length,
      xrows: [...document.querySelectorAll(".chain .qlist .ts")].filter(e => /뺀 질문/.test(e.textContent)).length,
      talk: D.qch.filter(c => c.talk).map(c => c.ids.length + ":" + c.proc + ":" + c.cat).join(","), rules: [...document.querySelectorAll(".chain")].filter(c => c.querySelector("ul.plan3")).length,
      pool: A.QGRP.map(g => g.id + A.qDayPool(g).length).join(" "), poolx: A.QGRP.reduce((a, g) => a + A.qDayPool(g).filter(q => q.x).length, 0),
      tpool: A.qDayPool(A.QGRP[1]).map(q => q.ch).filter((c, i, a) => a.indexOf(c) === i).length, lede: document.querySelector("main .lede").textContent, chains: document.querySelectorAll(".chain").length, nch: D.qch.length, tried: A.qTried(),
      heads: heads, mains: D.qch.map(c => c.main), cats: D.qch.map(c => c.cat).join(""), secs: document.querySelectorAll("main > .sec-h").length, low: D.qs.filter(q => q.low).length,
      orphan: D.qs.filter(q => q.par && !D.qs.some(p => p.id === q.par)).length}; });
  ok(info.cells === info.n && info.n >= 60 && info.n <= 120, "예상 질문 전체 · 질문 칸 수 = 세는 질문 수(바꿔 묻는 말은 빼고)", info.cells + "/" + info.n + " (전체 " + info.all + ")");
  ok(info.chains === info.nch && info.nch >= 15, "예상 질문 전체 · 묶음마다 한 덩이", info.chains + "/" + info.nch);
  ok(JSON.stringify(info.heads) === JSON.stringify(info.mains), "예상 질문 전체 · 묶음의 첫 칸은 큰 질문");
  ok(/^A+B+C+D+$/.test(info.cats) && info.secs === 4, "예상 질문 전체 · 나올 확률이 높은 등급부터(A → B → C → D)", info.cats + " / " + info.secs);
  ok(info.low === 0 && info.orphan === 0, "예상 질문 · 뺀 질문이 남아 있지 않고, 꼬리 질문은 모두 앞 질문이 있음", info.low + "/" + info.orphan);
  // 15판: 연습하는 질문을 줄임(뺀 질문은 글로 보기에서 읽기만) + 가벼운 말에 반응하기(토크 대응)
  ok(info.x >= 45 && info.x <= 60 && info.xbad === 0 && info.n >= 75 && info.n <= 90, "15판 · 연습에서 뺀 질문 " + info.x + "개(전부 꼬리 질문 · 매달린 질문 없음) → 세는 질문 " + info.n + "개", info.x + "/" + info.xbad + "/" + info.n);
  ok(info.xrows === info.x && new RegExp("뺀 질문 " + info.x + "개").test(info.lede), "15판 · 뺀 질문은 묶음의 '질문을 글로 보기'에 '뺀 질문 · 읽기만'으로 남음", info.xrows + " · " + info.lede.slice(-80));
  ok(info.talk === "12:1:D" && info.rules === 1, "15판 · '가벼운 말에 반응하기' 묶음 12개(맨 끝 · 절차 묶음) — 묶음에 반응하는 틀이 보임", info.talk + " / " + info.rules);
  ok(/^a\d+ t19 b\d+$/.test(info.pool) && info.poolx === 0 && info.tpool === 2, "15판 · 날마다 하는 질문 = 꼭 / 토크 대응·막혔을 때(19) / 그 밖 — 뺀 질문은 안 나옴", info.pool + " · x " + info.poolx);
  // 묶음 하나를 이어서 연습: 큰 질문 → 꼬리 질문 순서 그대로
  await page.click('.chain:nth-of-type(2) [data-act="ch-go"]');
  const chs = await page.evaluate(() => { const A = window.__sakubun, S = A.S(), c = A.D.qch[1]; const want = c.ids.filter(id => { const q = A.D.qs.find(q => q.id === id); return q.rel !== "var" && !q.x; });
    return {kind: S.sess && S.sess.kind, got: S.sess ? S.sess.steps.filter(s => s.t === "qa").map(s => s.q) : [], want: want}; });
  ok(chs.kind === "qs" && JSON.stringify(chs.got) === JSON.stringify(chs.want) && chs.want.length >= 3, "묶음 이어서 연습 · 큰 질문 → 이어지는 꼬리 질문 순서로 나옴", JSON.stringify(chs.got));
  await page.evaluate(() => { const S = window.__sakubun.S(); S.sess = null; localStorage.setItem("sakubun-v6", JSON.stringify(S)); window.__sakubun.reload(); });
  // 면접 모의: 큰 질문 뒤에 그 묶음의 꼬리 질문이 이어짐
  const mk = await page.evaluate(() => { const A = window.__sakubun, Q = {}, TK = {}; A.D.qs.forEach(q => Q[q.id] = q); A.D.qch.forEach(c => { if (c.talk) TK[c.k] = 1; }); const out = [];
    for (let i = 0; i < 30; i++) { const seq = A.mockSeq(); if (!seq) { out.push({n: 0}); continue; }
      let fu = 0, bad = 0, cur = null, talk = 0, tpos = -1, x = 0;
      seq.forEach((id, k) => { const q = Q[id]; if (q.x) x++; if (TK[q.ch]) { talk++; tpos = k; return; }   // 15판: 가벼운 말(토크 대응)은 묶음 사이에 하나
        if (q.rel === "fu") { fu++; if (k === seq.length - 1 && /質問はありますか/.test(q.plain)) fu--; else if (q.ch !== cur) bad++; } else cur = q.ch; });
      out.push({n: seq.length, fu: fu, bad: bad, talk: talk, tpos: tpos, x: x, tnext: tpos > 0 && tpos < seq.length - 1 ? Q[seq[tpos + 1]].rel || "main" : "-", last: /質問はありますか/.test(Q[seq[seq.length - 1]].plain), dup: new Set(seq).size !== seq.length}); }
    return out; });
  const mkOk = m => m.n >= 5 && m.n <= 10 && m.fu >= 0 && m.bad === 0 && m.last && !m.dup && m.talk === 1 && m.x === 0 && m.tpos >= 1 && m.tnext !== "fu";
  ok(mk.every(mkOk), "면접 모의 · 큰 질문 3개 + (있으면) 이어지는 질문 + 가벼운 말 하나(묶음 사이), 마지막은 '질문 있습니까' · 뺀 질문 없음 (30번 뽑아 봄)", JSON.stringify(mk.filter(m => !mkOk(m)).slice(0, 3)));
  // 15판: 뺀 질문은 열어 볼 수는 있지만 세지 않음 · 토크 대응 한 판
  const xid = await page.evaluate(() => window.__sakubun.D.qs.filter(q => q.x)[0].id);
  await page.goto(url + "#/q/" + xid, {waitUntil: "load"}); await page.waitForFunction(() => !!document.querySelector('[data-act="qv-show"]'), null, {timeout: 8000}).catch(() => {});
  const xv = await page.evaluate(() => ({chip: document.querySelector("header.top .dchip").textContent, tag: /연습에서 뺀 질문/.test(document.querySelector("main .eyebrow").textContent), t0: window.__sakubun.qTried()}));
  await page.click('[data-act="qv-show"]'); await page.click('[data-act="qv-ok"]');
  const xa = await page.evaluate(id => { const A = window.__sakubun; return {t1: A.qTried(), rec: !!A.S().q[id], hash: location.hash}; }, xid);
  ok(xv.chip === "뺀 질문" && xv.tag && xa.t1 === xv.t0 && xa.rec, "15판 · 뺀 질문 화면: '뺀 질문' 표시 · 답했음을 눌러도 해 본 수에는 안 들어감", JSON.stringify([xv, xa]));
  await page.evaluate(() => { const S = window.__sakubun.S(); S.sess = null; localStorage.setItem("sakubun-v6", JSON.stringify(S)); window.__sakubun.reload(); });
  await page.goto(url + "#/free", {waitUntil: "load"}); await page.waitForFunction(() => !!document.querySelector('[data-act="fr"][data-k="qt"]'), null, {timeout: 8000}).catch(() => {});
  await page.click('[data-act="fr"][data-k="qt"]');
  const tk = await page.evaluate(() => { const A = window.__sakubun, S = A.S(), ids = S.sess ? S.sess.steps.filter(s => s.t === "qa").map(s => s.q) : [];
    return {n: ids.length, first: ids[0], last: ids[ids.length - 1], inst: (document.querySelector("main .inst") || {}).textContent || "", box: !!document.querySelector("main details ul.plan3"), ruby: document.querySelectorAll("main details ul.plan3 ruby").length}; });
  ok(tk.n === 19 && tk.first === "D21" && tk.last === "D39" && tk.box && tk.ruby >= 5, "15판 · 자유 연습 '토크 대응 · 막혔을 때' 19개(막혔을 때 7 → 가벼운 말 12) · 답 보기 전에 '반응하는 틀'을 펼 수 있음(읽기 붙음)", JSON.stringify(tk));
  await page.evaluate(() => { const S = window.__sakubun.S(); S.sess.pos = S.sess.steps.findIndex(s => s.q === "D28"); localStorage.setItem("sakubun-v6", JSON.stringify(S)); window.__sakubun.reload(); });
  await page.goto(url + "#/run", {waitUntil: "load"}); await page.waitForFunction(() => !!document.querySelector('[data-act="qa-show"]'), null, {timeout: 8000}).catch(() => {});
  const t1 = await page.evaluate(() => ({inst: document.querySelector("main .inst").textContent, play: document.querySelector("main .qbox").textContent}));
  await page.click('[data-act="qa-show"]');
  const t2 = await page.evaluate(() => ({ans: [...document.querySelectorAll("main .sent")].map(e => { const c = e.cloneNode(true); c.querySelectorAll("rt").forEach(r => r.remove()); return c.textContent; }).join("|"), hint: (document.querySelector("main .hint") || {}).textContent || ""}));
  ok(/한마디로 반응/.test(t1.inst) && /말 듣기/.test(t1.play) && /はい、そうです。/.test(t2.ans) && /확인/.test(t2.hint), "15판 · 가벼운 말 한 칸: '한마디로 반응' 안내 → 답은 한마디(はい、そうです。) + 어떤 말인지 메모", JSON.stringify([t1, t2]).slice(0, 300));
  await page.evaluate(() => { const S = window.__sakubun.S(); S.sess = null; localStorage.setItem("sakubun-v6", JSON.stringify(S)); window.__sakubun.reload(); });
  await page.goto(url + "#/q", {waitUntil: "load"}); await page.waitForTimeout(150); await page.waitForSelector(".chain .qc");   // 주소 끝(#)만 바뀌는 이동은 화면이 바뀔 때까지 기다림
  // 질문 하나: 듣기 → 답 보기 → 답했음 → 다음 안 해 본 질문으로
  const first = await page.evaluate(() => { const A = window.__sakubun, S = A.S(); return A.D.qs.filter(q => q.rel !== "var" && !q.x && !(S.q[q.id] && S.q[q.id].n))[0].id; });
  await page.click('.qc[href="#/q/' + first + '"]');
  ok(await page.evaluate(() => !!document.querySelector('[data-act="qv-show"]') && !document.querySelector(".sent")), "질문 하나 · 처음에는 답이 가려져 있음");
  await page.click('[data-act="qv-show"]');
  ok(await page.evaluate(() => document.querySelectorAll(".sent").length > 0 && !!document.querySelector('[data-act="qv-ok"]')), "질문 하나 · 답 보기 → 연결된 답 문장이 나옴");
  await page.click('[data-act="qv-ok"]');
  const after = await page.evaluate(id => { const A = window.__sakubun, S = A.S(); return {rec: S.q[id], hash: location.hash, tried: A.qTried()}; }, first);
  ok(after.rec && after.rec.n === 1 && after.rec.ok === 1 && after.tried === info.tried + 1, "질문 하나 · 답했음 → 기록되고 해 본 수가 늘어남", JSON.stringify(after));
  ok(/^#\/q\/[A-D]\d\d$/.test(after.hash) && after.hash !== "#/q/" + first, "질문 하나 · 다음 안 해 본 질문으로 넘어감", after.hash);
  await page.click('[data-act="qv-show"]'); await page.click('[data-act="qv-ng"]');
  const ng = await page.evaluate(() => { const S = window.__sakubun.S(); return Object.keys(S.q).filter(k => S.q[k].ok === 0).length; });
  ok(ng >= 1, "질문 하나 · 막혔음 → 막힌 질문으로 기록", String(ng));
  await page.goto(url + "#/q", {waitUntil: "load"}); await page.waitForTimeout(150); await page.waitForSelector(".chain .qc");   // 주소 끝(#)만 바뀌는 이동은 화면이 바뀔 때까지 기다림
  ok(await page.evaluate(() => document.querySelectorAll(".qc.ok").length >= 1 && document.querySelectorAll(".qc.ng").length >= 1), "예상 질문 전체 · 칸에 답했음·막혔음이 표시됨");
  // 안 해 본 질문 10개 → 한 판
  await page.click('[data-act="qs-go"][data-k="new"]');
  const sess = await page.evaluate(() => { const S = window.__sakubun.S(); return S.sess ? {kind: S.sess.kind, n: S.sess.steps.length - 1, t: S.sess.steps[0].t} : null; });
  ok(sess && sess.kind === "qs" && sess.n === 10 && sess.t === "qa", "안 해 본 질문 10개 → 예상 질문 한 판", JSON.stringify(sess));
  await page.evaluate(() => { const S = window.__sakubun.S(); S.sess = null; localStorage.setItem("sakubun-v6", JSON.stringify(S)); window.__sakubun.reload(); });
  // 질문 목소리 설정
  const getVoice = () => page.evaluate(() => { const A = window.__sakubun, q = A.D.qs[0]; return {btn: document.querySelector('.qbox [data-act="play"]').dataset.au, k: q.auk, n: q.au}; });
  await page.goto(url + "#/q/A01", {waitUntil: "load"}); await page.waitForTimeout(150); await page.waitForSelector('.qbox [data-act="play"]');
  const v0 = await getVoice();
  ok(v0.btn === v0.k && v0.k !== v0.n, "질문 목소리 기본은 게이타", JSON.stringify(v0));
  await page.goto(url + "#/set", {waitUntil: "load"}); await page.waitForTimeout(150);
  await page.click('[data-act="set-qv"][data-v="n"]');
  await page.goto(url + "#/q/A01", {waitUntil: "load"}); await page.waitForTimeout(150); await page.waitForSelector('.qbox [data-act="play"]');
  const voice = await getVoice();
  ok(voice.btn === voice.n, "질문 목소리를 나나미로 바꾸면 질문 음성이 바뀜", JSON.stringify(voice));
  // 사실 확인
  await page.goto(url + "#/fact", {waitUntil: "load"}); await page.waitForTimeout(150);
  const fx = await page.evaluate(() => document.querySelectorAll(".fx").length);
  ok(fx > 0, "사실 확인 · 확인이 필요한 문장이 나옴", String(fx));
  await page.click(".fx"); await page.click('[data-act="fx-copy"]');
  const out = await page.$eval("#fxout", el => el.value);
  ok(/다른 것 1개/.test(out) && /\[.+\]/.test(out), "사실 확인 · 표시한 것만 글로 뽑힘", out.slice(0, 80));
  await page.goto(url + "#/log", {waitUntil: "load"}); await page.waitForTimeout(150);
  ok(await page.evaluate(() => /기록/.test(document.querySelector("h1").textContent) && document.querySelectorAll(".rowl").length >= 8), "기록 화면이 열림");
  // 낱말: 풀이가 있는 문장은 풀이 안의 '단어' 칸(단어장 표시 포함)으로 합침. 풀이가 없는 문장에만 옛 단어장 칩
  await page.goto(url + "#/u/b1", {waitUntil: "load"}); await page.waitForTimeout(150);
  const wl = await page.evaluate(() => { const d = document.querySelector("details.glx"); if (d) d.open = true; return {n: document.querySelectorAll(".gl-w li").length, m: document.querySelectorAll(".gl-w .gl-m").length}; });
  ok(wl.n > 0 && wl.m > 0, "문장 풀이에 단어 칸(단어장 표시)이 나옴", JSON.stringify(wl));
  const chip = await page.$(".vc");
  if (chip) { await chip.click(); ok(await page.evaluate(() => (document.querySelector(".vd").textContent || "").length > 3), "단어장 낱말을 누르면 읽기와 뜻이 나옴"); }
  ok(errs.length === 0, "예상 질문·사실 확인·기록 · 스크립트 오류 0", errs.slice(0, 3).join(" | "));
  await ctx.close();
}

async function testLayout(browser, name, url, lateState) {
  fs.mkdirSync(SHOTS, {recursive: true});
  const sizes = [["ipad-land", 1180, 820], ["ipad-port", 820, 1180], ["ipad-old-land", 1024, 768], ["ipad-old-port", 768, 1024], ["phone", 390, 844]];
  for (const [label, w, h] of sizes) {
    // (1) 1일차 전체를 자동 풀이하며 화면마다 넘침 검사
    const p0 = await newPage(browser, {width: w, height: h}, url, "2026-11-24T10:00:00");
    ok(await p0.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + " " + label + " · 시작 전 홈 가로 넘침 없음");
    await p0.ctx.close();
    const a = await newPage(browser, {width: w, height: h}, url, START + "T10:00:00");
    const log = await a.page.evaluate(solverSrc(), {wrong: 0.2, seed: 5, checkBar: true});
    ok(log.overflow.length === 0, name + " " + label + " · 1일차 화면 가로 넘침 없음", [...new Set(log.overflow)].join(","));
    ok(log.barHidden.length === 0, name + " " + label + " · 아래 버튼이 화면 안에 있음", [...new Set(log.barHidden)].join(","));
    for (const r of ["#/list", "#/words", "#/plan", "#/free", "#/exam", "#/set", "#/u/b1", "#/u/t1", "#/u/t16", "#/u/i1", "#/w/w001", "#/q", "#/q/A01", "#/fact", "#/log"]) {
      await a.page.goto(url + r, {waitUntil: "load"});
      const over = await a.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      ok(!over, name + " " + label + " · " + r + " 가로 넘침 없음");
    }
    ok(a.errs.length === 0, name + " " + label + " · 스크립트 오류 0", a.errs.slice(0, 3).join(" | "));
    await a.ctx.close();
    // (2) 뒤쪽 날짜(통째 쓰기·모의·조립이 있는 날)도 같은 검사
    if (lateState) {
      const b = await newPage(browser, {width: w, height: h}, url, LATE + "T10:00:00", lateState);
      const lg = await b.page.evaluate(solverSrc(), {wrong: 0.2, seed: 9, checkBar: true});
      ok(lg.overflow.length === 0, name + " " + label + " · 12/10 화면 가로 넘침 없음", [...new Set(lg.overflow)].join(","));
      ok(lg.barHidden.length === 0, name + " " + label + " · 12/10 아래 버튼이 화면 안에 있음", [...new Set(lg.barHidden)].join(","));
      ok(["essay", "mockq", "mockend", "qa", "unseen"].every(k => lg.kinds[k] > 0), name + " " + label + " · 12/10에 통째 쓰기·모의·예상 질문·작문 변형 화면이 나옴", JSON.stringify(lg.kinds));
      ok(b.errs.length === 0, name + " " + label + " · 12/10 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
      await b.ctx.close();
    }
  }
}

async function testBack(browser, name, url, lateState) {
  // (1) 화면 뒤로: 지나온 화면으로, 보던 자리(스크롤)까지
  const a = await newPage(browser, {width: 820, height: 1180}, url, START + "T10:00:00");
  const P = a.page;
  const H = pg => pg.evaluate(() => location.hash || "#/");
  const L = pg => pg.evaluate(() => { const b = document.querySelector('header.top [data-act="back"]'); return b ? b.textContent + (document.querySelector('header.top a.tbtn[href="#/"]') ? "+홈" : "") : null; });
  const back = pg => pg.click('header.top [data-act="back"]');
  await P.click('nav.links a[href="#/q"]');
  ok(await H(P) === "#/q" && await L(P) === "← 홈", name + " 뒤로 · 홈에서 연 화면은 '← 홈'", await L(P));
  const pick = await P.evaluate(() => {   // 목록 아래쪽에서, 외운 문장으로 답하는 질문(답 아래에 '외우는 곳' 고리가 생김)
    const D = window.__sakubun.D, byId = {}; (D.qs || []).forEach(q => { byId[q.id] = q; });
    const ls = [...document.querySelectorAll('main a.qc[href^="#/q/"]')], from = Math.floor(ls.length * 0.6);
    const el = ls.slice(from).find(x => { const q = byId[x.getAttribute("href").slice(4)]; return q && (q.a || []).some(t => t.s && t.s.length); }) || ls[from];
    el.scrollIntoView({block: "center"}); return {h: el.getAttribute("href"), y: Math.round(window.scrollY)};
  });
  await P.click('main a.qc[href="' + pick.h + '"]');
  ok(await H(P) === pick.h && await L(P) === "← 뒤로+홈", name + " 뒤로 · 질문 화면은 '← 뒤로'와 '홈'", await L(P));
  if (await P.$('[data-act="qv-show"]')) await P.click('[data-act="qv-show"]');
  const ul = await P.$('main a[href^="#/u/"]');
  ok(!!ul, name + " 뒤로 · 질문 화면에 '외우는 곳' 고리가 있음(시험용)");
  if (ul) {
    const uh = await ul.getAttribute("href"); await ul.click();
    ok(await H(P) === uh && await L(P) === "← 뒤로+홈", name + " 뒤로 · 질문 → 외우는 곳", await H(P));
    await back(P); ok(await H(P) === pick.h, name + " 뒤로 · 외우는 곳에서 뒤로 → 보던 질문", await H(P));
  }
  await back(P);
  const y = await P.evaluate(() => Math.round(window.scrollY));
  ok(await H(P) === "#/q" && Math.abs(y - pick.y) <= 60, name + " 뒤로 · 질문 전체로 돌아오면 보던 자리", y + " vs " + pick.y);
  await back(P); ok(await H(P) === "#/", name + " 뒤로 · 질문 전체에서 뒤로 → 홈", await H(P));
  // 브라우저의 뒤로와 섞어 써도 맞음
  await P.click('nav.links a[href="#/q"]'); await P.click('main a.qc[href="' + pick.h + '"]');
  await P.goBack(); await P.waitForFunction(() => location.hash === "#/q");
  ok(await L(P) === "← 홈", name + " 뒤로 · 브라우저 뒤로 뒤에도 '← 홈'", await L(P));
  await back(P); ok(await H(P) === "#/", name + " 뒤로 · 브라우저 뒤로 → 앱 뒤로 → 홈", await H(P));
  // 목록 → 문장 화면 → 뒤로 → 목록 → 뒤로 → 홈, 새로고침해도 지나온 화면이 남음
  await P.click('header.top a[href="#/list"]'); await P.click('main a[href="#/u/b2"]');
  await P.reload({waitUntil: "load"});
  ok(await H(P) === "#/u/b2" && await L(P) === "← 뒤로+홈", name + " 뒤로 · 새로고침 뒤에도 '← 뒤로'", await L(P));
  await back(P); ok(await H(P) === "#/list", name + " 뒤로 · 새로고침 뒤 뒤로 → 목록", await H(P));
  await back(P); ok(await H(P) === "#/", name + " 뒤로 · 목록에서 뒤로 → 홈", await H(P));
  ok(a.errs.length === 0, name + " 뒤로 · 스크립트 오류 0", a.errs.slice(0, 3).join(" | "));
  await a.ctx.close();
  // 주소로 바로 연 화면: 위 화면으로
  for (const [r, up] of [["#/u/b1", "#/list"], ["#/w/w001", "#/words"], ["#/q/A01", "#/q"], ["#/log", "#/"]]) {
    const b = await newPage(browser, {width: 820, height: 1180}, url + r, START + "T10:00:00");
    ok(await L(b.page) === (up === "#/" ? "← 홈" : "← 뒤로+홈"), name + " 뒤로 · " + r + "를 바로 열면 위 화면 쪽 버튼", await L(b.page));
    await back(b.page); ok(await H(b.page) === up, name + " 뒤로 · " + r + " → " + up, await H(b.page));
    if (up !== "#/") { await back(b.page); ok(await H(b.page) === "#/", name + " 뒤로 · " + up + " → 홈", await H(b.page)); }
    ok(b.errs.length === 0, name + " 뒤로 · " + r + " 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
    await b.ctx.close();
  }
  // (2) 앞 문제 다시 보기: 첫 문제에는 없음 · 새로고침하면 지금 문제 · 하루 내내 문제마다 다시 보기를 해도 기록이 그대로
  const c = await newPage(browser, {width: 1180, height: 820}, url, START + "T10:00:00");
  await c.page.click('main [data-act="next"]');
  ok(!(await c.page.$('header.top [data-act="rv-back"]')) && (await c.page.textContent('header.top [data-act="home"]')) === "← 홈", name + " 앞 문제 · 첫 문제에는 '← 홈'만");
  await c.page.click('[data-act="pass"]');
  ok(!!(await c.page.$('header.top [data-act="rv-back"]')) && (await c.page.textContent('header.top [data-act="home"]')) === "홈", name + " 앞 문제 · 둘째 문제부터 '← 앞 문제'와 '홈'");
  const p0 = await c.page.evaluate(() => window.__sakubun.S().sess.pos);
  await c.page.click('header.top [data-act="rv-back"]');
  ok(await c.page.$("main.rv") !== null, name + " 앞 문제 · 누르면 다시 보기");
  await c.page.reload({waitUntil: "load"});
  ok(await c.page.$("main.rv") === null && await c.page.evaluate(() => window.__sakubun.S().sess.pos) === p0, name + " 앞 문제 · 다시 보는 중에 새로고침하면 지금 문제", String(p0));
  ok(c.errs.length === 0, name + " 앞 문제 · 스크립트 오류 0", c.errs.slice(0, 3).join(" | "));
  await c.ctx.close();
  for (const [label, w, h, day, st] of [["12/9 아이패드", 820, 1180, START, null], ["12/9 폰", 390, 844, START, null], ["12/10 아이패드", 1180, 820, LATE, lateState]]) {
    if (day !== START && !st) continue;
    const d = await newPage(browser, {width: w, height: h}, url, day + "T10:00:00", st);
    const lg = await d.page.evaluate(solverSrc(), {wrong: 0.2, seed: 13, rv: 1, checkBar: true});
    ok(lg.rv.n > 30 && lg.rv.bad.length === 0, name + " 앞 문제 · " + label + " 문제마다 다시 보기 " + lg.rv.n + "번 · 기록·자리 그대로", lg.rv.bad.slice(0, 4).join(" | "));
    ok(lg.overflow.length === 0, name + " 앞 문제 · " + label + " 가로 넘침 없음", [...new Set(lg.overflow)].join(","));
    const need = ["view", "hw", "cloze", "order", "recall", "speak", "pick", "essay", "mockq", "mockend", "qa", "unseen"].filter(k => lg.kinds[k] > 0);
    console.log("   · " + label + " 다시 보기 " + lg.rv.n + "번 " + JSON.stringify(lg.rv.kinds));
    ok(need.length >= (day === START ? 4 : 7) && need.every(k => lg.rv.kinds[k] > 0), name + " 앞 문제 · " + label + " 나온 문제 종류를 모두 다시 봄", JSON.stringify(lg.rv.kinds));
    ok(d.errs.length === 0, name + " 앞 문제 · " + label + " 스크립트 오류 0", d.errs.slice(0, 3).join(" | "));
    await d.ctx.close();
  }
}

async function testSeven(browser, name, url) {
  // (1) 면접 카드: 질문 → 답 보기 → 다음/앞, 범위·순서, 새로고침해도 자리 그대로, 진도는 안 바뀜, 아이폰·아이패드 넘침 없음
  for (const [label, w, h] of [["아이폰", 390, 844], ["아이패드", 820, 1180]]) {
    const a = await newPage(browser, {width: w, height: h}, url, START + "T10:00:00");
    const P = a.page, st0 = await P.evaluate(() => localStorage.getItem("sakubun-v6"));
    await P.click('main a[href="#/cards"]');
    const info = await P.evaluate(() => { const D = window.__sakubun.D, qm = D.qs.filter(q => q.rel !== "var" && !q.x); return {ab: qm.filter(q => q.cat === "A" || q.cat === "B").length, all: qm.length}; });
    const chip = () => P.textContent("header.top .dchip");
    ok(await P.evaluate(() => location.hash) === "#/cards" && (await chip()) === "1 / " + info.ab, name + " 카드 " + label + " · 홈에서 한 번에 열림, 자주 나오는 것 " + info.ab + "개", await chip());
    ok(!(await P.$("main .sent")) && !!(await P.$('main .cover[data-act="cv-show"]')), name + " 카드 " + label + " · 처음엔 답이 가려져 있음");
    await P.click('main .cover[data-act="cv-show"]');
    ok(!!(await P.$("main .sent, main .jmid")) && !!(await P.$('.bar [data-act="cv-next"]')), name + " 카드 " + label + " · 누르면 답이 보이고 '다음'");
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + " 카드 " + label + " · 가로 넘침 없음");
    await P.click('.bar [data-act="cv-next"]'); await P.click('.bar [data-act="cv-show"]'); await P.click('.bar [data-act="cv-next"]');
    ok((await chip()) === "3 / " + info.ab && !(await P.$("main .sent")), name + " 카드 " + label + " · 다음 카드는 다시 답이 가려짐", await chip());
    await P.click('.bar [data-act="cv-prev"]');
    ok((await chip()) === "2 / " + info.ab, name + " 카드 " + label + " · 앞 카드로", await chip());
    await P.reload({waitUntil: "load"});
    ok((await chip()) === "2 / " + info.ab, name + " 카드 " + label + " · 새로고침해도 보던 카드", await chip());
    await P.click('[data-act="cv-f"][data-v="all"]');
    ok((await chip()) === "1 / " + info.all, name + " 카드 " + label + " · '전체'는 " + info.all + "개", await chip());
    const firstSeq = await P.textContent("main .qbox .kr");
    await P.click('[data-act="cv-o"][data-v="mix"]');
    const seen = new Set([await P.textContent("main .qbox .kr")]);
    for (let i = 0; i < 4; i++) { await P.click('.bar [data-act="cv-next"]'); seen.add(await P.textContent("main .qbox .kr")); }
    ok(seen.size === 5, name + " 카드 " + label + " · 섞기에서도 카드가 겹치지 않고 넘어감", [...seen].length + " · 첫 카드 " + firstSeq.slice(0, 12));
    for (let i = 0; i < info.all + 2; i++) await P.click('.bar [data-act="cv-next"]');
    ok(/^\d+ \/ /.test(await chip()), name + " 카드 " + label + " · 끝까지 넘겨도 처음으로 돌아감", await chip());
    ok(await P.evaluate(() => localStorage.getItem("sakubun-v6")) === st0, name + " 카드 " + label + " · 진도 기록은 그대로");
    ok(a.errs.length === 0, name + " 카드 " + label + " · 스크립트 오류 0", a.errs.slice(0, 3).join(" | "));
    await a.ctx.close();
  }
  // (2) 오늘 할 것을 눌러서 바로 시작 · 하던 것이 있으면 한 번 더 눌러야 바꿈
  const b = await newPage(browser, {width: 820, height: 1180}, url, START + "T10:00:00");
  const B2 = b.page;
  const t3 = await B2.evaluate(() => { const A = window.__sakubun, T = A.tasks(A.today()); return {id: T[2].id, title: T[2].title, n: T.length, can: T.filter(t => !t.done && !t.off).length, go: document.querySelectorAll('.tasks li.go[data-act="task"]').length}; });
  ok(t3.go === t3.can && t3.can >= t3.n - 6, name + " 오늘 할 것 · 할 수 있는 항목은 눌러서 시작(잠긴 것 빼고)", t3.go + "/" + t3.n);
  await B2.click('.tasks li[data-act="task"][data-i="2"]');
  ok(await B2.evaluate(() => location.hash) === "#/run" && await B2.evaluate(() => window.__sakubun.S().sess.id) === t3.id, name + " 오늘 할 것 · 셋째 항목을 누르면 그것부터", t3.title);
  await B2.click('header.top [data-act="home"]');
  await B2.click('.tasks li[data-act="task"][data-i="1"]');
  ok(await B2.evaluate(() => location.hash || "#/") === "#/" && await B2.evaluate(() => window.__sakubun.S().sess.id) === t3.id, name + " 오늘 할 것 · 하던 것이 있으면 한 번 눌러서는 안 바뀜");
  await B2.click('.tasks li[data-act="task"][data-i="1"]');
  const id1 = await B2.evaluate(() => { const A = window.__sakubun; return A.tasks(A.today())[1].id; });
  ok(await B2.evaluate(() => location.hash) === "#/run" && await B2.evaluate(() => window.__sakubun.S().sess.id) === id1, name + " 오늘 할 것 · 한 번 더 누르면 바꿈", id1);
  // (3) 단원 화면: 맨 위에 '연습하기' · 목록에 일정에서 뺀 주제
  // 17판: 일정에서 뺀 블록(⑥)의 화면 — '외우지 않아도 돼요' 안내 + '그래도 연습하기'(눌러서 연습할 수 있음)
  await B2.goto(url + "#/u/b6", {waitUntil: "load"});
  await B2.waitForFunction(() => location.hash === "#/u/b6" && !!document.querySelector('main [data-act="free"]') && !!document.querySelector("main .sent"), null, {timeout: 8000}).catch(() => {});
  const skb = await B2.evaluate(() => ({hint: (document.querySelector("main .hint") || {}).textContent || "", btn: (document.querySelector('main [data-act="free"]') || {}).textContent || "", prim: !!document.querySelector('main .btn.primary[data-act="free"]'), n: document.querySelectorAll("main .sent").length}));
  ok(/만능 작문에 들어가지 않아요/.test(skb.hint) && /그래도 이 블록을 연습하기/.test(skb.btn) && !skb.prim && skb.n >= 3, name + " 단원 화면 17판 · 일정에서 뺀 블록: '외우지 않아도 돼요' 안내와 '그래도 연습하기'", JSON.stringify(skb));
  await B2.click('main [data-act="free"]');
  ok(await B2.evaluate(() => window.__sakubun.S().sess.id) === "b6" && await B2.evaluate(() => location.hash) === "#/run", name + " 단원 화면 17판 · 뺀 블록도 누르면 연습할 수 있음");
  await B2.goto(url + "#/u/b1", {waitUntil: "load"});
  await B2.waitForFunction(() => location.hash === "#/u/b1" && !!document.querySelector('main .btn.primary[data-act="free"]') && !!document.querySelector("main .sent"), null, {timeout: 8000}).catch(() => {});   // WebKit: 주소의 # 뒤만 바뀔 때 그리기가 한 박자 늦을 수 있음
  const top = await B2.evaluate(() => { const b = document.querySelector('main .btn.primary[data-act="free"]'), s = document.querySelector("main .sent"); return b && s ? b.getBoundingClientRect().top < s.getBoundingClientRect().top : false; });
  ok(top, name + " 단원 화면 · 문장보다 위에 '연습하기' 버튼");
  await B2.click('main .btn.primary[data-act="free"]');
  ok(await B2.evaluate(() => window.__sakubun.S().sess.id) === "b1" && await B2.evaluate(() => location.hash) === "#/run", name + " 단원 화면 · 누르면 그 단원 연습");
  await B2.goto(url + "#/list", {waitUntil: "load"});
  await B2.waitForFunction(() => location.hash === "#/list" && !!document.querySelector("main .sec-h"), null, {timeout: 8000}).catch(() => {});
  const skipRows = await B2.evaluate(() => { const hs = [...document.querySelectorAll("main .sec-h")].map(x => x.textContent);
    const under = re => { const h = [...document.querySelectorAll("main .sec-h")].filter(x => re.test(x.textContent))[0]; let n = h ? h.nextElementSibling : null; while (n && !n.classList.contains("list")) n = n.nextElementSibling; return n ? [...n.querySelectorAll("a.rowl")].map(a => a.getAttribute("href").slice(4)).join(",") : ""; };
    return {t: hs.some(x => /일정에서 뺀 작문 주제/.test(x)) && ["t1", "t5", "t8"].every(id => document.querySelector('main a[href="#/u/' + id + '"]')), bh: under(/일정에서 뺀 블록/), b: under(/^블록 /), tt: under(/일정에서 뺀 작문 주제/)}; });
  ok(skipRows.t && /^t\d(,t\d)*$/.test(skipRows.tt), name + " 목록 · 일정에서 뺀 주제가 따로 보이고 눌러서 볼 수 있음", JSON.stringify(skipRows));
  ok(skipRows.bh === "b3,b4,b8,b6,b7,b5" && skipRows.b === "b2,b1", name + " 목록 17판 · 블록은 만능 작문에 들어가는 셋(① ② ⑤)만, 나머지 다섯은 '일정에서 뺀 블록'에 따로(눌러서 볼 수 있음)", JSON.stringify(skipRows));
  const skipI = await B2.evaluate(() => { const hs = [...document.querySelectorAll("main .sec-h")], h = hs.filter(x => /외우지 않는 면접 답/.test(x.textContent))[0], iv = hs.filter(x => /^면접 답 /.test(x.textContent))[0];
    let n = h ? h.nextElementSibling : null; while (n && !n.classList.contains("list")) n = n.nextElementSibling;
    return {rows: n ? [...n.querySelectorAll("a.rowl")].map(a => a.getAttribute("href").slice(4)).sort().join(",") : "", iv: iv ? iv.textContent.replace(/\s+/g, " ") : ""}; });
  ok(skipI.rows === "i12,i17,i2,i25,i27,i28,i29,i3,i43" && /\/ 18/.test(skipI.iv), name + " 목록 18판 · 외우는 면접 답은 18개, 나머지 9개는 '외우지 않는 면접 답'에 따로(눌러서 볼 수 있음)", JSON.stringify(skipI));
  ok(b.errs.length === 0, name + " 오늘 할 것·단원·목록 · 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
  await b.ctx.close();
}

/* 13판: 회분(1·2·3회분)을 직접 고름 — 날짜가 바뀌어도 저절로 넘어가지 않음 */
async function testRound(browser, name, url, lateState) {
  // 13판: 답을 고친 면접 단원은 앞 판에서 끝냈어도 한 번 더 배움(한 번만)
  if (lateState) {
    const o = JSON.parse(lateState); delete o.m13;
    const m = await newPage(browser, {width: 820, height: 1180}, url, START + "T23:00:00", JSON.stringify(o));
    const redo = () => m.page.evaluate(() => { const A = window.__sakubun, S = A.S(); return {st: ["i13", "i28", "i5", "i9", "i12"].map(id => (S.u[id] || {}).st || "-").join(","), done: A.D.units.filter(u => S.u[u.id] && S.u[u.id].st === "done").length,
      rows: A.tasks(A.today()).filter(t => t.t === "unit" && !t.done).map(t => t.id).sort().join(","), re: document.querySelectorAll('.tasks li.re[data-act="unit-open"]').length}; });
    let y = await redo();
    ok(y.st === "new,-,new,new,-" && y.done === 20 && y.rows === "i13,i5,i9" && y.re === 20, name + " 회분 · 답을 고친 면접 단원(외우는 것 셋)은 끝냈어도 '새로'로 다시 나옴(끝낸 단원은 눌러서 다시 보기)", JSON.stringify(y));
    await m.page.evaluate(solverSrc(), {wrong: 0, seed: 2, maxSessions: 6});
    await m.page.reload({waitUntil: "load"});
    y = await redo();
    ok(y.done === 23 && y.rows === "", name + " 회분 · 다시 배운 뒤에는 그대로(또 되돌리지 않음)", JSON.stringify(y));
    await m.page.evaluate(() => { document.querySelector('.tasks li.re[data-act="unit-open"]').click(); });
    ok(/^#\/u\//.test(await m.page.evaluate(() => location.hash)) && await m.page.evaluate(() => !!document.querySelector('main [data-act="free"]')), name + " 회분 · 끝낸 단원을 누르면 단원 화면(다시 연습하기)");
    ok(m.errs.length === 0, name + " 회분 · 다시 배우기 스크립트 오류 0", m.errs.slice(0, 3).join(" | "));
    await m.ctx.close();
    // 14판: 13판에서 졸업 작품 답을 끝낸 사람도 새 답(거미줄 컨셉)으로 한 번 더
    const o2 = JSON.parse(lateState); delete o2.m14;
    const m2 = await newPage(browser, {width: 820, height: 1180}, url, START + "T23:00:00", JSON.stringify(o2));
    const y2 = await m2.page.evaluate(() => { const A = window.__sakubun, S = A.S(); return {i13: (S.u.i13 || {}).st, done: A.D.units.filter(u => S.u[u.id] && S.u[u.id].st === "done").length, n: A.D.units.filter(u => u.id === "i13")[0].s.length,
      first: A.D.sents[A.D.units.filter(u => u.id === "i13")[0].s[0]].plain}; });
    ok(y2.i13 === "new" && y2.done === 22 && y2.n === 3 && /クモの巣/.test(y2.first), name + " 회분 · 졸업 작품 답(거미줄 컨셉 · 세 문장)은 13판에서 끝냈어도 한 번 더", JSON.stringify(y2));
    await m2.ctx.close();
    // 16판: 15판까지 졸업 작품 답을 끝낸 사람도 고친 셋째 문장(패턴 매직은 네 번째 옷의 깃)으로 한 번 더 · 이어지는 질문 둘(왜 거미줄 · 왜 패턴 매직)
    const o3 = JSON.parse(lateState); delete o3.m16;
    const m3 = await newPage(browser, {width: 820, height: 1180}, url, START + "T23:00:00", JSON.stringify(o3));
    const y3 = await m3.page.evaluate(() => { const A = window.__sakubun, S = A.S(), D = A.D, u = D.units.filter(u => u.id === "i13")[0], Q = {}; D.qs.forEach(q => { Q[q.id] = q; });
      const sa = id => Q[id].a.map(a => a.sa ? a.sa.plain : "").join("");
      return {i13: (S.u.i13 || {}).st, m16: S.m16, done: D.units.filter(x => S.u[x.id] && S.u[x.id].st === "done").length, s: u.s.map(x => D.sents[x].plain),
        q20: Q.A20.plain, a20: sa("A20"), q21: Q.A21.plain, a21: sa("A21"), x: [Q.A20.x || 0, Q.A21.x || 0].join(""), n18: Q.A18.note || "", n17: Q.A17.note || "",
        old: D.qs.filter(q => /むずかしい服を作りたい|何百ものパーツ/.test(q.a.map(a => a.sa ? a.sa.plain : "").join(""))).length}; });
    ok(y3.i13 === "new" && y3.m16 === 1 && y3.done === 22 && y3.s.length === 3 && /クモの巣/.test(y3.s[0]) && y3.s[2] === "四着目のえりには、『パターンマジック』を応用しました。",
      name + " 16판 · 졸업 작품 답의 셋째 문장(패턴 매직은 네 번째 옷의 깃에 응용)을 고쳤고, 앞 판에서 끝냈어도 한 번 더", JSON.stringify([y3.i13, y3.done, y3.s]));
    ok(/クモの巣をコンセプトにした/.test(y3.q20) && y3.a20 === "服を作っているうちに、全部クモの巣のようだと感じたからです。" && /『パターンマジック』を応用した/.test(y3.q21) && y3.a21 === "二年生のときに研究して、とてもおもしろいと思ったからです。" && y3.x === "00" && y3.old === 0 && !/자수실/.test(y3.n18) && !/아직 내 답이 없/.test(y3.n17),
      name + " 16판 · 이어지는 질문: 왜 거미줄(만들면서 느낀 것) · 왜 패턴 매직(2학년 때 연구해서) — 둘 다 연습에 들어감 · 예전 답(어려운 옷을 만들고 싶어서)과 옛 메모는 없음", JSON.stringify(y3).slice(0, 400));
    await m3.ctx.close();
    // 17판: 만능 작문에 안 들어가는 블록 다섯(③ ④ ⑧ ⑥ ⑦)은 일정에서 뺌 — 예전 판에서 끝낸 사람의 복습에도 안 나오고, 그 문장을 답으로 쓰던 질문 셋은 짧은 답으로 그대로 연습
    const SK = ["b3", "b4", "b8", "b6", "b7"], o4 = JSON.parse(lateState);
    SK.forEach(id => { o4.u[id] = {st: "done", d: "2026-12-08", done: "2026-12-08", due: "2026-12-09", k: 1}; [1, 2, 3].forEach(k => { o4.s[id + "." + k] = {m: 2, x: "2026-12-09"}; }); });
    const m4 = await newPage(browser, {width: 820, height: 1180}, url, LATE + "T10:00:00", JSON.stringify(o4));
    const y4 = await m4.page.evaluate(SK => { const A = window.__sakubun, S = A.S(), D = A.D, Q = {}; D.qs.forEach(q => { Q[q.id] = q; });
      const hit = x => SK.some(id => x === id || String(x || "").indexOf(id + ".") === 0 || String(x || "").indexOf(":" + id) >= 0);
      const rv = A.buildReview(A.today()).steps, ts = A.tasks(A.today()), pool = {}; A.QGRP.forEach(g => { pool[g.id] = A.qDayPool(g).map(q => q.id); });
      return {had: SK.filter(id => (S.u[id] || {}).st === "done").length, order: SK.filter(id => D.order.indexOf(id) >= 0).length, skip: SK.filter(id => D.skip.indexOf(id) >= 0).length, total: D.order.length,
        rv: rv.length, bad: rv.filter(st => hit(st.u) || hit(st.s) || hit(st.g)).length, rows: ts.filter(t => SK.indexOf(t.id) >= 0).length,
        sa: ["A39", "A46", "D09", "D10"].map(id => Q[id].a.length === 1 && Q[id].a[0].sa ? Q[id].a[0].sa.plain : "").join("|"),
        src: ["b4.2", "b8.1", "b3.1", "b3.1"].map(id => D.sents[id].plain).join("|"),
        inA: ["A39", "A46", "D09"].filter(id => pool.a.indexOf(id) >= 0).length, x: ["A39", "A46", "D09"].map(id => Q[id].x || 0).join(""),
        ref: D.qs.filter(q => !q.x && q.a.some(a => a.u && SK.indexOf(a.u) >= 0)).map(q => q.id).join(","), tip: D.unseen.filter(t => /블록 [③④⑥⑦⑧]/.test(t.tip || "")).length}; }, SK);
    ok(y4.had === 5 && y4.order === 0 && y4.skip === 5 && y4.total === 23 && y4.rv > 20 && y4.bad === 0 && y4.rows === 0, name + " 17판 · 만능 작문에 안 들어가는 블록 다섯(③ ④ ⑧ ⑥ ⑦)은 일정에 없고, 예전에 끝냈어도 복습·할 일에 안 나옴", JSON.stringify(y4).slice(0, 300));
    ok(y4.sa === y4.src && y4.sa.split("|").every(x => x.length > 10) && y4.inA === 3 && y4.x === "000" && y4.ref === "" && y4.tip === 0, name + " 17판 · 그 블록의 문장을 답으로 쓰던 질문 셋(배우고 싶은 것 · 좋아하는 브랜드 · 어떤 사람)은 같은 문장을 짧은 답으로 그대로 연습(예상 질문 · 꼭)", JSON.stringify([y4.sa, y4.inA, y4.x, y4.ref, y4.tip]));
    ok(m4.errs.length === 0, name + " 17판 · 스크립트 오류 0", m4.errs.slice(0, 3).join(" | "));
    await m4.ctx.close();
    const m5 = await newPage(browser, {width: 820, height: 1180}, url, START + "T10:00:00");   // 처음 여는 기기: 1회분에 블록은 ① ② ⑤뿐, 세 질문은 처음부터 연습에 들어감
    const y5 = await m5.page.evaluate(() => { const A = window.__sakubun, ts = A.tasks(A.today()), pool = A.qDayPool(A.QGRP[0]).map(q => q.id);
      return {b: ts.filter(t => t.t === "unit" && /^b/.test(t.id)).map(t => t.id).join(","), inA: ["A39", "A46", "D09"].filter(id => pool.indexOf(id) >= 0).length, min: Math.round(ts.reduce((a, t) => a + (t.sec || 0), 0) / 60)}; });
    ok(y5.b === "b2,b1" && y5.inA === 3 && y5.min < 480, name + " 17판 · 처음 여는 기기의 첫날 목록: 블록은 ① ② ⑤뿐 · 세 질문은 처음부터 '예상 질문 · 꼭'에 · 6시간 안쪽", JSON.stringify(y5));
    await m5.ctx.close();
    // 17판: 옛 판에서 끝낸(지금은 일정에서 뺀) 블록·주제 글이 '끝낸 수'에 들어가면 그만큼 새 단위가 안 나옴 → 일정에 든 것만 셈
    const m7 = await newPage(browser, {width: 820, height: 1180}, url, START + "T10:00:00");
    const y7 = await m7.page.evaluate(() => { const A = window.__sakubun, S = A.S(); ["b2", "b3", "b4", "b5", "t2"].forEach(id => { S.u[id] = {st: "done", d: "2026-12-06", done: "2026-12-06", due: "2026-12-08", k: 1}; });
      S.plan = {}; localStorage.setItem("sakubun-v6", JSON.stringify(S)); A.reload();
      const ts = A.tasks(A.today()).filter(t => t.t === "unit"), f = re => ts.filter(t => re.test(t.id)).map(t => t.id + (t.done ? "✓" : "")).join(",");
      return {b: f(/^b/), t: f(/^t/), i: ts.filter(t => /^i/.test(t.id)).length}; });
    ok(y7.b === "b1" && y7.t === "t16" && y7.i === 18, name + " 17판 · 옛 판에서 블록 ②③④⑤와 주제 글 하나를 끝낸 기기: 남은 블록 ①과 만능 작문(첫·끝 문장)이 첫날 목록에 나옴(뺀 것은 끝낸 수에 안 셈)", JSON.stringify(y7));
    await m7.ctx.close();
    const o6 = JSON.parse(lateState); o6.sess = null;   // 옛 판에서 블록 8개와 주제 글 7개를 다 끝낸 기기: 쓰기 연습은 그래도 만능 작문
    SK.concat(["t1", "t2", "t3", "t4", "t5", "t7", "t8"]).forEach(id => { o6.u[id] = {st: "done", d: "2026-12-05", done: "2026-12-05", due: "2026-12-09", k: 1}; });
    const m6 = await newPage(browser, {width: 820, height: 1180}, url, LATE + "T10:00:00", JSON.stringify(o6));
    const i6 = await m6.page.evaluate(() => { const A = window.__sakubun; return A.tasks(A.today()).findIndex(t => t.t === "essay" && !t.done && !t.off); });
    if (i6 >= 0) await m6.page.click('.tasks li[data-act="task"][data-i="' + i6 + '"]');
    const s6 = await m6.page.evaluate(() => { const A = window.__sakubun, s = A.S().sess; return {sess: s ? s.kind + ":" + s.id : "", had: A.D.units.filter(u => u.kind === "t" && (A.S().u[u.id] || {}).st === "done").length}; });
    ok(i6 >= 0 && s6.sess === "essay:t16" && s6.had === 8, name + " 17판 · 옛 판에서 주제 글을 끝낸 기기도 쓰기 연습은 만능 작문(옛 주제 글이 뽑히지 않음)", JSON.stringify([i6, s6]));
    ok(m6.errs.length === 0, name + " 17판 · 옛 기기 스크립트 오류 0", m6.errs.slice(0, 3).join(" | "));
    await m6.ctx.close();
    // 18판: 자기소개는 수험 번호부터 말하고 인사로 끝남(묻지 않은 포부 문장은 뺌) — 앞 판에서 끝냈어도 한 번 더
    const o8 = JSON.parse(lateState); delete o8.m18;
    const m8 = await newPage(browser, {width: 820, height: 1180}, url, START + "T23:00:00", JSON.stringify(o8));
    const y8 = await m8.page.evaluate(() => { const A = window.__sakubun, S = A.S(), D = A.D, u = D.units.filter(u => u.id === "i1")[0], Q = {}; D.qs.forEach(q => { Q[q.id] = q; });
      return {i1: (S.u.i1 || {}).st, m18: S.m18, done: D.units.filter(x => S.u[x.id] && S.u[x.id].st === "done").length, s: u.s.map(x => D.sents[x].plain), a05: Q.A05.a.map(a => a.u || "sa").join("+"),
        old: Object.keys(D.sents).filter(k => /これからは、こちらの学校で/.test(D.sents[k].plain)).length}; });
    ok(y8.i1 === "new" && y8.m18 === 1 && y8.done === 22 && y8.s.length === 3 && /^受験番号〇〇番、〇〇と申します。韓国から来ました。$/.test(y8.s[0]) && /二年間学びました。$/.test(y8.s[1]) && y8.s[2] === "よろしくお願いいたします。" && y8.a05 === "i1" && y8.old === 0,
      name + " 18판 · 자기소개: 수험 번호와 이름 → 한국에서 왔습니다 → 패션 학교 2년 → 잘 부탁드립니다(포부 문장 없음) · 앞 판에서 끝냈어도 한 번 더", JSON.stringify(y8));
    await m8.ctx.close();
  }
  const b = await newPage(browser, {width: 820, height: 1180}, url, START + "T22:00:00");
  const st = () => b.page.evaluate(() => { const A = window.__sakubun, S = A.S(), T = A.tasks(A.today());
    return {pin: S.pin || "", today: A.today(), clock: A.clockDay(), h2: (document.querySelector("main .sec-h") || {}).textContent || "", h1: (document.querySelector("main h1") || {}).textContent || "",
      btn: [...document.querySelectorAll('.rounds [data-act="round"]')].map(x => x.textContent + (x.getAttribute("aria-pressed") === "true" ? "*" : "")).join(" "),
      seps: [...document.querySelectorAll(".tasks li.sep")].map(x => x.textContent), n: T.length, done: T.filter(t => t.done).length, types: T.map(t => t.t),
      units: A.D.units.filter(u => S.u[u.id] && S.u[u.id].st === "done").length, exam: !!document.querySelector('main > a[href="#/exam"]'), wide: document.documentElement.scrollWidth > document.documentElement.clientWidth}; });
  const pick = k => b.page.evaluate(k => { document.querySelectorAll('.rounds [data-act="round"]')[k - 1].click(); }, k);
  let x = await st();
  ok(x.pin === "" && x.btn === "1회분* 2회분" && !x.wide, name + " 회분 · 첫 화면에 회분 고르기(지금 회분에 표시)", JSON.stringify([x.pin, x.btn]));
  const ty = x.types, iw = ty.indexOf("words"), iu = ty.lastIndexOf("unit"), ie = ty.indexOf("essay"), iq = ty.indexOf("qs");
  ok(ty.slice(0, iw).filter(t => t === "unit").length === 3 && iw < iu && ie < iq && x.seps[0] === "작문 · 만능 작문 외우기" && x.seps[1] === "작문 · 한자" && x.seps[2] === "작문 · 쓰기" && x.seps[3] === "면접 · 꼭 나오는 답" && x.seps.indexOf("면접 · 그 밖의 답") < 0, name + " 회분 · 1회분 순서: 만능 작문 외우기(4) → 작문 한자 → 작문 쓰기(10문장 · 첫 문장 · 통째) → 면접 답(꼭 나오는 것) → 질문 (묶음 이름)", JSON.stringify([ty.slice(0, 8), x.seps]));
  await b.page.evaluate(solverSrc(), {wrong: 0.1, seed: 5, maxSessions: 6});
  const d1 = (await st()).done;
  await setNow(b.page, "2026-12-10T10:00:00");
  x = await st();
  ok(x.today === "2026-12-10" && /오늘 할 것/.test(x.h2), name + " 회분 · (고르기 전) 가짜 시계에서는 날짜대로", JSON.stringify([x.today, x.h2]));
  await pick(1); x = await st();
  ok(x.pin === "2026-12-09" && x.today === "2026-12-09" && /^1회분에 할 것/.test(x.h2) && x.done === d1 && x.btn === "1회분* 2회분", name + " 회분 · 1회분을 누르면 하던 1회분 그대로(끝낸 것 유지)", JSON.stringify([x.pin, x.h2, x.done, d1]));
  await setNow(b.page, "2026-12-11T23:30:00");
  x = await st();
  ok(x.today === "2026-12-09" && x.clock === "2026-12-11" && /^1회분에 할 것/.test(x.h2) && !x.exam, name + " 회분 · 날짜가 이틀 지나도 저절로 안 넘어감", JSON.stringify([x.today, x.clock, x.h2]));
  await pick(2); x = await st();
  ok(x.today === "2026-12-10" && /^2회분에 할 것/.test(x.h2) && x.types.indexOf("unit") >= 0 && x.btn === "1회분 2회분*", name + " 회분 · 2회분으로 넘기면 못 끝낸 새 단원이 따라옴", JSON.stringify([x.h2, x.types.filter(t => t === "unit").length]));
  await b.page.evaluate(solverSrc(), {wrong: 0.1, seed: 6, maxSessions: 3});
  await pick(1); x = await st();
  ok(x.today === "2026-12-09" && /^1회분에 할 것/.test(x.h2), name + " 회분 · 1회분으로 되돌아갈 수 있음", JSON.stringify([x.today, x.h2]));
  await b.page.evaluate(solverSrc(), {wrong: 0.1, seed: 7});
  x = await st();
  ok(/1회분을 다 했어요/.test(x.h1) && x.done === x.n, name + " 회분 · 1회분을 끝내면 '1회분을 다 했어요'", JSON.stringify([x.h1, x.done, x.n]));
  await b.page.evaluate(() => { document.querySelector('.tasks li[data-act="fr"][data-k="coreall"]').click(); });
  const cs = await b.page.evaluate(() => { const A = window.__sakubun, ss = A.S().sess; return ss ? {kind: ss.kind, n: ss.steps.length - 1, first: ss.steps[0].s, last: ss.steps[ss.steps.length - 2].s, second: ss.steps[1].s} : null; });
  ok(cs && cs.kind === "coreall" && cs.n === 8 && cs.first === "t16.f" && cs.second === "b2.1" && cs.last === "t16.l", name + " 회분 · '만능 작문 8문장 이어서 말하기': 글의 순서대로(첫 문장 → ② → ① → 끝 문장)", JSON.stringify(cs));
  await b.page.evaluate(() => { location.hash = "#/"; });
  await b.page.waitForFunction(() => !!document.querySelector('.rounds [data-act="round"]'), null, {timeout: 8000});
  for (const k of [2]) { await pick(k); await b.page.evaluate(solverSrc(), {wrong: 0.1, seed: 7 + k}); }
  x = await st();
  const lg = await b.page.evaluate(() => { const S = window.__sakubun.S(); return {essay: S.log.essay.length, un: S.log.un.length, mock: S.log.mock.length}; });
  const tsub = await b.page.evaluate(() => (document.querySelector("main .t-sub") || {}).textContent || "");
  ok(/2회분을 다 했어요/.test(x.h1) && /두 회분을 다 했어요/.test(tsub) && x.units === 23 && lg.essay >= 2 && lg.un >= 10 && lg.mock >= 2, name + " 회분 · 두 회분을 차례로 끝냄(단원 23 · 쓰기 2편 · 갈래 10 · 모의 2)", JSON.stringify([x.h1, tsub, x.units, lg]));
  await setNow(b.page, "2026-12-12T08:00:00");
  x = await st();
  ok(x.exam && x.today === "2026-12-10" && /^2회분에 할 것/.test(x.h2), name + " 회분 · 시험 날에는 맨 위에 '시험 날 볼 것' 단추(회분은 그대로)", JSON.stringify([x.exam, x.today, x.h2]));
  ok(b.errs.length === 0, name + " 회분 · 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
  await b.ctx.close();
  // 실제 사용(가짜 시계 없음): 처음 열 때 하던 회분으로 저절로 맞춰지고, 그 뒤로는 날짜가 지나도 그대로
  const mk = async (iso, state) => {
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 1, hasTouch: true}), page = await ctx.newPage(), errs = [];
    page.on("pageerror", e => errs.push(String(e)));
    await page.addInitScript(([iso, st]) => {
      if (!localStorage.getItem("t-fake")) localStorage.setItem("t-fake", iso);
      if (st && !localStorage.getItem("sakubun-v6")) localStorage.setItem("sakubun-v6", st);
      const R = Date, cur = () => new R(localStorage.getItem("t-fake")).getTime();
      window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(cur()); } static now() { return cur(); } };
    }, [iso, state || null]);
    await page.goto(url, {waitUntil: "load"});
    return {ctx, page, errs};
  };
  const info = pg => pg.evaluate(() => { const A = window.__sakubun; return {pin: A.S().pin || "", today: A.today(), clock: A.clockDay(), h2: (document.querySelector("main .sec-h") || {}).textContent || "", eb: (document.querySelector("main .eyebrow") || {}).textContent || "",
    wide: document.documentElement.scrollWidth > document.documentElement.clientWidth ? [...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !e.children.length).slice(0, 3).map(e => e.tagName + "." + e.className + ":" + (e.textContent || "").slice(0, 40)).join(" | ") || true : false}; });
  const c = await newPage(browser, {width: 820, height: 1180}, url, START + "T20:00:00");
  await c.page.evaluate(solverSrc(), {wrong: 0.1, seed: 3, maxSessions: 5});
  const mid = await c.page.evaluate(() => localStorage.getItem("sakubun-v6"));
  await c.ctx.close();
  const r1 = await mk("2026-12-10T02:30:00", mid);
  x = await info(r1.page);
  ok(x.pin === "2026-12-09" && x.clock === "2026-12-09" && /^1회분에 할 것/.test(x.h2) && /1회분/.test(x.eb) && !x.wide, name + " 회분 · 실제 사용: 처음 열면 하던 회분(1회분)으로 맞춰짐(폰에서 넘침 없음)", JSON.stringify(x));
  await r1.page.evaluate(() => { localStorage.setItem("t-fake", "2026-12-10T15:00:00"); });
  await r1.page.reload({waitUntil: "load"});
  x = await info(r1.page);
  ok(x.pin === "2026-12-09" && x.today === "2026-12-09" && x.clock === "2026-12-10" && /^1회분에 할 것/.test(x.h2) && /12월 10일/.test(x.eb), name + " 회분 · 실제 사용: 새벽 4시가 지나 다음 날에 열어도 1회분 그대로", JSON.stringify(x));
  ok(r1.errs.length === 0, name + " 회분 · 실제 사용 스크립트 오류 0", r1.errs.slice(0, 3).join(" | "));
  await r1.ctx.close();
  const r2 = await mk("2026-12-10T15:00:00", null);
  x = await info(r2.page);
  ok(x.pin === "2026-12-09" && /^1회분에 할 것/.test(x.h2), name + " 회분 · 실제 사용: 기록이 없으면 1회분부터", JSON.stringify(x));
  await r2.ctx.close();
}
async function testReplan(browser, name, url) {
  // 옛 판이 저장해 둔 '오늘의 계획'(표시 sig 없음)을 새 날짜표로 다시 짜는지 — 옛 탭을 밤새 열어 두면 옛 판이 다음 날 계획을 먼저 저장하고 나서 새 판으로 바뀜
  const list = pg => pg.evaluate(() => { const A = window.__sakubun; return A.tasks(A.today()).map(t => t.t + ":" + (t.id || t.title) + (t.done ? ":done" : "")); });
  const stale = (pg, yesterday) => pg.evaluate(y => {   // 오늘 계획을 옛 판 것처럼: 표시를 지우고, 밀린 것까지 다 들어간 긴 목록으로
    const A = window.__sakubun, S = JSON.parse(localStorage.getItem("sakubun-v6")), d = A.today(), old = S.plan[d] || {};
    S.plan[d] = Object.assign({}, old, {new: A.D.order.slice(0, 30), words: A.D.worder.slice(0, 2), essay: 2, mock: 1, un: 2, q: 30, q0: 0});
    delete S.plan[d].sig; delete S.plan[d].rn;
    if (y) S.plan[y] = {new: ["b2", "b3"], words: [], essay: 1, mock: 0, un: 0, q: 0, q0: 0, rev: 0, rs: 0};
    localStorage.setItem("sakubun-v6", JSON.stringify(S));
  }, yesterday || null);
  // (1) 아무것도 안 한 날: 새 표의 목록과 같아야 함. 지난 날의 계획은 그대로
  const a = await newPage(browser, {width: 820, height: 1180}, url, START + "T10:00:00");
  const fresh = await list(a.page);
  await stale(a.page, "2026-12-07"); await a.page.reload({waitUntil: "load"});
  const again = await list(a.page);
  ok(JSON.stringify(again) === JSON.stringify(fresh) && fresh.length > 10, name + " 계획 · 옛 판이 저장한 오늘 계획을 새 날짜표로 다시 짬(" + fresh.length + "항목)", JSON.stringify(again.slice(0, 6)) + " vs " + JSON.stringify(fresh.slice(0, 6)));
  const st = await a.page.evaluate(() => { const A = window.__sakubun, S = A.S(); return {sig: !!S.plan[A.today()].sig, y: JSON.stringify(S.plan["2026-12-07"])}; });
  ok(st.sig && /"new":\["b2","b3"\]/.test(st.y) && !/sig/.test(st.y), name + " 계획 · 다시 짠 계획에는 표시가 붙고, 지난 날의 계획은 그대로", JSON.stringify(st));
  ok(a.errs.length === 0, name + " 계획 · 스크립트 오류 0", a.errs.slice(0, 3).join(" | "));
  await a.ctx.close();
  // (2) 오늘 두 판을 한 뒤: 끝낸 것은 ✓로 남고, 나머지는 새 표대로(전체 수가 새 표와 같음)
  const b = await newPage(browser, {width: 820, height: 1180}, url, START + "T10:00:00");
  const base = (await list(b.page)).map(x => x.replace(/:done$/, ""));
  await b.page.evaluate(solverSrc(), {wrong: 0, seed: 3, maxSessions: 2});
  const mid = await list(b.page);
  await stale(b.page); await b.page.reload({waitUntil: "load"});
  const after = await list(b.page);
  ok(JSON.stringify(after) === JSON.stringify(mid) && mid.filter(x => /:done$/.test(x)).length === 2 && JSON.stringify(after.map(x => x.replace(/:done$/, ""))) === JSON.stringify(base),
    name + " 계획 · 오늘 한 것은 ✓로 남고 나머지는 새 표대로", JSON.stringify(after.slice(0, 5)) + " vs " + JSON.stringify(mid.slice(0, 5)));
  ok(b.errs.length === 0, name + " 계획 · (오늘 한 뒤) 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
  await b.ctx.close();
}

async function testVar(browser, name, url, lateState) {
  // (1) 작문 변형 보기(#/var): 주제 전부 · 1번(첫 문장만)/2번(답하는 문장 + 블록) · 나올 만한 것부터 · 폰에서 다 펼쳐도 넘침 없음
  const a = await newPage(browser, {width: 390, height: 844}, url, START + "T10:00:00");
  const P = a.page;
  await P.click('main a[href="#/var"]');
  const v = await P.evaluate(() => {
    const D = window.__sakubun.D, items = [...document.querySelectorAll("main details.vitem[id]")];
    items.forEach(d => { d.open = true; });
    const ids = items.map(d => d.id.slice(2)), heads = [...document.querySelectorAll("main .sec-h")].map(x => x.textContent);
    const ans = D.unseen.filter(t => t.cp > 1).length, one = D.unseen.filter(t => !t.cp).length, two = D.unseen.length - one - ans, nofh = D.unseen.filter(t => !t.fh).length, same = D.unseen.filter(t => t.same).length;
    const fp = id => D.unseen.filter(t => t.id === id)[0].fp;
    return {n: items.length, total: D.unseen.length, ids, heads, ans, one, two, nofh, same, f28: fp("n28"), f31: fp("n31"), f06: fp("n06"), f27: fp("n27"), rules: document.querySelector("main ul.plan3").textContent, essays: items.filter(d => d.querySelector(".essay")).length,
      over: document.documentElement.scrollWidth > window.innerWidth + 1, u: items.filter(d => d.querySelector(".xs")).length};
  });
  ok(v.n === v.total && v.n >= 30 && v.essays === v.n, name + " 작문 변형 · 주제 " + v.total + "개가 다 있고 모범 글이 붙음", v.n + "/" + v.total + " · 글 " + v.essays);
  ok(v.same === v.total && v.heads.some(x => /^갈래 5개/.test(x)) && v.heads.some(x => /^예전 주제별 바꾸기/.test(x) && x.indexOf((v.total - 5) + "개") >= 0) && v.ans >= 6,
    name + " 작문 변형 · 전부 '첫 문장만 바꾸기': 답이 '가방'인 주제 " + v.ans + "개 · 첫 문장을 외우는 주제 " + v.one + "개 · 그 밖 " + v.two + "개", JSON.stringify(v.heads));
  ok(v.ids.slice(0, 5).join(",") === "n34,n35,n36,n37,n38", name + " 작문 변형 · 나올 만한 주제가 맨 위(장래 하고 싶은 일 · 배우고 싶은 것 / 내 나라의 명소)", v.ids.slice(0, 3).join(",") + " … " + v.ids.slice(v.ans, v.ans + 3).join(","));
  // 15판: 첫 문장은 주제에 바로 답하는 문장
  ok(v.f28 === "将来したい仕事は、かばんを作ることです。" && v.f31 === "この学校で学びたいことは、かばんを作ることです。" && v.f27 === "志望理由は、かばんを作りたいからです。" && /^十年後の私は、日本でかばんを作る仕事をしている/.test(v.f06) && /주제에 답하는 부분/.test(v.rules),
    name + " 15판 · 첫 문장 = 주제에 답하는 문장(주제 + 「は、かばんを作ることです。」 · 이유는 「…からです。」 · 10년 뒤는 외운 문장)", [v.f28, v.f31, v.f27, v.f06].join(" | "));
  ok(v.u === v.n - v.nofh && v.nofh <= 6, name + " 작문 변형 · 주제마다 바뀌는 첫 문장에 밑줄(주제가 길어 「このテーマ」 그대로 쓰는 " + v.nofh + "개 빼고)", v.u + "/" + v.n);
  ok(!v.over, name + " 작문 변형 · 폰에서 다 펼쳐도 가로 넘침 없음");
  // 일정에서 뺀 주제 화면 → 바꿔 쓴 글 → 뒤로
  await P.goto(url + "#/u/t7", {waitUntil: "load"});
  await P.waitForFunction(() => location.hash === "#/u/t7" && !!document.querySelector('main a[href="#/var/n30"]'), null, {timeout: 8000}).catch(() => {});
  const t7 = await P.evaluate(() => ({link: !!document.querySelector('main a.btn.primary[href="#/var/n30"]'), note: /외우지 않아요/.test(document.querySelector("main").textContent), practice: !!document.querySelector('main [data-act="free"][data-u="t7"]')}));
  ok(t7.link && t7.note && t7.practice, name + " 작문 변형 · 일정에서 뺀 주제 화면에 '외우지 않아요'와 '바꿔 쓴 글 보기'가 먼저", JSON.stringify(t7));
  await P.click('main a[href="#/var/n30"]');
  await P.waitForFunction(() => location.hash === "#/var/n30" && !!document.getElementById("v-n30"), null, {timeout: 8000}).catch(() => {});
  const op = await P.evaluate(() => { const d = document.getElementById("v-n30"); return {open: !!(d && d.open), top: d ? Math.round(d.getBoundingClientRect().top) : null}; });
  ok(op.open && op.top !== null && op.top < 200, name + " 작문 변형 · 바로 그 주제가 열린 채로 보임", JSON.stringify(op));
  await P.click('header.top [data-act="back"]');
  ok(await P.evaluate(() => location.hash) === "#/u/t7", name + " 작문 변형 · 뒤로 → 보던 주제 화면", await P.evaluate(() => location.hash));
  ok(a.errs.length === 0, name + " 작문 변형 · 스크립트 오류 0", a.errs.slice(0, 3).join(" | "));
  await a.ctx.close();
  // (2) 12/9를 한 뒤(9판: 12/9에는 통째 쓰기 없음): 통째 쓰기 첫 편은 만능 작문 그대로, 둘째 편은 나올 만한 주제로 바꿔 쓰기. 변형 연습은 안 해 본 것 가운데 나올 만한 것부터
  if (lateState) {
    const b = await newPage(browser, {width: 820, height: 1180}, url, LATE + "T10:00:00", lateState);
    const lg = await b.page.evaluate(() => { const S = window.__sakubun.S(); return {un: S.log.un.map(x => x.t), essay: S.log.essay.map(x => x.t)}; });
    const free = async k => {
      await b.page.goto(url + "#/free", {waitUntil: "load"});
      await b.page.waitForFunction(k => location.hash === "#/free" && !!document.querySelector('[data-act="fr"][data-k="' + k + '"]'), k, {timeout: 8000}).catch(() => {});
      await b.page.click('[data-act="fr"][data-k="' + k + '"]');
      return b.page.evaluate(() => { const c = document.querySelector("main h2").cloneNode(true); c.querySelectorAll("rt").forEach(r => r.remove()); return {h2: c.textContent, rules: /첫 문장만|갈래의 세 문장/.test(document.querySelector("main").textContent)}; });
    };
    const e = await free("essay");
    ok(lg.essay.length === 1 && /私の国/.test(e.h2) && e.rules, name + " 작문 변형 · 1회분에 한 편(장래) → 다음 편은 '내 나라의 명소'(바꾸는 법 안내)", JSON.stringify([lg.essay, e.h2]));
    const cp = await b.page.evaluate(() => { const d = document.querySelector("main details.vitem"); return !!d && /글 보면서 쓰기/.test(d.textContent) && !!d.querySelector(".essay .xs"); });
    ok(cp, name + " 작문 변형 · 쓰기 전에 '글 보면서 쓰기'(보고 베껴 쓰기)를 펼 수 있음");
    await b.page.click('[data-act="e-start"]'); await b.page.click('[data-act="e-done"]');
    const m = await b.page.evaluate(() => ({ess: document.querySelectorAll("main .essay").length, xs: document.querySelectorAll("main .essay .xs").length, f: (document.querySelector("main .essay p") || {}).textContent || ""}));
    ok(m.ess === 2 && m.xs === 1 && !/このテーマ/.test(m.f) && /韓国/.test(m.f) && /ソウル/.test(m.f), name + " 작문 변형 · 바꿔 쓴 모범 글은 첫머리만 다름(주제에 답하는 두 문장에 밑줄) + 만능 작문 그대로", JSON.stringify(m));
    const u = await free("un");
    ok(lg.un.join(",") === "n34,n35,n36,n37,n38" && u.h2.length > 0 && !/私の国・好きな場所|将来の夢・学びたいこと|私のファッション|日本について|私について/.test(u.h2), name + " 작문 변형 · 12/9에 핵심 주제 10개(명소 · 나라 · 장래 · 패션관 · 배우고 싶은 것 · 10년 뒤 · 일본 문화 · 브랜드 · 디자이너 · 추억) → 자유 연습 '그 밖의 작문 주제'는 안 해 본 주제(어릴 때의 추억)부터", JSON.stringify([lg.un, u.h2]));
    // 11판: 주제는 한자로만 먼저(읽기·뜻은 접어 둠) → 답 보기에서 바뀌는 문장만
    const u1 = await b.page.evaluate(() => ({ruby: !!document.querySelector("main h2 ruby"), det: !!document.querySelector("main details summary"), bar: (document.querySelector(".bar .btn.primary") || {}).textContent || ""}));
    await b.page.click('[data-act="un-show"]');
    const u2 = await b.page.evaluate(() => ({rows: document.querySelectorAll("main .sent").length, full: !!document.querySelector("main details.vitem .essay"), wide: document.documentElement.scrollWidth > document.documentElement.clientWidth}));
    ok(!u1.ruby && u1.det && /답 보기/.test(u1.bar) && u2.rows >= 1 && u2.full && !u2.wide, name + " 작문 변형 · 주제를 한자로만 먼저 보고 → 바뀌는 문장만 답으로(글 전체는 접어 둠)", JSON.stringify([u1, u2]));
    await b.page.goto(url + "#/free", {waitUntil: "load"});
    await b.page.waitForFunction(() => location.hash === "#/free" && !!document.querySelector('[data-act="fr"][data-k="ivall"]'), null, {timeout: 8000}).catch(() => {});
    const fr = await b.page.evaluate(() => [...document.querySelectorAll('main [data-act="fr"]')].map(x => x.dataset.k + (x.disabled ? "!" : "")).join(" "));
    ok(fr === "ivall qa qt essay key coreall corewr wrev mock qb un asm", name + " 자유 연습 · 중요한 순서(면접 답 → 예상 질문 꼭 → 토크 대응 → 쓰기 → 바꿔 쓰기 → 문장 말하기 → 한자 → 모의 → 그 밖)이고 전부 열려 있음", fr);
    for (const k of ["ivall", "key", "wrev", "qa"]) {
      await b.page.goto(url + "#/free", {waitUntil: "load"});
      await b.page.waitForFunction(k => location.hash === "#/free" && !!document.querySelector('[data-act="fr"][data-k="' + k + '"]'), k, {timeout: 8000}).catch(() => {});
      await b.page.click('[data-act="fr"][data-k="' + k + '"]');
      const ses = await b.page.evaluate(() => { const S = window.__sakubun.S(); return {hash: location.hash, kind: S.sess && S.sess.kind, n: S.sess ? S.sess.steps.length - 1 : 0, g: S.sess ? S.sess.steps[0].g || "" : ""}; });
      ok(ses.hash === "#/run" && ses.n >= (k === "key" ? 5 : 18), name + " 자유 연습 · " + k + " 시작(" + ses.n + "단계)", JSON.stringify(ses));
    }
    await b.page.goto(url + "#/exam", {waitUntil: "load"});
    await b.page.waitForFunction(() => location.hash === "#/exam" && !!document.querySelector("main .essay"), null, {timeout: 8000}).catch(() => {});
    const ex = await b.page.evaluate(() => ({essay: !!document.querySelector("main .essay"), sent: document.querySelectorAll("main .sent").length, wide: document.documentElement.scrollWidth > document.documentElement.clientWidth, h: [...document.querySelectorAll("main .sec-h")].map(x => x.textContent.slice(0, 6)).join("|")}));
    ok(ex.essay && ex.sent >= 55 && !ex.wide && /만능 작문\|답이 '가방\|첫 문장을 \|면접 · 어\|면접 · 한/.test(ex.h), name + " 시험 날 볼 것 · 만능 작문 → 답이 '가방'인 주제 → 첫 문장을 외운 주제 → 어떤 말이 와도(반응하는 틀) → 면접 한 문장 답 → 인사·비상(가로 넘침 없음)", JSON.stringify(ex));
    ok(b.errs.length === 0, name + " 작문 변형 · (12/10) 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
    await b.ctx.close();
  }
}

async function testGloss(browser, name, url, lateState) {
  // 풀이: 자료 · 화면(아이패드 가로·세로, 폰) · 단계마다 보이는 때(답을 보기 전에는 안 보임)
  const a0 = await newPage(browser, {width: 1180, height: 820}, url, START + "T10:00:00");
  const info = await a0.page.evaluate(() => {
    const A = window.__sakubun, D = A.D, gl = D.gl || {}, gp = D.gp || {};
    const g = s => D.sents[s].ref || s;
    const dayOf = {};
    // 날짜표대로 처음 외우는 날(빌드와 같은 규칙)
    const rest = {}; ["b", "t", "i", "e"].forEach(k => { rest[k] = D.order.filter(x => D.units.find(u => u.id === x).kind === k); });
    Object.keys(D.days).sort().forEach(d => ["b", "t", "i", "e"].forEach(k => { const n = D.days[d][k] || 0; rest[k].splice(0, n).forEach(id => { dayOf[id] = d; }); }));
    const sents = []; D.units.forEach(u => u.s.forEach(s => sents.push([dayOf[u.id], s])));
    const miss = d => sents.filter(x => x[0] <= d && !gl[g(x[1])]).map(x => x[1]);
    const badCz = Object.keys(gl).filter(k => gl[k].cz.length && gl[k].cz.length !== D.sents[k].cloze.length);
    const badC = Object.keys(gl).filter(k => D.sents[k].chunks.length && gl[k].c.length !== D.sents[k].chunks.length);
    const badP = Object.keys(gl).filter(k => gl[k].g.some(x => !gp[x[0]] || gp[x[0]].u.indexOf(k) < 0));
    const qw = D.qw || {}, qplain = (D.qs || []).map(q => q.plain).concat(D.units.filter(u => u.q).map(u => u.q.plain));
    const qwMiss = qplain.filter(p => !qw[p]);
    return {n: Object.keys(gl).length, np: Object.keys(gp).length, miss7: miss(Object.keys(D.days).sort()[0]), missAll: miss("2026-12-12"), badCz, badC, badP, nqw: Object.keys(qw).length, qwMiss};
  });
  ok(info.miss7.length === 0, name + " · 풀이: 첫날(12/9) 외우는 문장에 풀이가 다 있음", info.miss7.join(","));
  ok(info.badCz.length === 0 && info.badC.length === 0 && info.badP.length === 0, name + " · 풀이 자료: 빈칸 한 줄 수 · 끊어 읽기 조각 수 · 문법 포인트가 맞음", JSON.stringify([info.badCz, info.badC, info.badP]));
  ok(info.qwMiss.length === 0, name + " · 질문 낱말: 질문(예상 질문 + 단위의 질문) 전부에 있음", info.qwMiss.slice(0, 5).join(" | "));
  console.log("  풀이 " + info.n + "문장 · 문법 포인트 " + info.np + " · 질문 낱말 " + info.nqw + (info.missAll.length ? " · 풀이 없는 문장 " + info.missAll.length : ""));
  await a0.ctx.close();
  const sizes = [["ipad-land", 1180, 820], ["ipad-port", 820, 1180], ["phone", 390, 844]];
  for (const [label, w, h] of sizes) {
    const a = await newPage(browser, {width: w, height: h}, url, START + "T10:00:00");
    // 단위 화면: 풀이를 전부 펼쳐도 넘침 없음 · 문장·뜻 줄 아래에 있음
    for (const r of ["#/u/b1", "#/u/i1", "#/u/i13", "#/u/e1", "#/u/t7", "#/u/t5", "#/u/i5"]) {
      await a.page.goto(url + r, {waitUntil: "load"});
      await a.page.waitForFunction(h => location.hash === h && document.querySelector("main .sent .gl"), r, {timeout: 8000}).catch(() => {});   // 웹킷은 # 만 바뀐 이동을 늦게 그림
      const res = await a.page.evaluate(() => {
        document.querySelectorAll("details.glx, details.gl-1").forEach(d => { d.open = true; });
        const over = document.documentElement.scrollWidth > window.innerWidth + 1;
        let overlap = 0, n = 0;
        document.querySelectorAll("main .sent").forEach(el => { const g = el.querySelector(":scope > .gl"), k = el.querySelector(":scope > .kr"), row = el.querySelector(":scope > .row");
          if (!g) return; n++; const t = g.getBoundingClientRect().top; if (t < k.getBoundingClientRect().bottom - 1 || t < row.getBoundingClientRect().bottom - 1) overlap++; });
        const wide = [...document.querySelectorAll(".gl *, .glq *")].filter(x => x.getBoundingClientRect().right > window.innerWidth + 1).length;
        return {over, overlap, n, wide};
      });
      ok(!res.over && res.wide === 0, name + " " + label + " · " + r + " 풀이를 다 펼쳐도 가로 넘침 없음", JSON.stringify(res));
      ok(res.n > 0 && res.overlap === 0, name + " " + label + " · " + r + " 풀이가 문장·뜻을 가리지 않음", JSON.stringify(res));
    }
    // 1일차를 풀면서 단계마다 검사(틀릴 확률 0.4: 틀린 때도 나오게)
    await a.page.goto(url + "#/", {waitUntil: "load"});
    await a.page.reload({waitUntil: "load"});   // 웹킷은 # 만 바뀐 이동을 늦게 처리할 때가 있어서 새로 엶
    await a.page.waitForSelector("main h1");
    const log = await a.page.evaluate(solverSrc(), {wrong: 0.4, seed: 3, gl: true});
    ok(log.gl.n > 20 && log.gl.bad.length === 0, name + " " + label + " · 1일차 단계마다 풀이가 맞는 때에 보임(" + log.gl.n + "곳)", log.gl.bad.slice(0, 4).join(" | ") + " · 단계 " + log.steps + " · 세션 " + log.sessions.length + " · " + log.h1);
    ok(log.overflow.length === 0, name + " " + label + " · 1일차(풀이 포함) 가로 넘침 없음", [...new Set(log.overflow)].join(","));
    ok(a.errs.length === 0, name + " " + label + " · 풀이 화면 스크립트 오류 0", a.errs.slice(0, 3).join(" | "));
    await a.ctx.close();
    if (lateState && label !== "phone") {
      const b = await newPage(browser, {width: w, height: h}, url, LATE + "T10:00:00", lateState);
      const lg = await b.page.evaluate(solverSrc(), {wrong: 0.4, seed: 4, gl: true});
      ok(lg.gl.bad.length === 0, name + " " + label + " · 12/10 단계마다 풀이가 맞는 때에 보임(" + lg.gl.n + "곳)", lg.gl.bad.slice(0, 4).join(" | "));
      ok(b.errs.length === 0, name + " " + label + " · 12/10 풀이 스크립트 오류 0", b.errs.slice(0, 3).join(" | "));
      await b.ctx.close();
    }
  }
}

async function shots(browser, name, url, lateState) {
  fs.mkdirSync(SHOTS, {recursive: true});
  for (const [label, w, h] of [["land", 1180, 820], ["port", 820, 1180]]) {
    const a = await newPage(browser, {width: w, height: h}, url, "2026-11-24T10:00:00");
    const snap = async n => { await a.page.waitForTimeout(350); await a.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-" + n + ".png"), fullPage: false}); };
    await snap("00-before");
    await setNow(a.page, START + "T10:00:00");
    await snap("01-first");
    await a.page.click('main [data-act="next"]');
    const seen = {};
    let sessions = 0;
    for (let i = 0; i < 400; i++) {
      const st = await a.page.evaluate(() => { const S = window.__sakubun.S(); const s = S.sess && S.sess.steps[S.sess.pos]; return s ? {t: s.t, ph: s.ph, shown: s.shown} : null; });
      if (!st) break;
      if (st.t === "done") { if (!seen.done) { seen.done = 1; await snap("done"); } if (++sessions >= 2) break; await a.page.click('.bar [data-act="next"]'); continue; }
      const key = st.t + (st.t === "hw" ? st.ph : "");
      if (!seen[key]) { seen[key] = 1; await snap(key); }
      if (st.t === "view") await a.page.click('[data-act="pass"]');
      else if (st.t === "hw") { if (await a.page.$('[data-act="hw-next"]')) await a.page.click('[data-act="hw-next"]'); else await a.page.click('[data-act="ok"]'); }
      else if (st.t === "cloze") { await a.page.click('.opt[data-i="' + (seen.clozeFb ? 0 : 1) + '"]'); if (!seen.clozeFb) { seen.clozeFb = 1; await snap("cloze-fb"); } await a.page.click('.bar [data-act="next"]'); }
      else if (st.t === "order") {
        const n = await a.page.evaluate(() => { const S = window.__sakubun.S(); return window.__sakubun.D.sents[S.sess.steps[S.sess.pos].s].chunks.length; });
        for (let k = 0; k < n; k++) { await a.page.click('.pool .chip[data-i="' + k + '"]'); if (k === 1 && !seen.orderMid) { seen.orderMid = 1; await snap("order-mid"); } }
        await a.page.click('[data-act="o-check"]'); if (!seen.orderFb) { seen.orderFb = 1; await snap("order-fb"); } await a.page.click('.bar [data-act="next"]');
      } else if (st.t === "recall") { await a.page.click('[data-act="r-show"]'); if (!seen.recallShown) { seen.recallShown = 1; await snap("recall-shown"); } await a.page.click('[data-act="ok"]'); }
      else if (st.t === "speak") { await a.page.click('[data-act="s-show"]'); if (!seen.speakShown) { seen.speakShown = 1; await snap("speak-shown"); } await a.page.click('[data-act="ok"]'); }
      else break;
    }
    await a.page.goto(url, {waitUntil: "load"}); await snap("home-day1");
    await a.page.goto(url + "#/list", {waitUntil: "load"}); await a.page.waitForTimeout(150); await snap("list");
    await a.page.goto(url + "#/words", {waitUntil: "load"}); await a.page.waitForTimeout(150); await snap("words");
    await a.page.goto(url + "#/set", {waitUntil: "load"}); await a.page.waitForTimeout(150); await snap("set");
    await a.ctx.close();
    if (lateState) {
      const b = await newPage(browser, {width: w, height: h}, url, LATE + "T10:00:00", lateState);
      await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-home-late.png"), fullPage: true});
      await setNow(b.page, "2026-12-11T10:00:00");
      await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-home-1211.png")});
      await b.page.goto(url + "#/plan", {waitUntil: "load"}); await b.page.waitForTimeout(150);
      await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-plan.png"), fullPage: true});
      await b.page.goto(url, {waitUntil: "load"}); await setNow(b.page, LATE + "T10:00:00");
      await b.page.goto(url + "#/free", {waitUntil: "load"}); await b.page.waitForTimeout(150);
      await b.page.click('[data-act="fr"][data-k="essay"]'); await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-essay0.png")});
      await b.page.click('[data-act="e-start"]'); await b.page.waitForTimeout(1300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-essay1.png")});
      await b.page.click('[data-act="e-done"]'); await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-essay2.png"), fullPage: true});
      await b.page.click('[data-act="ok"]');
      await b.page.goto(url + "#/free", {waitUntil: "load"}); await b.page.waitForTimeout(150);
      await b.page.click('[data-act="fr"][data-k="asm"]'); await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-pick.png")});
      await b.page.goto(url + "#/exam", {waitUntil: "load"}); await b.page.waitForTimeout(150); await b.page.waitForTimeout(300); await b.page.screenshot({path: path.join(SHOTS, name + "-" + label + "-exam.png")});
      await b.ctx.close();
    }
  }
}

async function testAudio(browser, url) {
  const data = fs.readFileSync(path.join(SITE, "data.js"), "utf8");
  const hs = [...new Set((data.match(/"auk?":"([0-9a-f]+)"/g) || []).map(x => x.replace(/^"auk?":"/, "").replace(/"$/, "")))];
  const pkm = data.match(/"pk":(\{"i":\{.*?\}\})/);
  if (pkm) {   // 미리 보기 판: 음성이 묶음 파일(audio/p번호.mp3)에 들어 있음
    const idx = JSON.parse(pkm[1]).i, size = {};
    const bad = hs.filter(h => {
      const x = idx[h];
      if (!x) return true;
      const p = path.join(SITE, "audio", "p" + x[0] + ".mp3");
      if (!(x[0] in size)) size[x[0]] = fs.existsSync(p) ? fs.statSync(p).size : -1;
      return x[2] < 1500 || x[1] + x[2] > size[x[0]];
    });
    ok(bad.length === 0, "음성 묶음에 빠진 것 0 (참조 " + hs.length + "개 · 묶음 " + Object.keys(size).length + "개)", "없음 " + bad.length);
    if (bad.length) return;
  } else {
    const missing = hs.filter(h => !fs.existsSync(path.join(SITE, "audio", h + ".mp3")) || fs.statSync(path.join(SITE, "audio", h + ".mp3")).size < 1500);
    ok(missing.length === 0, "음성 파일 누락 0 (참조 " + hs.length + "개)", "없음 " + missing.length);
    const extra = fs.readdirSync(path.join(SITE, "audio")).filter(f => f.endsWith(".mp3") && hs.indexOf(f.slice(0, -4)) < 0);
    ok(extra.length === 0, "안 쓰는 음성 파일 0", extra.length + "개");
    if (missing.length) return;
  }
  const {ctx, page, errs} = await newPage(browser, {width: 1180, height: 820}, url + "#/u/b1", START + "T10:00:00");
  await page.click('.sent [data-act="play"]');
  const playing = await page.evaluate(() => new Promise(res => { let n = 0; const t = setInterval(() => { const a = document.querySelector("audio"); n++; if (n > 40) { clearInterval(t); res("timeout"); } }, 100); setTimeout(() => { clearInterval(t); res("checked"); }, 1500); }));
  ok(playing === "checked" && errs.length === 0, "문장 듣기 버튼 · 오류 0", errs.join("|"));
  await ctx.close();
}

async function testSW(browser, name) {
  // 서비스 워커: 한 번 연 뒤 음성을 전부 받아 두면 인터넷이 없어도(여기서는 서버를 꺼서) 열리고 소리가 남
  const own = await serve();
  const url = own.url;
  const {ctx, page, errs} = await newPage(browser, {width: 1180, height: 820}, url, START + "T10:00:00");
  const has = await page.evaluate(() => "serviceWorker" in navigator);
  if (!has) { console.log("  (" + name + ": 서비스 워커 없음 — 건너뜀)"); await ctx.close(); own.srv.close(); return; }
  try { await page.evaluate(() => navigator.serviceWorker.ready); } catch (e) {}
  await page.reload({waitUntil: "load"});
  const ctl = await page.evaluate(() => !!navigator.serviceWorker.controller);
  ok(ctl, name + " · 서비스 워커가 페이지를 맡음");
  await page.goto(url + "#/set", {waitUntil: "load"}); await page.waitForTimeout(150);
  await page.click('[data-act="dl"]');
  await page.waitForFunction(() => /다 받아 두었어요|받지 못한/.test(document.getElementById("dlmsg").textContent), null, {timeout: 120000});
  const msg = await page.$eval("#dlmsg", el => el.textContent);
  ok(/다 받아 두었어요/.test(msg), name + " · 음성 전부 받기", msg);
  await new Promise(r => { own.srv.closeAllConnections && own.srv.closeAllConnections(); own.srv.close(r); });
  await page.goto(url + "?offline=1", {waitUntil: "load"}).catch(() => {});
  const h1 = await page.evaluate(() => ((document.querySelector("header.top") || {}).textContent || "") + " / " + ((document.querySelector("h1") || {}).textContent || "")).catch(() => "(안 열림)");
  ok(/작문·면접/.test(h1) && / \/ ./.test(h1), name + " · 서버를 꺼도 다시 열림", h1);
  const played = await page.evaluate(async () => {
    const D = window.__sakubun.D, h = D.sents[D.units[0].s[0]].au;
    try { const r = await fetch("audio/" + h + ".mp3"); return r.ok ? (await r.blob()).size : -r.status; } catch (e) { return -1; }
  }).catch(() => -2);
  ok(played > 1500, name + " · 서버를 꺼도 음성 파일이 나옴", String(played));
  ok(errs.length === 0, name + " · 서비스 워커 시험 스크립트 오류 0", errs.slice(0, 3).join(" | "));
  await ctx.close();
}

(async () => {
  const {srv, url} = await serve();
  const engines = [["WebKit", () => pw.webkit.launch()], ["Chrome", () => pw.chromium.launch({channel: "chrome"})]];
  for (const [name, launch] of engines) {
    const browser = await launch();
    console.log("== " + name + " ==");
    let late = null;
    if (WHAT === "all" || WHAT === "course" || WHAT === "layout" || WHAT === "shots" || WHAT === "q" || WHAT === "gloss" || WHAT === "back" || WHAT === "var" || WHAT === "round") {
      // 12/9를 표대로 진행한 상태를 뒤쪽 화면 검사에 씀
      const c = await newPage(browser, {width: 1180, height: 820}, url, START + "T10:00:00");
      await runDays(c.page, dayList(START, "2026-12-09"), 0.1, 11);
      late = await c.page.evaluate(() => localStorage.getItem("sakubun-v6"));
      await c.ctx.close();
    }
    if (WHAT === "all" || WHAT === "course") {
      const show = name === "WebKit";
      await testCourse(browser, url, 0.15, show);
      await testCourse(browser, url, 0, false);
      await testSlip(browser, url, "하루 밀림(12/9)", ["2026-12-09"], {blocks: "2026-12-10", all: "2026-12-10"}, show);
      await testSlip(browser, url, "하루 밀림(12/10)", ["2026-12-10"], {blocks: "2026-12-09", all: "2026-12-09"}, show);
    }
    if (WHAT === "all" || WHAT === "resume") await testResume(browser, url);
    if (WHAT === "all" || WHAT === "q") await testQ(browser, url, late);
    if (WHAT === "all" || WHAT === "layout") await testLayout(browser, name, url, late);
    if (WHAT === "all" || WHAT === "gloss") await testGloss(browser, name, url, late);
    if (WHAT === "all" || WHAT === "back") await testBack(browser, name, url, late);
    if (WHAT === "all" || WHAT === "seven") { await testSeven(browser, name, url); await testReplan(browser, name, url); }
    if (WHAT === "all" || WHAT === "round") await testRound(browser, name, url, late);
    if (WHAT === "all" || WHAT === "var") await testVar(browser, name, url, late);
    if (WHAT === "shots") await shots(browser, name, url, late);
    if (WHAT === "all" || WHAT === "audio") await testAudio(browser, url);
    if (WHAT === "all" || WHAT === "sw") await testSW(browser, name);
    await browser.close();
  }
  srv.close();
  console.log("\n통과 " + pass + " · 실패 " + fail);
  if (fail) { fails.forEach(f => console.log(" ✕ " + f)); process.exit(1); }
})().catch(e => { console.error(e); process.exit(2); });
