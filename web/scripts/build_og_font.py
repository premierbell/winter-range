"""링크 미리보기 이미지(og:image)용 한글 글꼴 줄이기.
원본: probe/fonts/NotoSansKR-{Bold,Regular}.otf (notofonts/noto-cjk Sans/SubsetOTF/KR, SIL OFL 1.1, 저장소에 안 올림)
출력: web/assets/og/NotoSansKR-{Bold,Regular}-og.otf
남기는 글자: 완성형 한글 2,350자(KS X 1001) + 차·지역 데이터에 나오는 모든 글자 + 영문·숫자·기호
"""
import json
from pathlib import Path
from fontTools import subset

R = Path(__file__).resolve().parents[2]
chars = set(chr(c) for c in range(0x20, 0x7f)) | set('·–—−→←↗›‹~…‘’“”%℃°㎞×÷★☆①②③④⑤')
for b1 in range(0xB0, 0xC9):           # KS X 1001 한글 영역
    for b2 in range(0xA1, 0xFF):
        try: chars.add(bytes([b1, b2]).decode('euc-kr'))
        except UnicodeDecodeError: pass
for f in ['web/src/data/cars.json', 'web/src/data/regions.json']:
    chars |= set(Path(R / f).read_text())
chars = {c for c in chars if c.isprintable()}
for w in ['Bold', 'Regular']:
    o = subset.Options(); o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True
    font = subset.load_font(str(R / f'probe/fonts/NotoSansKR-{w}.otf'), o)
    s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(font)
    out = R / f'web/assets/og/NotoSansKR-{w}-og.otf'
    subset.save_font(font, str(out), o)
    print(w, len(chars), '글자 →', out.stat().st_size // 1024, 'KB')
