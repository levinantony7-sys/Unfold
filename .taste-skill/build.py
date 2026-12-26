"""Builds index.html from index.template.html: fills in the counts from the case data, so the page never goes stale.

Run from anywhere: python .taste-skill/build.py   (needs node, to read assets/data.js)
"""
import json, pathlib, re, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
READ = """const fs=require('fs'),vm=require('vm'),c={};vm.createContext(c);
vm.runInContext(fs.readFileSync('assets/data.js','utf8')+';this.C=CASES;this.F=FRAMEWORKS',c);
const r=JSON.parse(fs.readFileSync('content/real-cases.json','utf8')).cases;
console.log(JSON.stringify({CASES:c.C.length+r.length,ILL:c.C.length,REAL:r.length,FRAMEWORKS:c.F.length}))"""
counts = json.loads(subprocess.run(['node', '-e', READ], cwd=ROOT, capture_output=True, text=True, check=True).stdout)

html = (ROOT / '.taste-skill' / 'index.template.html').read_text(encoding='utf-8')
for key, value in counts.items():
    html = html.replace('{{' + key + '}}', str(value))
left = re.findall(r'{{\w+}}', html)
if left:
    raise SystemExit(f'unfilled: {left}')
(ROOT / 'index.html').write_text(html, encoding='utf-8')
print('index.html built', counts)
