#!/usr/bin/env python3
"""외울 문장 풀이(끊어 읽기 · 문법 · 단어) 만들기 + 기계 검사.

build.py 가 build(...)를 불러 D.gl · D.gp 를 만듦. 혼자 돌리면 site/data.js 의 문장으로 검사만 함:
    python3 src/tools/gloss.py [site/data.js]
"""
import json, os, re, sys, unicodedata, warnings

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "src")
KANJI = re.compile(r"[㐀-䶿一-鿿豈-﫿々〆ヶ]")
KATA = re.compile(r"[ァ-ヺヽヾ]")
LAT = re.compile(r"[A-Za-z]")
MK = re.compile(r"\[([^\[\]|]+)\|([^\[\]|]+)\]")
QT = re.compile(r"「([^「」]*)」")
RUBY = re.compile(r"<ruby>(.*?)<rt>(.*?)</rt></ruby>")
HANGUL = re.compile(r"[가-힣]")
SEP = re.compile(r"[→＋+・、。，,（）()〜~ 　]+")
# 처음 나오는 곳에서 바로 풀어 써야 하는 문법 용어(괄호 설명이 바로 뒤따라야 함)
TERMS = ["て형", "ます형", "た형", "사전형", "보통체", "い형용사", "な형용사", "가능형", "수동형", "사역형", "ない형"]


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


SMALL = re.compile(r"[ァィゥェォッャュョヮ・、 　〜]+")
PH = re.compile(r"(?<![A-Za-z])[AB](?![A-Za-z])")   # 「A より B」의 A·B 는 자리 표시


def need_read(s):
    s = PH.sub("", s)
    if SMALL.fullmatch(s):   # 작은 글자 하나하나를 말할 때(「ッ」)는 읽기 없이
        return False
    return bool(KANJI.search(s) or KATA.search(s) or LAT.search(s))


def fields(line):
    """「|」로 칸 나누기(칸 안의 [한자|읽기] 표시는 그대로)."""
    out, cur, d = [], "", 0
    for c in line:
        if c == "[":
            d += 1
        elif c == "]":
            d -= 1
        if c == "|" and d == 0:
            out.append(cur)
            cur = ""
        else:
            cur += c
    out.append(cur)
    return out


def toks(h):
    """문장 html → [(글자, 읽기|None)]. 루비 밖 글자는 한 글자씩."""
    out, pos = [], 0
    for m in RUBY.finditer(h):
        out += [(c, None) for c in h[pos:m.start()]]
        out.append((m.group(1), m.group(2)))
        pos = m.end()
    out += [(c, None) for c in h[pos:]]
    return out


def tok_html(t):
    return esc(t[0]) if t[1] is None else "<ruby>%s<rt>%s</rt></ruby>" % (esc(t[0]), esc(t[1]))


def cut(tk, text, frag):
    """문장 안의 frag 자리를 루비 경계에 맞춰 잘라 낸 토큰들. 경계가 안 맞거나 없으면 None."""
    i = text.find(frag)
    while i >= 0:
        j, pos, out = i + len(frag), 0, []
        for t in tk:
            a, b = pos, pos + len(t[0])
            pos = b
            if b <= i:
                continue
            if a >= j:
                break
            if a < i or b > j:
                out = None
                break
            out.append(t)
        if out:
            return out
        i = text.find(frag, i + 1)
    return None


class Ctx:
    def __init__(self, se=None):
        self.html = se["html"] if se else ""
        self.plain = se["plain"] if se else ""
        self.tk = toks(self.html) if se else []


