#!/usr/bin/env python3
"""문장 원본(6판, 11/28 밤). python3 src/content/content_src.py  ->  src/content/content.json

내용은 c3_essay.py(블록·주제·틀) · c3_iv.py(면접 답·인사) · c3_q.py(예상 질문 전체)에 있음.
기준: claude/분카_작문면접_드릴_지시서_추가_1126.md + claude/분카_원서_기입내용.md 0~2절.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import c3_lib as L          # noqa: E402
import c3_essay, c3_iv, c3_q  # noqa: E402,F401
import c3_rank              # noqa: E402
from c3_words import WORDS  # noqa: E402

# 예상 질문: 창고(c3_q.py)에서 '나올 확률이 높은 순서'의 묶음으로 골라 다시 엮음(11/26 16:54). 안 나올 질문은 여기서 빠짐.
Q_BANK = len(L.QS)
Q_DROPPED = c3_rank.apply(L)

# 과정 순서(7판, 12/6 밤 본인 말): 작문·면접은 12/7~12/10 나흘 + 12/11(출국 날) 전체 복습 → 12/7 밤에 사흘 일정으로(아래).
#   "면접은 손으로 쓰기 필요없잖아 그냥 외우게만 해줘" → 손으로 쓰기·낱말 손글씨는 없음. 손으로 쓰는 건 하루 작문 한 편(통째 쓰기)뿐.
#   "나오는 문제들만 작문 해주고 … 안 나온 게 나왔을 때 대처만 잘 하면 되지" → 작문 주제는 실제로 나온 3개(장래 하고 싶은 일 ·
#   나의 패션관 · 내 나라의 명소) + 전해 들은 1개(입학하면 배울 것) + 만능 작문(처음 보는 주제 대처, 첫날부터).
#   지망 이유 · 일본 문화 · 디자이너(t1 · t8 · t5)는 일정에서 뺌(목록에서 보기만, 원하면 직접 눌러서 할 수 있음).
B = ["b1", "b2", "b3", "b5", "b4", "b8", "b6", "b7"]
_I_USED = c3_rank.unit_order(L)
_I_ALL = [u["id"] for u in L.IV]
I = _I_USED + [u for u in _I_ALL if u not in _I_USED]
assert len(I) == len(_I_ALL) == 27 and len(set(I)) == 27
T = ["t16", "t2", "t3", "t7", "t4"]
SKIP = ["t1", "t8", "t5"]
assert sorted(T + SKIP) == sorted(t["id"] for t in L.TOPICS)
#   (7판 날짜표 12/7~12/10은 12/7 밤에 아래 사흘 일정으로 바꿈)
# 사흘 일정(12/7 밤 본인 말: 12/7은 쉬었고 내일부터 3일) — 12/8~12/10 사흘 + 12/11(출국 날) 전체 복습.
#   하루 약 3시간으로 고르게. 위에서부터 나올 확률이 높은 순서라, 시간이 모자라면 아래쪽(덜 나오는 면접 답)부터 남김.
#   12/8 블록 5(①은 12/6에 함 → 본인은 4개) + 만능 작문 · 장래 + 면접 답 7(자기소개 ~ 왜 이 학교) + 인사 · 시험 날 말 + 작문 한 편
#   12/9 블록 3 + 면접 답 5(왜 일본 ~ 기억에 남는 곳: 여기까지가 '거의 확실히 나오는 질문') + 패션관 · 명소 + 작문 한 편 + 처음 보는 주제 + 모의
#   12/10 배우고 싶은 것 + 면접 답 15(이력서에서 나오는 것 · 짧은 답) + 작문 한 편 + 처음 보는 주제 + 모의   12/11 전체 복습(말로)
#   시험 날 말(e2)은 면접 모의 마지막 '질문 있습니까'의 답이라 첫 모의(12/9) 전에.
ORDER = B[:5] + ["t16"] + I[:3] + ["e1", "t2"] + I[3:7] + ["e2"] + B[5:] + I[7:12] + ["t3", "t7", "t4"] + I[12:]

# 날짜표(min = 실제로 걸릴 시간에 맞춘 어림, 분). 12/6(JLPT 날) · 12/7(쉼)은 과정 밖 — 12/6에 한 낱말 22개 · 블록 ①은 그대로 남음.
DAYS = {
    "2026-12-08": {"min": 185, "b": 5, "t": 2, "i": 7, "e": 2, "essay": 1, "rev": 10},
    "2026-12-09": {"min": 185, "b": 3, "t": 2, "i": 5, "essay": 1, "un": 1, "mock": 1, "q": 10, "rev": 25},
    "2026-12-10": {"min": 190, "t": 1, "i": 15, "essay": 1, "un": 1, "mock": 1, "q": 10, "rev": 30},
    "2026-12-11": {"min": 90, "only": "rev", "full": 1, "rev": 90},
}
REST = {}


def main():
    preview = "--release" not in sys.argv
    C = {
        "exam": "2026-12-12", "start": min(DAYS), "days": DAYS, "rest": REST,
        "blocks": L.BLOCKS, "topics": L.TOPICS, "iv": L.IV, "em": L.EM,
        "qs": L.QS, "qcats": L.QCATS, "qch": L.QCH, "qtiers": L.QTIERS, "unseen": L.UNSEEN,
        "words": {k: {"w": v[0], "r": v[1], "ko": v[2]} for k, v in WORDS.items()},
        "order": ORDER, "skip": SKIP,
        "notes": ({"preview": 1, "banner": "미리 보기 판이에요. '내 답'이 붙은 문장은 바뀔 수 있어요."} if preview else {}),
    }
    json.dump(C, open(os.path.join(HERE, "content.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    open(os.path.join(HERE, "furi_pairs.tsv"), "w", encoding="utf-8").write(L.furi.dump_pairs())
    n_ref = sum(1 for u in L.IV for s in u["s"] if s.get("ref"))
    n_var = sum(1 for q in L.QS if q.get("rel") == "var")
    print("content.json: 블록 %d · 주제 %d · 면접 %d(다시 쓰는 문장 %d) · 인사 %d · 질문 묶음 %d · 질문 %d(+바꿔 묻는 말 %d · 창고 %d에서 %d개 뺌) · 처음 보는 주제 %d" % (
        len(L.BLOCKS), len(L.TOPICS), len(L.IV), n_ref, len(L.EM), len(L.QCH), len(L.QS) - n_var, n_var, Q_BANK, Q_DROPPED, len(L.UNSEEN)))
    unused = [u for u in I if u not in _I_USED]
    if unused:
        print("  · 어느 질문에도 안 쓰이는 면접 답: %s" % " ".join(unused))


if __name__ == "__main__":
    main()
