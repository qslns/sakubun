# -*- coding: utf-8 -*-
"""외울 문장의 풀이(12/2 추가 지시서 `claude/분카_작문면접_드릴_지시서_추가_1202.md`).

G(문장 id,
  ko=[덩어리 뜻, ...]            # 문장에 어순 조각(/)이 있으면 그 조각마다 한국어 뜻(조각 경계는 그대로)
  ch=[(일본어 덩어리, 뜻), ...]   # 어순 조각이 없는 문장만: 덩어리를 직접 나눔(이으면 원문과 같아야 함)
  g=[(문법 포인트 id, 이 문장에서 하는 일), ...]   # 1~3개. 포인트 목록은 c4_gp.py
  w=["낱말|읽기|뜻|한국 한자음|읽기 조심|한자 표기", ...]   # 한자음은 한자어만. 문장에 히라가나로 쓴 낱말은 마지막 칸에 한자 표기
  care="손으로 쓸 때 틀리기 쉬운 곳 하나",
  cz=["빈칸 한 줄", ...])          # 문장의 빈칸 순서대로. 틀렸을 때 정답과 함께 보여 줌

- 일본어는 「 」 안에. 문장에 그대로 있는 말이면 읽기는 문장의 후리가나를 씀(build.py). 문장에 없는 말은 [한자|읽기]로 직접.
- 본인 이야기를 새로 짓지 않음. 풀이 속 보기는 그 문장이나 다른 외울 문장에서만.
- JPT 책·단어장 JPT 창의 문항·예문·뜻풀이는 쓰지 않음(전부 새로 씀).
"""
GL = {}


def G(sid, ko=None, ch=None, g=(), w=(), care="", cz=()):
    assert sid not in GL, sid
    assert (ko is None) != (ch is None), sid
    assert len(g) <= 3, sid
    GL[sid] = dict(ko=list(ko) if ko else None, ch=[list(x) for x in ch] if ch else None,
                   g=[list(x) for x in g], w=list(w), care=care, cz=list(cz))
