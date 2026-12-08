"""ดึงข้อความภาษาไทยทุกท่อนจากซอร์ส (ตัดคอมเมนต์) → ใช้ทำพจนานุกรม ไทย→อังกฤษ
ท่อน = ตัวอักษรไทยต่อเนื่อง (มีเว้นวรรคคั่นได้) — ต้องตรงกับ SEG ใน src/i18n/translate.ts"""
import re, pathlib, sys, json
SEG = re.compile(r'[฀-๿](?:[฀-๿ ]*[฀-๿])?')
SKIP = {'src/components/planner/Planner.tsx', 'src/i18n/en.ts', 'src/i18n/translate.ts'}
segs = {}
for p in sorted(pathlib.Path('src').rglob('*.ts*')):
    rel = p.as_posix()
    if rel in SKIP: continue
    t = p.read_text(encoding='utf-8')
    t = re.sub(r'/\*.*?\*/', '', t, flags=re.S)
    t = re.sub(r'(?<![:\'"`])//[^\n]*', '', t)
    t = re.sub(r'\{/\*.*?\*/\}', '', t, flags=re.S)
    for s in SEG.findall(t):
        segs.setdefault(s, rel)
known = {}
if len(sys.argv) > 1:
    src = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
    known = set(re.findall(r"^\s*'((?:[^'\\]|\\.)*)':", src, re.M))
missing = [s for s in segs if s not in known]
print(json.dumps({'total': len(segs), 'missing': len(missing)}, ensure_ascii=False), file=sys.stderr)
for s in sorted(missing, key=lambda x: (segs[x], x)): print(f'{segs[s]}\t{s}')