class Gloss:
    def __init__(self):
        self.errors, self.warns, self.pairs = [], [], []   # pairs: (글, 읽기, 어디) — 사전 읽기와 맞춰 볼 것

    def err(self, m):
        self.errors.append(m)

    def warn(self, m):
        self.warns.append(m)

    def frag(self, f, ctx, where):
        if MK.search(f):
            rest = MK.sub("", f)
            if need_read(rest):
                self.err("「%s」: 읽기 표시가 빠진 한자·가타카나 (%s)" % (f, where))
            self.pairs.append((MK.sub(r"\1", f), MK.sub(r"\2", f), where))
            return MK.sub(lambda m: "<ruby>%s<rt>%s</rt></ruby>" % (m.group(1), m.group(2)), esc(f))
        if not need_read(f):
            return esc(f)
        t = cut(ctx.tk, ctx.plain, f) if ctx and ctx.plain else None
        if t:
            return "".join(tok_html(x) for x in t)
        self.err("「%s」: 문장에 없는 말인데 읽기 표시가 없음 (%s)" % (f, where))
        return esc(f)

    def text(self, s, ctx, where):
        """한국어 설명 → html. 일본어는 「」 안에만."""
        if s.count("「") != s.count("」"):
            self.err("괄호 「」 짝이 안 맞음 (%s): %s" % (where, s))
        out, pos = [], 0
        for m in QT.finditer(s):
            out.append(self.outside(s[pos:m.start()], where))
            out.append('<span class="ja">「' + self.frag(m.group(1), ctx, where) + "」</span>")
            pos = m.end()
        out.append(self.outside(s[pos:], where))
        return "".join(out)

    def outside(self, s, where):
        if KANJI.search(s) or KATA.search(s) or MK.search(s):
            self.err("「」 밖에 한자·가타카나·읽기 표시 (%s): %s" % (where, s))
        if re.search(r"[ぁ-ゖ]", s) and not re.fullmatch(r"[^ぁ-ゖ]*(?:[ぁ-ゖ]+(?:형|단|형용사|소리)[^ぁ-ゖ]*)*", s):
            self.warn("「」 밖 히라가나 (%s): %s" % (where, s))
        return esc(s)

    # ── 낱말 ──
    def word_ruby(self, w, r, where):
        runs = re.findall(r"[ぁ-ゖ]+|[^ぁ-ゖ]+", w)
        if not any(need_read(x) for x in runs):
            return esc(w), []
        pat = "^" + "".join("(.+?)" if need_read(x) else re.escape(x) for x in runs) + "$"
        m = re.match(pat, r)
        if not m:
            self.err("낱말 읽기가 글자와 안 맞음: %s|%s (%s)" % (w, r, where))
            return esc(w), []
        out, gi, parts = [], 0, []
        for x in runs:
            if need_read(x):
                gi += 1
                out.append("<ruby>%s<rt>%s</rt></ruby>" % (esc(x), esc(m.group(gi))))
                parts.append((x, m.group(gi)))
            else:
                out.append(esc(x))
        return "".join(out), parts


def dueum(syl):
    """두음 법칙: 렬→열, 녀→여, 로→노 …"""
    c = ord(syl) - 0xAC00
    if c < 0 or c > 11171:
        return syl
    ini, med, fin = c // 588, (c % 588) // 28, c % 28
    yi = med in (2, 6, 7, 12, 17, 20)   # ㅑ ㅕ ㅖ ㅛ ㅠ ㅣ
    if ini == 5:            # ㄹ
        ini = 11 if yi else 2
    elif ini == 2 and yi:   # ㄴ
        ini = 11
    return chr(0xAC00 + ini * 588 + med * 28 + fin)


def word_row(G, line, ctx, where0, wb, hand, HK):
    """낱말 한 줄 "w|r|m|hj|note|k" → [w_html, 뜻, 한자음, 메모 html, 한자 표기 html, 표시들] (틀리면 None)."""
    f = fields(line)
    if len(f) < 3 or len(f) > 6:
        G.err("%s: 낱말 칸 수가 틀림: %s" % (where0, line))
        return None
    f += [""] * (6 - len(f))
    w, r, m, hj, note, k = f
    where = "%s 낱말 %s" % (where0, w)
    if re.search(r"[ァ-ヶ]", r):
        G.err("%s: 읽기는 히라가나로" % where)
    wh, parts = G.word_ruby(w, r, where)
    kh = ""
    if k:
        if k == w:
            G.err("%s: 한자 표기 칸이 낱말과 같음" % where)
        kh, _ = G.word_ruby(k, r, where + " 한자")
    # 사전 읽기와 맞춰 보기 + 문장(질문)의 후리가나와 맞춰 보기
    if not LAT.search(w):
        G.pairs.append((k or w, r, where))
    for x, rr in parts:
        t = cut(ctx.tk, ctx.plain, x)
        if t and all(y[1] is not None or not need_read(y[0]) for y in t):
            sr = "".join(y[1] if y[1] is not None else y[0] for y in t)
            if hira(sr) != hira(rr):
                G.warn("%s: 낱말 읽기 「%s」(%s) ≠ 문장의 후리가나(%s)" % (where, x, rr, sr))
    # 한국 한자음(대조 자료가 있을 때만: 작업 폴더의 gloss.py 단독 검사)
    kj = [c for c in (k or w) if KANJI.match(c)]
    if hj and not kj:
        G.err("%s: 한자가 없는 낱말에 한자음" % where)
    if hj and HK:
        syl = HANGUL.findall(hj)
        if len(syl) != len(kj) or len(syl) != len(hj):
            G.err("%s: 한자음 글자 수(%s)가 한자 수(%d)와 다름" % (where, hj, len(kj)))
        else:
            for i, (c, s_) in enumerate(zip(kj, syl)):
                ref = HK.get(c)
                if not ref:
                    G.warn("%s: 한자 %s 의 음을 대조할 자료 없음(%s)" % (where, c, s_))
                    continue
                eum = [x.split()[-1] for x in re.split(r"[,/]", ref) if x.strip()]
                okset = set(eum) | ({dueum(e) for e in eum} if i == 0 else set())
                if s_ not in okset:
                    G.err("%s: 한자음 %s 의 %s ≠ 자료(%s)" % (where, hj, s_, ref))
    marks = sorted(wb.get((w, r), set()) | (wb.get((k, r), set()) if k else set()), key=lambda x: ("기본", "N3", "N2").index(x) if x in ("기본", "N3", "N2") else 9)
    if (w, r) in hand or (k and (k, r) in hand):
        marks.append("손글씨")
    return [wh, m, hj, G.text(note, ctx, where) if note else "", kh, marks]


