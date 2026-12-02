#!/usr/bin/env python3
"""검수용 문서 만들기: 풀이를 사람이 읽기 쉬운 글(漢字(よみ))로 풀어 씀.
python3 src/tools/gloss_review.py 날짜(12-06,12-07 …) 출력.md [--gp]"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gloss as GLS

ROOT = GLS.ROOT


def txt(h):
    h = re.sub(r"<ruby>(.*?)<rt>(.*?)</rt></ruby>", lambda m: m.group(1) if m.group(1) == m.group(2) else "%s(%s)" % (m.group(1), m.group(2)), h)
    h = re.sub(r"<[^>]+>", "", h)
    return h.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"')


def main():
    days = sys.argv[1].split(",")
    out = sys.argv[2]
    s = open(os.path.join(ROOT, "site", "data.js"), encoding="utf-8").read()
    D, _ = json.JSONDecoder().raw_decode(s[len("window.DATA="):])
    GL, GP = GLS.load_src()
    seq = json.load(open(os.path.join(ROOT, "review", "gloss", "seq.json")))
    wb = json.load(open(os.path.join(ROOT, "src", "content", "wordbank.json"), encoding="utf-8"))
    hand = {(w["w"], w["r"]) for w in D["words"]}
    gl, gp, G, unused, order = GLS.build(D["sents"], [x["s"] for x in seq], GL, GP, wb, hand, None)
    SE, U = D["sents"], {u["id"]: u for u in D["units"]}
    L = []
    if "--gp" in sys.argv:
        L.append("# 문법 포인트 목록(처음 나오는 문장에서 '꼴 · 뜻 · 헷갈리는 짝'을 펼쳐 보여 줌)\n")
        for pid in sorted(gp, key=lambda p: order.index(gp[p]["u"][0])):
            p = gp[pid]
            L.append("## [%s] %s   (처음: %s · 쓰인 문장 %d)" % (pid, txt(p["n"]), p["u"][0], len(p["u"])))
            L.append("- 꼴: " + txt(p["f"]))
            L.append("- 뜻: " + txt(p["m"]))
            if p["p"]:
                L.append("- 헷갈리는 짝: " + txt(p["p"]))
            L.append("")
    seen = set()
    for x in seq:
        if x["d"] not in ["2026-" + d for d in days]:
            continue
        sid = x["s"]
        gid = SE[sid].get("ref") or sid
        if gid in seen or gid not in gl:
            continue
        seen.add(gid)
        se, g = SE[gid], gl[gid]
        u = U[se["u"]]
        L.append("## %s  (%s · %s%s)" % (gid, x["d"][5:], u.get("ko", ""), " · 원래 문장, %s에서 다시 씀" % sid if sid != gid else ""))
        L.append("- 문장: " + txt(se["html"]))
        L.append("- 기존 한국어 뜻: " + se["ko"])
        L.append("- ① 끊어 읽기: " + " / ".join("%s〔%s〕" % (txt(h), k) for h, k in g["c"]))
        for pid, here in g["g"]:
            first = gp[pid]["u"][0] == gid
            L.append("- ② 문법 [%s] %s%s: %s" % (pid, txt(gp[pid]["n"]), " (여기서 처음 · 꼴·뜻·짝 펼침)" if first else " (앞에 나옴 · 한 줄만)", txt(here)))
        for w in g["w"]:
            wh, m, hj, note, kh, marks = w
            L.append("- ③ 단어: %s%s — %s%s%s%s" % (txt(wh), " 〔%s〕" % txt(kh) if kh else "", m, " · 한국 한자음 " + hj if hj else "", " · " + txt(note) if note else "", " · [" + ",".join(marks) + "]" if marks else ""))
        if g["care"]:
            L.append("- ④ 쓸 때 조심: " + txt(g["care"]))
        for i, c in enumerate(g["cz"]):
            cl = se["cloze"][i]
            L.append("- 빈칸%d: %s【%s】%s  (보기: %s · 정답 %s)" % (i + 1, txt(cl["pre"]), "＿＿", txt(cl["post"]), " / ".join(txt(o) for o in cl["opts"]), txt(cl["opts"][0])))
            L.append("  - 틀렸을 때 보여 줄 한 줄: " + txt(c))
        L.append("")
    open(out, "w", encoding="utf-8").write("\n".join(L))
    print(out, len(seen), "문장")


if __name__ == "__main__":
    main()
