#!/usr/bin/env python3
"""프로젝트 문서용 요약판(5판): 무엇이 나오나(조사) → 예상 질문(나올 확률이 높은 순서 · 묶음) → 만능 작문 → 작문 주제 → 문장.
읽기(히라가나)·문장별 출처는 뺌(전체 판은 review/문장.md 와 사이트).
  python3 src/tools/export_doc.py  →  review/문장_요약.md"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = json.load(open(os.path.join(ROOT, "src", "content", "content.json"), encoding="utf-8"))
ST = json.load(open(os.path.join(ROOT, "src", "content", "stats.json"), encoding="utf-8"))
CIRC = "①②③④⑤⑥⑦⑧"


def plain(s):
    s = re.sub(r"\[([^|\]]+)\|[^\]]+\]", r"\1", s)
    s = re.sub(r"\{([^|}]+)\|[^}]*\}", r"\1", s)
    return s.replace("/", "")


def mark(s):
    return ("★" if s.get("o") else "") + ("〔내 답〕" if s.get("st") == "chk" else "")


def line(sid, s):
    if s.get("ref"):
        return "- %s = %s 와 같은 문장" % (sid, s["ref"])
    return "- %s%s %s — %s" % (sid, (" " + mark(s)) if mark(s) else "", plain(s["ja"]), s["ko"])


def ans_text(q):
    out = []
    for a in q["a"]:
        if isinstance(a, dict):
            out.append("「%s」%s" % (plain(a["ja"]), "〔내 답〕" if a.get("st") == "chk" else ""))
        else:
            out.append(a.replace(":", "."))
    return " + ".join(out)


L = []
tst = {t["id"]: t for t in ST.get("topics", [])}
T = {t["id"]: t for t in C["topics"]}
B = {b["id"]: b for b in C["blocks"]}
QI = {q["id"]: q for q in C["qs"]}
n_q = sum(1 for q in C["qs"] if q.get("rel") != "var")
n_var = len(C["qs"]) - n_q
t_order = [u for u in C["order"] if u.startswith("t")]
uni = [t for t in C["topics"] if t.get("frame")][0]

t_skip = C.get("skip") or []
n_topic = sum(1 for tid in t_order if not T[tid].get("frame"))   # 7판: 일정에 든 주제만(뺀 주제는 4절 끝에 참고로)
L.append("# 분카 작문·면접 — 예상 질문(확률순)과 문장 (7판)\n")
L.append("갱신 2026-12-07 · 사이트 판 %s · 만든 곳: 작문·면접 드릴 세션 · 기준: 본인 답(11/27 1차 · 11/28 2차) + 본인 말(11/26 · 11/28 21:19) + `claude/분카_원서_기입내용.md` 0~2절 · 진행 상황은 `claude/분카_작문면접_드릴_현황.md`\n" % json.load(open(os.path.join(ROOT, "site", "version.json")))["ver"])
L.append("- **사흘 일정(본인 말 12/7 밤: 12/7은 쉼 → 내일부터 3일)**: **12/8~12/10 사흘 + 12/11(출국 날) 전체 복습**, 하루 약 3시간. 12/8 블록 ②③⑤④ · 만능 작문 · 장래 · 면접 답 7(자기소개 ~ 왜 이 학교) · 인사 · 시험 날 말 → 12/9 블록 ⑧⑥⑦ · 면접 답 5(왜 일본 ~ 기억에 남는 곳) · 패션관 · 명소 → 12/10 배우고 싶은 것 · 면접 답 15. 날마다 작문 한 편. 목록은 나올 확률이 높은 순서라, 시간이 모자라면 아래쪽부터 남김. 문장·질문은 그대로.")
L.append("- **7판(본인 말 12/6 밤)**: 작문·면접은 12/7~12/10 나흘 + 12/11(출국 날) 전체 복습(→ 12/7 밤에 위의 사흘 일정으로 바뀜) · 면접 답·블록은 **말로만** 외움(손으로 쓰기·낱말 손글씨 없음 — 손으로 쓰는 건 하루 작문 한 편) · 작문 주제는 실제로 나온 3개(장래 · 패션관 · 명소) + 들은 1개(배우고 싶은 것) + 만능 작문만(지망 이유 · 일본 문화 · 디자이너는 일정에서 뺌, 4절 끝에 참고로 둠) · 시간 어림을 실제에 맞춤(하루 약 2시간 반~3시간) · '면접 카드'(아이폰·아이패드에서 질문 보고 답 떠올리기) · '오늘 할 것'과 단원을 눌러서 바로 시작 · 화면마다 '← 뒤로', 문제마다 '← 앞 문제'.")
L.append("- 12/2 밤에 바뀐 것(본인 말 12/2 22:15): 답 문장의 「この学校」를 모두 더 공손한 「こちらの学校」로 바꿈(외울 문장 8개 + 처음 보는 주제의 보기 2개 · 면접관 질문과 시험 주제 제목은 「この学校」 그대로) · 빈칸 i14.2의 보기 「ことで」 → 「かわりに」(정답이 하나만 되게) · 처음 보는 주제 「学生時代に一番がんばったこと」의 첫 답 문장에서 「私が」를 뺌(원고지 20줄 안에 들게).")
L.append("- 6판에서 바뀐 것(본인 말 11/28 21:19): 작문·면접은 **12/6~12/10 닷새** 동안만 함 · \"한 말 그대로 다 적지 말고 좋은 인상을 줄 수 있게\" → 불리한 말은 빼고 같은 뜻을 좋게 들리게 고침(없는 사실은 짓지 않음) · 처음 듣는 질문·처음 보는 주제에 대처하는 연습을 넣음 · 검수 세 번(11/28 두 갈래 · 12/1 낮 여섯 갈래: 일본어 · 면접관 · 읽기와 음성 · 앱 화면 · 작문 채점 · 사실 근거 · 12/1 저녁 최종 확인: 일본어 · 사실과 일관성 · 화면 · 반영분 재확인).")
L.append("- 분량: 면접 답 %d개 · 작문 주제 %d개 + 만능 작문 · 질문 %d개(4판은 45 · 15 · 135)." % (len(C["iv"]), n_topic, n_q))
L.append("- 표시: ★ = 원서·이력서에 쓴 문장 그대로 · 〔내 답〕 = 본인이 답한 말을 일본어로 옮기거나 좋게 다듬은 문장(사이트의 '뜻 확인' 화면에서 한 번 봄) · 표시 없음 = 전에 확인한 사실이나 정해진 말.")
L.append("- 규칙: です・ます · N3 문형까지 · 한 문장 40자 안쪽 · 바탕은 본인 답과 사실(없는 사실·경험은 짓지 않음) · 공개 사이트라 이름·나이·다닌 학교 실명·금액은 넣지 않음(〇〇 = 본인이 채울 자리).")
L.append("- 숫자: 외울 문장 %d개(내 답에서 옮긴 것 %d) · 질문 묶음 %d개 · 질문 %d개(+ 바꿔 묻는 말 %d) · 작문 주제 %d개 + 만능 작문 · 처음 보는 주제 %d개 · 손으로 쓸 낱말 %d개.\n" % (
    ST["sents_unique"], ST["sents_chk"], len(C["qch"]), n_q, n_var, n_topic, len(C["unseen"]), ST["words"]))

L.append("## 1. 무엇이 나오나 (조사한 것 · 11/27 한국어·일본어·중국어·영어 후기)\n")
L.append("- **서울사무소(본인이 직접 들음, 11/26 · 11/28)**: 면접·작문 둘 다 N2보다 쉬움. 면접은 ① 지원한 학과를 왜 골랐는지 ② 제2지망(텍스타일)을 왜 골랐는지 — 1지망과 상반되는 과라 거의 물어볼 것 ③ 기본 일본어.")
L.append("- **면접 형식(2기 도쿄, 후기)**: 유학생 3명 + 면접관 2명, 합쳐 15~20분. 원서를 보고 그 자리에서 물음.")
L.append("- **후기에 나온 면접 질문(나온 곳 수)**: 지망 이유(7곳 이상) → 오늘 입은 옷(5) → 일본에 온 적 · 가장 기억에 남는 곳 · 일본 영화·드라마(4) → 이력서에서: 아르바이트·일 경험과 꼬리 질문 · 전공·진로를 바꾼 이유 · 가족의 지지(3) → 졸업 후 / 학비·각오 / 패션관 · 한일 패션의 차이 · 존경하는 사람(각 3) → 자기소개 · 일본어 공부 · 마지막 한마디(각 2) → 취미(1).")
L.append("- **작문**: 필기와 합쳐 70분(청해 없음), 400자 정도. 실제로 나온 주제 = 「あなたの国の名所を教えてください」(2025년 11월) · 장래 하고 싶은 일(2018년 12월) · 나의 패션관(2013~14). 전해 들은 것 = 입학하면 무엇을 배울 것인가 · 졸업하면 무엇이 될 것인가. 보기로 든 것 = 좋아하는 일본 문화 · 디자이너 · 어릴 때의 추억.")
L.append("- 아직 약한 것: '어릴 때의 추억'은 본인 답이 거의 없어서 만능 작문 틀 + 〇〇 자리로만 대비함(본인에게 어릴 때 일 하나를 물어봄). 오브제의 모양·주제, 자수실을 미싱에 쓴 방법도 본인 답을 기다림.")
L.append("- 자세한 근거와 출처: 작업 폴더 `review/research_1127.md` (요약은 현황 문서).\n")

L.append("## 2. 예상 질문 — 나올 확률이 높은 순서 (묶음 %d개 · 질문 %d개)\n" % (len(C["qch"]), n_q))
L.append("묶음 하나 = 큰 질문(●) + 거기서 이어지는 꼬리 질문(↳). ≈ 는 바로 위 질문을 다르게 묻는 말(세지 않음). ! = 압박 질문. 답의 b·t·i·e 번호는 아래 문장 번호, 「 」는 그 질문에만 쓰는 짧은 답.\n")
tiers = {t["k"]: t for t in C.get("qtiers", [])}
cur = None
for n, ch in enumerate(C["qch"], 1):
    if ch["cat"] != cur:
        cur = ch["cat"]
        L.append("### %s. %s — %s\n" % (cur, tiers[cur]["ko"], tiers[cur]["ev"]))
    L.append("**%d. %s** — 근거: %s" % (n, ch["ko"], ch["ev"]))
    for qid in ch["ids"]:
        q = QI[qid]
        m = {"fu": "↳", "var": "　≈"}.get(q.get("rel"), "●")
        L.append("- %s %s%s (%s) → %s" % (m, plain(q["ja"]), " !" if q.get("hard") else "", q["ko"], ans_text(q)))
    L.append("")

paras = [plain(uni["first"]["ja"]), "".join(plain(s["ja"]) for b in uni["body"] for s in B[b]["s"]), plain(uni["last"]["ja"])]
L.append("## 3. 만능 작문 — 준비한 주제가 안 나왔을 때 (%d자 · 원고지 %d줄)\n" % (sum(len(p) for p in paras), sum(-(-(len(p) + 1) // 20) for p in paras)))
L.append("- 아무것도 못 짓겠으면 이대로: 첫 문장 → 블록 %s → 끝 문장." % " → ".join(CIRC[int(b[1:]) - 1] for b in uni["body"]))
L.append("- 첫 문장은 그대로 씀(「このテーマ」 그대로 — 주제는 시험지에 있음). 주제의 말은 바로 다음 문장에 넣음: 「私の〜は、…です。」")
L.append("- 주제에 답하는 문장을 세 개쯤 지어서 첫 문장 다음에 씀(쉬운 말로, 사실 그대로): 첫 문장 → 내가 지은 문장 → 연결 문장(옷·만들기와 이어지는 내 생각을 썼으면 ①, 그 밖에는 ②) → 주제에 맞는 블록 2개(고르기 어려우면 ② → ①) → 끝 문장.")
L.append("- 내가 쓴 이야기가 블록으로 그대로 이어지면 연결 문장은 빼도 됨. 추억·취미처럼 패션과 먼 주제는 답하는 문장을 네 개쯤 씀.\n")
for p in paras:
    L.append("> 　" + p)
    L.append(">")
L.pop()
L.append("")
L.append("틀 문장:")
for s in [uni["first"]] + uni.get("extra", []) + [uni["last"]]:
    L.append(line("틀·" + s.get("fr", ""), s))
L.append("")

L.append("## 4. 작문 주제 %d개 (외우는 순서)\n" % n_topic)
L.append("만능 작문(3절) · 실제로 나온 주제 가운데 장래 하고 싶은 일(12/8) → 나의 패션관 · 내 나라의 명소(12/9) → 전해 들은 주제(배우고 싶은 것 12/10). 한일 패션은 처음 보는 주제 연습으로 옮김.\n")
for tid in t_order:
    t = T[tid]
    if t.get("frame"):
        continue
    body = " → ".join(("블록 " + CIRC[int(x[1:]) - 1]) if x[0] == "b" else "전용 " + x[1:] for x in t["body"])
    L.append("**주제 %d %s** (%s) — 첫 문장 → %s → 끝 문장 · %d자" % (t["no"], t["ko"], plain(t["ja"]), body, tst[t["id"]]["n"]))
    L.append(line("첫", t["first"]))
    for i, s in enumerate(t.get("extra", []), 1):
        L.append(line("전용 %d" % i, s))
    L.append(line("끝", t["last"]))
    L.append("")
if t_skip:
    L.append("**일정에서 뺀 주제(7판 · 참고 · 원하면 앱의 전체 목록에서 눌러서 연습)**\n")
    for tid in t_skip:
        t = T[tid]
        L.append("- 주제 %d %s (%s) — 첫 문장: %s · 끝 문장: %s" % (t["no"], t["ko"], plain(t["ja"]), plain(t["first"]["ja"]) if isinstance(t["first"], dict) and "ja" in t["first"] else "", plain(t["last"]["ja"]) if isinstance(t["last"], dict) and "ja" in t["last"] else ""))
    L.append("")

L.append("## 5. 블록 8개 (각 3문장 · 작문과 면접에 같이 씀)\n")
for b in C["blocks"]:
    L.append("**블록 %s %s** — 질문: %s" % (CIRC[b["no"] - 1], b["ko"], plain(b["q"]["ja"])))
    for i, s in enumerate(b["s"], 1):
        L.append(line("%s.%d" % (b["id"], i), s))
    L.append("")

L.append("## 6. 처음 보는 주제 %d개 (준비한 글로 쓰는 것 %d · 만능 작문 틀로 %d)\n" % (len(C["unseen"]), sum(1 for t in C["unseen"] if t.get("same")), sum(1 for t in C["unseen"] if not t.get("same"))))
L.append("바꿔 쓰는 문장과 답하는 문장은 외우지 않음(시험장에서 그 자리에서 고쳐 쓰거나 짓는 보기). 손으로 쓸 글이라 손글씨 목록에 없는 한자는 히라가나로 적음(시험지 주제 줄의 한자는 베낌). ゲーム·アプリ·アニメ는 가타카나 그대로.\n")
TT = {t["id"]: t for t in C["topics"]}


def _x(tag, fx):
    return " · %s: %s%s (%s)" % (tag, plain(fx["ja"]), "〔내 답〕" if fx.get("st") == "chk" else "", fx["ko"])


for t in C["unseen"]:
    if t.get("same"):
        base = TT[t["same"]]
        name = "만능 작문(이대로 쓰는 글)" if base.get("frame") else "주제 %d %s" % (base["no"], base["ko"])
        extra = (_x("첫 문장", t["first"]) if t.get("first") else "") + "".join(_x("본문 %s 대신" % k, v) for k, v in (t.get("swap") or {}).items()) + (_x("끝 문장", t["last"]) if t.get("last") else "")
        L.append("- 「%s」 %s → 같은 글: %s%s" % (plain(t["ja"]), t["ko"], name, extra))
    else:
        br = int(t.get("br", 1))
        L.append("- 「%s」 %s → 틀의 첫 문장 · 연결 %s · 블록 %s · 답하는 문장 보기: %s" % (
            plain(t["ja"]), t["ko"], "①②"[br - 1] if br else "없음", "".join(CIRC[int(b[1:]) - 1] for b in t["body"]),
            " ".join(plain(x["ja"]) + ("〔내 답〕" if x.get("st") == "chk" else "") for x in t["xs"])))
L.append("")

iv = {it["id"]: it for it in C["iv"]}
i_order = [u for u in C["order"] if u in iv]
L.append("## 7. 면접 답 %d개 (외우는 순서 = 질문 묶음의 순서) + 인사·시험 날에 쓰는 말\n" % len(iv))
for uid in i_order:
    it = iv[uid]
    L.append("**%s %s** — 질문: %s" % (it["id"], it["ko"], plain(it["q"]["ja"])))
    for i, s in enumerate(it["s"], 1):
        L.append(line("%s.%d" % (it["id"], i), s))
for it in C["em"]:
    L.append("")
    L.append("**%s %s**" % (it["id"], it["ko"]))
    for i, s in enumerate(it["s"], 1):
        L.append("- %s.%d %s — %s" % (it["id"], i, plain(s["ja"]), s["ko"]))
L.append("")

L.append("## 8. 손으로 쓸 낱말 %d개 (7판: 날짜표에서 뺌 — 작문 쓰다 막힐 때 참고)\n" % ST["words"])
_seen, _ws = set(), []
for w in C["words"].values():
    if w["w"] not in _seen:
        _seen.add(w["w"])
        _ws.append("%s(%s)" % (w["w"], w["ko"]))
L.append(" · ".join(_ws))
L.append("")
out = os.path.join(ROOT, "review", "문장_요약.md")
open(out, "w", encoding="utf-8").write("\n".join(L) + "\n")
print(out, len("\n".join(L)), "자")