def build_qw(qitems, QW, wordbank=None, hand=None, hanja=None, G=None):
    """질문 낱말: qitems = {질문 id 또는 "u:단위": {"plain", "html"}} → {질문 글(plain): [낱말 줄, ...]}."""
    G = G or Gloss()
    wb = {}
    for x in wordbank or []:
        wb.setdefault((x["w"], hira(x["r"])), set()).update(x["s"])
    hand = hand or set()
    HK = (hanja or {}).get("kanji", {})
    out = {}
    for key, lines in QW.items():
        q = qitems.get(key)
        if not q:
            G.err("질문 낱말: 없는 질문 %s" % key)
            continue
        ctx = Ctx(q)
        rows = [r for r in (word_row(G, line, ctx, "질문 " + key, wb, hand, HK) for line in lines) if r]
        if rows:
            if q["plain"] in out and out[q["plain"]] != rows:
                G.warn("질문 낱말: 같은 질문 글에 다른 목록 %s" % key)
            out[q["plain"]] = rows
    missing = [k for k, q in qitems.items() if q["plain"] not in out]
    if missing:
        G.warn("질문 낱말이 없는 질문 %d개: %s" % (len(missing), " ".join(missing[:12])))
    return out, G


def build(sents, seq, GL, GP, wordbank=None, hand=None, hanja=None, off=()):
    """sents: D.sents · seq: [(문장 id)] 날짜표 순서 · GL/GP: 풀이 원본 · wordbank: [{w,r,s}] · hand: {(w,r)} 손으로 쓸 낱말."""
    G = Gloss()
    wb = {}
    for x in wordbank or []:
        wb.setdefault((x["w"], hira(x["r"])), set()).update(x["s"])
    hand = hand or set()
    HK = (hanja or {}).get("kanji", {})

    # 날짜표 순서(다시 쓰는 문장은 원래 문장으로)
    order, seen = [], set()
    for sid in seq:
        g = sents[sid].get("ref") or sid
        if g not in seen:
            seen.add(g)
            order.append(g)
    pos = {g: i for i, g in enumerate(order)}
    for gid in GL:
        if gid in off:      # 10판: 일정에서 뺀 면접 문장(풀이는 원본에 남겨 둠)
            continue
        if gid not in sents:
            G.err("풀이가 있는데 문장이 없음: %s" % gid)
        elif sents[gid].get("ref"):
            G.err("다시 쓰는 문장에 풀이를 따로 달았음(원래 문장에 달 것): %s" % gid)
        elif gid not in pos:
            G.err("날짜표에 없는 문장: %s" % gid)
    for pid, p in GP.items():
        for k in ("n", "f", "m", "pair"):
            if p.get(k):
                G.text(p[k], None, "포인트 %s.%s" % (pid, k))

    gl, uses = {}, {}
    for gid in sorted((g for g in GL if g in pos), key=lambda g: pos[g]):
        src, se, ctx = GL[gid], sents[gid], Ctx(sents[gid])
        out = {}
        # ① 끊어 읽기
        if src["ko"] is not None:
            if not se["chunks"]:
                G.err("%s: 어순 조각이 없는 문장인데 ko= 로 씀(ch= 로 나눌 것)" % gid)
            elif len(src["ko"]) != len(se["chunks"]):
                G.err("%s: 끊어 읽기 뜻 %d개 ≠ 조각 %d개" % (gid, len(src["ko"]), len(se["chunks"])))
            out["c"] = [[c["h"], k] for c, k in zip(se["chunks"], src["ko"])]
            kos = src["ko"]
        else:
            if "".join(j for j, _ in src["ch"]) != se["plain"]:
                G.err("%s: 직접 나눈 덩어리를 이으면 원문과 다름" % gid)
            c = []
            for j, k in src["ch"]:
                t = cut(ctx.tk, ctx.plain, j)
                if not t:
                    G.err("%s: 덩어리 「%s」가 후리가나 경계와 안 맞음" % (gid, j))
                c.append(["".join(tok_html(x) for x in t) if t else esc(j), k])
            out["c"] = c
            kos = [k for _, k in src["ch"]]
        if re.sub(r"\s+", "", " ".join(kos)) != re.sub(r"\s+", "", se["ko"]):
            G.err("%s: 끊어 읽기 뜻을 이으면 기존 뜻과 다름\n      기존: %s\n      이음: %s" % (gid, se["ko"], " ".join(kos)))
        # ② 문법
        out["g"] = []
        pids = [p for p, _ in src["g"]]
        if len(set(pids)) != len(pids):
            G.err("%s: 같은 문법 포인트를 두 번 씀" % gid)
        for pid, here in src["g"]:
            if pid not in GP:
                G.err("%s: 없는 문법 포인트 %s" % (gid, pid))
                continue
            out["g"].append([pid, G.text(here, ctx, "%s 문법 %s" % (gid, pid))])
            uses.setdefault(pid, []).append(gid)
        # ③ 단어
        ws = [r for r in (word_row(G, line, ctx, gid, wb, hand, HK) for line in src["w"]) if r]
        out["w"] = ws
        # ④ 쓸 때 조심
        out["care"] = G.text(src["care"], ctx, gid + " 조심") if src["care"] else ""
        # 빈칸 한 줄
        if src["cz"] and len(src["cz"]) != len(se["cloze"]):
            G.err("%s: 빈칸 한 줄 %d개 ≠ 빈칸 %d개" % (gid, len(src["cz"]), len(se["cloze"])))
        out["cz"] = []
        for i, line in enumerate(src["cz"]):
            h = G.text(line, ctx, "%s 빈칸%d" % (gid, i + 1))
            if i < len(se["cloze"]):
                opts = [re.sub(r"<rt>.*?</rt>|<[^>]+>", "", o) for o in se["cloze"][i]["opts"]]
                inq = [MK.sub(r"\1", q) for q in QT.findall(line)]
                if not any(opts[0] in q for q in inq):
                    G.err("%s 빈칸%d: 한 줄에 정답 「%s」가 없음" % (gid, i + 1, opts[0]))
                for o in opts[1:]:
                    if not any(o == q or q.startswith(o) for q in inq):
                        G.warn("%s 빈칸%d: 한 줄에 다른 보기 「%s」 설명이 없음" % (gid, i + 1, o))
            out["cz"].append(h)
        if se["cloze"] and not src["cz"]:
            G.warn("%s: 빈칸 한 줄 없음" % gid)
        gl[gid] = out

    gp = {}
    for pid, p in GP.items():
        if pid not in uses:
            continue
        gp[pid] = {"n": G.text(p["n"], None, pid + ".n"), "f": G.text(p["f"], None, pid + ".f"), "m": G.text(p["m"], None, pid + ".m"),
                   "p": G.text(p["pair"], None, pid + ".pair") if p.get("pair") else "", "u": uses[pid]}
    # 용어는 처음 나오는 곳에서 바로 풀어 쓰기(날짜표 순서로 처음 펼쳐지는 설명)
    firsts = sorted(gp, key=lambda pid: pos[gp[pid]["u"][0]])
    for term in TERMS:
        for pid in firsts:
            p = GP[pid]
            s = " ".join([p["f"], p["m"], p.get("pair", "")])
            i = s.find(term)
            if i >= 0:
                if not s[i + len(term):].startswith("("):
                    G.warn("용어 「%s」가 처음 나오는 %s(%s)에서 바로 풀어 쓰지 않음" % (term, pid, gp[pid]["u"][0]))
                break
    unused = sorted(set(GP) - set(uses))
    return gl, gp, G, unused, order


