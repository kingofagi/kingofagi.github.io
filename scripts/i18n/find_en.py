"""หา/แทนคำภาษาอังกฤษในข้อความ UI ภาษาไทย (เฉพาะใน string/JSX text ที่มีอักษรไทย, ไม่แตะ ${...})
ใช้: python scripts/i18n/find_en.py [--apply]"""
import re, pathlib, sys

THAI = re.compile(r'[฀-๿]')
LIT = re.compile(r"""'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|>[^<>{}
;=]*<""")
# คำ UI อังกฤษ → ไทย (ไม่รวมชื่อไอเท็ม/สกิล/มอน/ชื่อสเตตัสในเกม)
WORDS = [
    (r'\b[Bb]uilds?\b', 'บิลด์'),
]
apply = '--apply' in sys.argv
total = 0
for p in sorted(pathlib.Path('src').rglob('*.tsx')) + sorted(pathlib.Path('src').rglob('*.ts')):
    t = p.read_text(encoding='utf-8')
    out, last, changed = [], 0, False
    for m in LIT.finditer(t):
        s = m.group(0)
        if not THAI.search(s):
            continue
        parts = re.split(r'(\$\{[^}]*\})', s)
        new = []
        for part in parts:
            if part.startswith('${'):
                new.append(part); continue
            for pat, rep in WORDS:
                part2 = re.sub(pat, rep, part)
                if part2 != part:
                    total += 1
                    if not apply: print(p.as_posix(), '|', part.strip()[:100])
                part = part2
            new.append(part)
        ns = ''.join(new)
        if ns != s:
            out.append(t[last:m.start()]); out.append(ns); last = m.end(); changed = True
    if changed and apply:
        out.append(t[last:])
        p.write_text(''.join(out), encoding='utf-8')
print('total', total)
