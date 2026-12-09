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

t_skip = [x for x in (C.get("skip") or []) if x.startswith("t")]
i_skip = [x for x in (C.get("skip") or []) if x.startswith("i")]   # 9판: 외우지 않는 면접 답(대처용)
n_topic = sum(1 for tid in t_order if not T[tid].get("frame"))   # 7판: 일정에 든 주제만(뺀 주제는 4절 끝에 참고로)
L.append("# 분카 작문·면접 — 예상 질문(확률순)과 문장 (12판)\n")
L.append("갱신 2026-12-09 · 사이트 판 %s · 만든 곳: 작문·면접 드릴 세션 · 기준: 본인 답(11/27 1차 · 11/28 2차) + 본인 말(11/26 · 11/28 21:19) + `claude/분카_원서_기입내용.md` 0~2절 · 진행 상황은 `claude/분카_작문면접_드릴_현황.md`\n" % json.load(open(os.path.join(ROOT, "site", "version.json")))["ver"])
L.append("- **12판(본인 말 12/9 22:23 · 22:26)**: \"너무 많은 문장을 쓸 수 있게 외우는 건 힘들어 · 작문 쪽을 손볼 필요 · 주제마다 중요도\" · \"자기소개는 좀 더 해야 · 전체 다시 확인\" → **작문은 어떤 주제든 첫 문장 하나만 바꿈**(3절 · 6절): 첫 문장을 외우는 주제 %d개(명소 · 패션관 · 일본 문화 · 브랜드·디자이너 · 추억 — 본문만으로는 주제와 멀어 보이는 것) + 그 밖은 시험지의 주제를 베껴서 「(주제)について、私は自分の経験から考えたことをかきます。」. 그 뒤는 언제나 블록 ② → ① → ⑤ → 끝 문장. 연결·의견 문장과 주제별 끝 문장은 없앰(손으로 외울 문장: 만능 작문 11 + 첫 문장 %d). 추억 주제 둘의 첫 문장은 본인 말(12/9)로 채움. 일본 문화 주제의 첫 문장은 본문과 이어지게 「古着の文化」로(면접 답은 그대로 「あいさつの文化」). **면접**: 자기소개를 세 문장으로(이름·나라 → 배운 것 → 하고 싶은 것 + よろしくお願いいたします), 장단점은 단점 뒤에 '그래도 배운 것'을 붙임, 퉁명스럽던 꼬리 답 둘(가방/텍스타일 중 어느 쪽 · 가죽을 써 본 적)에 둘째 문장을 되살림. 나머지 답은 한 문장 그대로." % (len([t for t in C["unseen"] if not t.get("cp")]), len([t for t in C["unseen"] if not t.get("cp")])))
L.append("- **11판(본인 말 12/9 21:31)**: \"7개를 나눠 하면 한 번 보고 까먹고 넘어감 · 오늘·내일·모레 세 번은 해야 완벽히 암기 · 필요한 한자는 다 쓸 수 있어야 · 단어는 빼면 안 됨 · 자유 연습은 중요도순\" → 문장·질문은 10판 그대로이고 **연습 방식**이 바뀜: 사흘 모두 '전부 한 바퀴' — ① 면접 답 27(복습 + 한 번 더) ② 예상 질문 전부(외우는 답의 큰 질문을 뺀 나머지를 날마다: 꼭 나오는 것 → 그 밖) ③ 만능 작문 쓰기 하루 2편(12/9 장래 · 배우고 싶은 것 → 12/10 명소 · 지망 이유 → 12/11 패션관 · 장래) ④ **주제별 바꿔 쓰기**: 핵심 주제 10개(6절 맨 앞 10개)의 바뀌는 문장만 날마다 손으로 ⑤ **한자 쓰기**: 만능 작문과 핵심 주제에 나오는 낱말(8절 낱말 가운데 필요한 것)을 새로 배우고 날마다 안 보고 한 번씩 ⑥ 면접 모의. 자유 연습은 중요한 순서, '시험 날 볼 것'에 만능 작문 · 주제별로 바뀌는 문장 · 면접 한 문장 답. 3번(아무것도 안 떠오를 때)은 첫 문장의 「このテーマ」 자리에 시험지의 주제를 베껴 씀.")
L.append("- **10판(본인 말 12/9 밤)**: \"질문에 대해 가장 정확한 답 하나 정도\" · \"면접에서 나오는 질문에 확실하게 말할 수 있는 답 한 문장 + 이어지는 질문 대처 + 예상하지 못한 질문 대처 + 자기소개와 여러 상황 대처\" · \"예의 있고 열정 있는 사람 느낌\" · \"만능작문 확실한 암기 + 약간의 변형으로 어떤 주제든\" · \"외운 글로 보이면 안 되고 그 자리에서 생각해서 쓴 글로\" · \"한자를 제대로 섞어서\" · \"문법 공부는 안 함\" → **면접 답 %d개를 전부 한 문장으로**(자기소개 · 가방을 만든 적 · 끝까지 · 장단점만 두 문장, 7절) · 질문마다 답 하나(2절 — はい/いいえ와 인사말은 앞뒤에 붙음) · 왜 가방 · 만들어 본 적 없는데 · 제2지망은 한 문장으로 새로 엮음 · 왜 일본은 블록 ⑦의 셋째 문장. **작문 변형(6절)은 첫 문장부터 주제에 답하고**(「このテーマ…」 문장은 정말 아무것도 안 떠오를 때만), 나라·명소 / 패션관 / 일본 / 브랜드 주제는 끝 문장도 주제로 돌아옴. 일정: 12/9 밤 면접 답 27 + 한 번 더(질문 → 한 문장) + 만능 작문 쓰기 2편 + 예상 질문 30 + 모의 → 12/10 전체 복습 + 쓰기 3편 + 예상 질문 + 모의 + 한 번 더 → 12/11 전체 복습 + 쓰기 2편 + 예상 질문 + 모의 + 한 번 더. 쓰기는 처음 한두 번 '글 보면서' 베껴 쓰고 그다음부터 안 보고." % len([u for u in C["order"] if u.startswith("i")]))
L.append("- **9판(본인 말 12/8 23:59 → 12/9 밤 10판으로 바뀜)**: \"하루에 한 개씩 하는 건 의미가 없어. 다 보고 계속 복습\" · \"면접은 무조건 나오거나 무조건 해야 하는 것 위주로, 다른 질문은 대처가 가능한 수준\" → **12/9에 외울 것을 전부 봄**: 블록 8 · 만능 작문 · 꼭 나오는 질문(2절 묶음 1~6)의 면접 답 %d개 · 인사·비상 문장 · 시험 날 말(약 3시간 반). **12/10 · 12/11(출국 날)은 날마다 전체 복습 두 번**(한 바퀴 + 그날 마지막에 '한 번 더') + 통째 쓰기 한 편(12/10은 만능 작문 그대로, 12/11은 주제 하나로 바꿔서) + 작문 변형 5 + 예상 질문 30(처음과 끝 → 막혔을 때 → 꼬리 질문 → 외우지 않은 답의 큰 질문 → 처음 듣는 질문) + 면접 모의(외우지 않은 답의 질문 하나를 늘 넣음). 그 밖의 면접 답 %d개(7절 끝)는 외우지 않고 나오면 아는 문장으로 짧게 — 앱의 예상 질문·면접 모의·면접 카드에서 대처 연습. 문장·질문은 그대로." % (len([u for u in C["order"] if u.startswith("i")]), len(i_skip)))
L.append("- **8판(본인 말 12/8 밤)**: 작문은 **만능 작문 하나**를 외우고, 주제마다 조금 바꿔서 씀(주제 글 7개는 외우지 않음 — 4절은 참고). 바꾸는 법은 둘뿐: ① 가방·학교·장래·유학 이야기로 답할 수 있는 주제는 첫 문장만 주제에 답하는 문장으로 ② 그 밖의 주제는 첫 문장(「このテーマ」) → 주제에 답하는 문장 1~3개 → 연결 문장 → 블록 2개 → 끝 문장(6절에 33개 보기). 면접 준비 중심으로 **12/9 · 12/10 + 12/11(출국 날)**: 12/9 블록 ②⑤③④⑧ · 만능 작문 · 면접 답 8(자기소개 ~ 왜 일본) · 시험 날 말 → 12/10 블록 ⑥⑦ · 면접 답 9(오늘 옷 ~ 어떤 가방) → 12/11 전체 복습(말로) · 인사·비상 문장 · 면접 답 10(짧은 답). 손으로 쓰는 작문은 12/9(만능 작문 그대로) · 12/10(주제 하나로 바꿔서) 한 편씩, 날마다 '작문 변형 연습'. 문장·질문은 그대로.")
L.append("- 사흘 일정(본인 말 12/7 밤: 12/7은 쉼 → 내일부터 3일 → 12/8 밤에 위의 8판으로 바뀜): **12/8~12/10 사흘 + 12/11(출국 날) 전체 복습**, 하루 약 3시간. 12/8 블록 ②③⑤④ · 만능 작문 · 장래 · 면접 답 7(자기소개 ~ 왜 이 학교) · 인사 · 시험 날 말 → 12/9 블록 ⑧⑥⑦ · 면접 답 5(왜 일본 ~ 기억에 남는 곳) · 패션관 · 명소 → 12/10 배우고 싶은 것 · 면접 답 15. 날마다 작문 한 편. 목록은 나올 확률이 높은 순서라, 시간이 모자라면 아래쪽부터 남김. 문장·질문은 그대로.")
L.append("- **7판(본인 말 12/6 밤)**: 작문·면접은 12/7~12/10 나흘 + 12/11(출국 날) 전체 복습(→ 12/7 밤에 위의 사흘 일정으로 바뀜) · 면접 답·블록은 **말로만** 외움(손으로 쓰기·낱말 손글씨 없음 — 손으로 쓰는 건 하루 작문 한 편) · 작문 주제는 실제로 나온 3개(장래 · 패션관 · 명소) + 들은 1개(배우고 싶은 것) + 만능 작문만(지망 이유 · 일본 문화 · 디자이너는 일정에서 뺌, 4절 끝에 참고로 둠) · 시간 어림을 실제에 맞춤(하루 약 2시간 반~3시간) · '면접 카드'(아이폰·아이패드에서 질문 보고 답 떠올리기) · '오늘 할 것'과 단원을 눌러서 바로 시작 · 화면마다 '← 뒤로', 문제마다 '← 앞 문제'.")
L.append("- 12/2 밤에 바뀐 것(본인 말 12/2 22:15): 답 문장의 「この学校」를 모두 더 공손한 「こちらの学校」로 바꿈(외울 문장 8개 + 처음 보는 주제의 보기 2개 · 면접관 질문과 시험 주제 제목은 「この学校」 그대로) · 빈칸 i14.2의 보기 「ことで」 → 「かわりに」(정답이 하나만 되게) · 처음 보는 주제 「学生時代に一番がんばったこと」의 첫 답 문장에서 「私が」를 뺌(원고지 20줄 안에 들게).")
L.append("- 6판에서 바뀐 것(본인 말 11/28 21:19): 작문·면접은 **12/6~12/10 닷새** 동안만 함 · \"한 말 그대로 다 적지 말고 좋은 인상을 줄 수 있게\" → 불리한 말은 빼고 같은 뜻을 좋게 들리게 고침(없는 사실은 짓지 않음) · 처음 듣는 질문·처음 보는 주제에 대처하는 연습을 넣음 · 검수 세 번(11/28 두 갈래 · 12/1 낮 여섯 갈래: 일본어 · 면접관 · 읽기와 음성 · 앱 화면 · 작문 채점 · 사실 근거 · 12/1 저녁 최종 확인: 일본어 · 사실과 일관성 · 화면 · 반영분 재확인).")
L.append("- 분량(10판): 면접 답 %d개(한 문장씩) · 작문은 만능 작문 하나 + 변형 보기 %d개 · 질문 %d개." % (len(C["iv"]) - len(i_skip), len(C["unseen"]), n_q))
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
L.append("## 3. 만능 작문 — 작문은 이 글 하나로 (%d자 · 원고지 %d줄)\n" % (sum(len(p) for p in paras), sum(-(-(len(p) + 1) // 20) for p in paras)))
L.append("- 어떤 주제든 **첫 문장 하나만** 바꾸고, 그 뒤는 언제나 이 글 그대로(블록 %s → 끝 문장)." % " → ".join(CIRC[int(b[1:]) - 1] for b in uni["body"]))
L.append("- 1 · 첫 문장을 외운 주제(명소 · 패션관 · 일본 문화 · 브랜드·디자이너 · 추억) → 그 문장으로 시작(6절).")
L.append("- 2 · 그 밖의 모든 주제 → 시험지의 주제를 그대로 베껴서 「(주제)について、私は自分の経験から考えたことをかきます。」로 시작.")
L.append("- 3 · 주제가 길거나(14자를 넘거나) 문장으로 나오면 → 아래 첫 문장(「このテーマについて、…」) 그대로.")
L.append("- 주제의 한자는 시험지를 보고 베끼고, 다른 한자가 안 떠오르면 히라가나로. 주제마다의 보기는 6절.\n")
for p in paras:
    L.append("> 　" + p)
    L.append(">")
L.pop()
L.append("")
L.append("틀 문장:")
for s in [uni["first"]] + [x for x in uni.get("extra", []) if not x.get("off")] + [uni["last"]]:
    L.append(line("틀·" + s.get("fr", ""), s))
L.append("")

L.append("## 4. 예전에 외우던 작문 주제 글 %d개 (8판: 외우지 않음 · 같은 주제가 나오면 6절의 변형으로)\n" % len(t_skip))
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
    L.append("참고로만 남김(앱의 전체 목록에서 볼 수 있고, 원하면 눌러서 연습할 수 있음).\n")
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

UNS_SORTED = sorted(C["unseen"], key=lambda t: (t.get("pri") if t.get("pri") is not None else 999, C["unseen"].index(t)))
n1 = sum(1 for t in C["unseen"] if not t.get("cp"))
L.append("## 6. 작문 변형 %d개 — 주제마다 첫 문장만 바꿈 (첫 문장을 외우는 주제 %d · 주제를 베껴 쓰는 주제 %d · 나올 만한 것부터)\n" % (len(C["unseen"]), n1, len(C["unseen"]) - n1))
L.append("날마다 '주제별 첫 문장 쓰기'에 나오는 것은 앞의 10개(나올 만한 순서). 주제를 베껴 쓰는 주제는 외울 것이 없음. 손으로 쓸 글이라 손글씨 목록에 없는 한자는 히라가나(시험지 주제 줄의 한자는 베낌).\n")
TT = {t["id"]: t for t in C["topics"]}


def _x(tag, fx):
    return " · %s: %s%s (%s)" % (tag, plain(fx["ja"]), "〔내 답〕" if fx.get("st") == "chk" else "", fx["ko"])


for t in UNS_SORTED:
    tg = (" · " + t["tag"]) if t.get("tag") else ""
    if t.get("same"):
        base = TT[t["same"]]
        name = "만능 작문" if base.get("frame") else "주제 %d %s" % (base["no"], base["ko"])
        extra = (_x("첫 문장", t["first"]) if t.get("first") else "") + "".join(_x("본문 %s 대신" % k, v) for k, v in (t.get("swap") or {}).items()) + (_x("끝 문장", t["last"]) if t.get("last") else "")
        L.append("- 「%s」 %s%s → %s%s" % (plain(t["ja"]), t["ko"], tg, ("주제를 베껴서" if t.get("first") else "주제가 길어서 「このテーマ」 그대로") if t.get("cp") else "외운 첫 문장", extra))
    else:
        br = int(t.get("br", 1))
        L.append("- 「%s」 %s%s → 2번: 답하는 문장 %d개(첫 문장부터) → 연결 %s → 블록 %s → 끝 문장%s · 답하는 문장: %s" % (
            plain(t["ja"]), t["ko"], tg, len(t["xs"]), "①②"[br - 1] if br else "없음", " → ".join(CIRC[int(b[1:]) - 1] for b in t["body"]),
            "(주제로: %s)" % plain(t["last"]["ja"]) if t.get("last") else "",
            " ".join(plain(x["ja"]) + ("〔내 답〕" if x.get("st") == "chk" else "") for x in t["xs"])))
L.append("")

iv = {it["id"]: it for it in C["iv"]}
i_order = [u for u in C["order"] if u in iv]
L.append("## 7. 면접 답 %d개 — 한 질문에 한 문장 (외우는 순서 = 질문 묶음의 순서) + 인사·시험 날에 쓰는 말\n" % len(iv))
if i_skip:
    L.append("9판: 처음 %d개(꼭 나오는 질문)만 외움. 끝의 '외우지 않는 답' %d개는 나오면 첫 문장처럼 짧게 말하고, 막히면 비상 문장으로.\n" % (len(i_order), len(i_skip)))
for uid in i_order + (["--"] if i_skip else []) + i_skip:
    if uid == "--":
        L.append("")
        L.append("### 외우지 않는 답 %d개 (대처용 · 짧게)\n" % len(i_skip))
        continue
    it = iv[uid]
    L.append("**%s %s** — 질문: %s" % (it["id"], it["ko"], plain(it["q"]["ja"])))
    for i, s in enumerate(it["s"], 1):
        if s.get("off"):      # 10판: 한 질문에 한 문장 — 뺀 문장은 적지 않음(번호는 그대로)
            continue
        L.append(line("%s.%d" % (it["id"], i), s))
for it in C["em"]:
    L.append("")
    L.append("**%s %s**" % (it["id"], it["ko"]))
    for i, s in enumerate(it["s"], 1):
        L.append("- %s.%d %s — %s" % (it["id"], i, plain(s["ja"]), s["ko"]))
L.append("")

L.append("## 8. 손으로 쓸 낱말 %d개 (11판: 이 가운데 만능 작문과 핵심 주제에 나오는 낱말을 '한자 쓰기'로 날마다 — 앱이 골라 줌)\n" % ST["words"])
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