def dict_check(pairs):
    """[한자|읽기] 표시와 낱말 읽기를 사전(OpenJTalk) 읽기와 비교. 다른 것만 돌려줌(사람이 다시 볼 목록)."""
    warnings.filterwarnings("ignore")
    sys.path.insert(0, os.path.join(SRC, "tools"))
    from check_reading import phon
    bad, seen = [], set()
    for t, r, where in pairs:
        ts, rs = [x for x in SEP.split(t) if x], [x for x in SEP.split(r) if x]
        if len(ts) != len(rs):
            bad.append((t, r, where, "나눈 수가 다름"))
            continue
        for a, b in zip(ts, rs):
            if (a, b) in seen or not need_read(a):
                continue
            seen.add((a, b))
            try:
                if phon(hira(b)) != phon(a):
                    import pyopenjtalk
                    bad.append((a, b, where, hira(pyopenjtalk.g2p(a, kana=True))))
            except Exception as e:
                bad.append((a, b, where, "ERR %s" % e))
    return bad


def plan_seq(days, order, U):
    """날짜표대로 처음 외우는 순서 [(날짜, 단위, 문장)]. 앱의 newUnitsFor 와 같은 규칙(종류별로 그날 몫만큼 order 순서대로)."""
    rest = {k: [x for x in order if U[x]["kind"] == k] for k in "btie"}
    out = []
    for d in sorted(days):
        got = []
        for k in "btie":
            q = days[d].get(k, 0)
            got += rest[k][:q]
            rest[k] = rest[k][q:]
        got.sort(key=order.index)
        for uid in got:
            out += [(d, uid, s) for s in U[uid]["s"]]
    return out


