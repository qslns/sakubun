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
T = ["t16"]
# 9판(12/8 23:59 본인 말): "만능작문은 3일간 복습 계속해서 완전히 어떤 것이든 대처 가능해야 하고 면접도 계속 복습하는 게 좋아 ·
#   하루에 한 개씩 하는 건 의미가 없어. 다 보고 계속 복습하는 게 맞다 · 어차피 3일간 계속 복습해서 달달 외우지 않으면 면접장에서 기억날 리가 없어 ·
#   면접은 무조건 나오거나 무조건 해야 하는 것 위주로, 그리고 다른 질문들에 대한 대처가 가능한 수준 · 어차피 들리는 건 잘 들려"
#   → 12/9: 외울 것을 전부 한 번에 봄 — 블록 8(①은 12/6에 함) · 만능 작문 · 거의 확실히 나오는 질문(묶음 1~6)의 면접 답 12 · 인사·비상 문장 · 시험 날 말
#   → 12/10 · 12/11: 날마다 전체 복습 두 번(먼저 한 바퀴, 그날 마지막에 '한 번 더') + 통째 쓰기 + 작문 변형 5 + 면접 모의
#     + 예상 질문 30(처음과 끝 → 막혔을 때 → 꼭 나오는 질문의 꼬리 질문 → 외우지 않은 답의 큰 질문 → 처음 듣는 질문)
#   그 밖의 면접 답 15개(묶음 7~17: 대학 · 백화점 · 가방 · 졸업 후 · 가족·학비 · 일본어 · 취미 · 장단점 · 패션 학교)는 외우지 않음(SKIP) —
#   면접 카드 · 예상 질문 화면에서 읽고 말해 보는 정도. 준비 안 한 질문은 비상 문장(e1)과 '처음 듣는 질문' 돌려 말하기로.
I_CORE = I[:12]
assert set(I_CORE) == {"i1", "i4", "i28", "i13", "i37", "i29", "i21", "i5", "i45", "i6", "i14", "i18"}, I_CORE
I_SKIP = I[12:]
SKIP = ["t2", "t3", "t7", "t4", "t1", "t8", "t5"] + I_SKIP
assert sorted(T + ["t2", "t3", "t7", "t4", "t1", "t8", "t5"]) == sorted(t["id"] for t in L.TOPICS)
#   12/9 목록 순서(못 끝내면 아래쪽이 다음 날로): 만능 작문 재료(블록 ②⑤ · 틀) → 자기소개 → 인사·비상 문장 → 면접 답 11(나올 확률 순) → 시험 날 말 → 꼬리 질문에 쓰는 블록 ③④⑧⑥⑦
ORDER = ["b1", "b2", "b5", "t16", I_CORE[0], "e1"] + I_CORE[1:] + ["e2", "b3", "b4", "b8", "b6", "b7"]
assert sorted(ORDER + I_SKIP) == sorted(B + T + I + ["e1", "e2"]) and len(set(ORDER)) == len(ORDER)

# 날짜표(min = 실제로 걸릴 시간에 맞춘 어림, 분). 12/6(JLPT 날) · 12/7 · 12/8(쉼)은 과정 밖 — 12/6에 한 낱말 22개 · 블록 ①은 그대로 남음.
#   full: 2 = 전체 복습 두 번(두 번째는 '한 번 더 · 만능 작문과 블록' · '한 번 더 · 면접 답과 인사' 두 판, 그날 마지막에). rev = 첫 바퀴와 막힌 문장의 시간 상한.
DAYS = {
    "2026-12-09": {"min": 210, "b": 8, "t": 1, "i": 12, "e": 2, "un": 3, "rev": 10},
    "2026-12-10": {"min": 220, "full": 2, "rev": 70, "essay": 1, "un": 5, "mock": 1, "q": 30},
    "2026-12-11": {"min": 220, "full": 2, "rev": 70, "essay": 1, "un": 5, "mock": 1, "q": 30},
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