def load_src():
    sys.path.insert(0, os.path.join(SRC, "content"))
    import c4_gp
    from c4_gloss import GL
    import importlib
    for name in sorted(os.listdir(os.path.join(SRC, "content"))):
        if re.fullmatch(r"c4_gl_[a-z0-9]+\.py", name):
            importlib.import_module(name[:-3])
    return GL, c4_gp.GP


def load_qw():
    sys.path.insert(0, os.path.join(SRC, "content"))
    import c4_qw
    return c4_qw.QW


def q_items(D_qs, units):
    """질문 낱말을 붙일 질문들: 질문 목록 + 단위의 질문(목록에 없는 것만 "u:단위")."""
    items = {q["id"]: {"plain": q["plain"], "html": q["html"]} for q in D_qs}
    have = {q["plain"] for q in D_qs}
    for u in units:
        if u.get("q") and u["q"]["plain"] not in have:
            items["u:" + u["id"]] = {"plain": u["q"]["plain"], "html": u["q"]["html"]}
    return items


def main():
    path = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("-") else os.path.join(ROOT, "site", "data.js")
    s = open(path, encoding="utf-8").read()
    D, _ = json.JSONDecoder().raw_decode(s[len("window.DATA="):])
    GL, GP = load_src()
    seq = [x[2] for x in plan_seq(D["days"], D["order"], {u["id"]: u for u in D["units"]})]
    UU = {u["id"]: u for u in D["units"]}
    seq += [sid for uid in (D.get("skip") or []) for sid in UU[uid]["s"] if sid not in seq]   # 일정에서 뺀 주제(7판)는 맨 뒤
    wb = json.load(open(os.path.join(SRC, "content", "wordbank.json"), encoding="utf-8"))
    hand = {(w["w"], w["r"]) for w in D["words"]}
    hp = os.path.join(ROOT, "review", "gloss", "hanja_ref.json")   # 한자음 대조 자료(작업 폴더에만 있음)
    hj = json.load(open(hp, encoding="utf-8")) if os.path.exists(hp) else None
    if hj is None:
        print("  ※ 한자음 대조 자료가 없어서 한자음 검사는 건너뜀")
    gl, gp, G, unused, order = build(D["sents"], seq, GL, GP, wb, hand, hj, off=set(D.get("off") or []))
    qw, G = build_qw(q_items(D["qs"], D["units"]), load_qw(), wb, hand, hj, G)
    print("풀이 문장 %d · 문법 포인트 %d(목록 %d, 안 쓰임 %d) · 질문 낱말 %d" % (len(gl), len(gp), len(GP), len(unused), len(qw)))
    for e in G.errors:
        print("  ✕", e)
    for w in G.warns:
        print("  ·", w)
    if "--dict" in sys.argv:
        bad = dict_check(G.pairs)
        print("사전 읽기와 다른 것 %d" % len(bad))
        for a, b, where, d in bad:
            print("  ?", a, "|", b, "| 사전:", d, "|", where)
    if "--dump" in sys.argv:
        json.dump({"gl": gl, "gp": gp}, open("/tmp/gloss_dump.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sys.exit(1 if G.errors else 0)


if __name__ == "__main__":
    main()
