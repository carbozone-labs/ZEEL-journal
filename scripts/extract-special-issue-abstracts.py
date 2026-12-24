import json,subprocess,re,os,sys
src=sys.argv[1]; pdfdir=sys.argv[2]; out=sys.argv[3]
d=json.load(open(src))
def decode_line(line):
    # Some PDFs embed fonts whose glyph IDs are (ASCII - 29); pdftotext then emits control chars.
    dec=lambda l:''.join(chr(ord(c)+29) if 3<=ord(c)<=98 and ord(c)!=32 else c for c in l)
    if sum(1 for c in line if ord(c)<32 and c!='\t')>=1:
        return dec(line)
    if dec(line).strip().lower().rstrip(':') in ('abstract','keywords','key words','introduction','index terms'):
        return dec(line)
    return line
def pt(f,n=3):
    t=subprocess.run(['pdftotext','-l',str(n),f,'-'],capture_output=True).stdout.decode('utf-8','replace')
    return '\n'.join(decode_line(l) for l in t.split('\n'))
def norm(s): return re.sub(r'[^a-z0-9]+','',s.lower())
res={}
for s in d:
  for a in s['articles']:
    pid=a['paper_id']; t=pt(os.path.join(pdfdir,os.path.basename(a['local_pdf_path'])))
    rec={'abstract':None,'keywords':None,'status':''}
    m=re.search(r'(?im)^\s*abstract\s*[:\-–—]?\s*\n?(.*?)(?=^\s*(?:key\s*words?|index terms)\s*[:\-–—]|^\s*(?:1\.?|I\.)\s+introduction|^\s*introduction\b)',t,re.S)
    k=re.search(r'(?is)key\s*-?\s*words?\s*[:\-–—]\s*(.+?)(?=\n\s*\n|\n\s*(?:[IVX]+\.\s*)*(?:[IVX]+\.|\d+\.?)\s*[A-Z]|\n\s*Introduction|\nBJDD|$)',t)
    if k:
        kw=re.sub(r'\s+',' ',k.group(1)).strip().rstrip('.')
        parts=[re.sub(r'\s+',' ',p).strip() for p in re.split(r'[,;•·]',kw) if p.strip()]
        if 2<=len(parts)<=15 and all(len(p)<80 for p in parts): rec['keywords']=parts
    if not m: rec['status']='no-abstract-block (scanned/encoded PDF)'; res[pid]=rec; continue
    ext=re.sub(r'-\n(?=[a-z])','',m.group(1)); ext=ext.replace('¶','’'); ext=re.sub(r'\s+',' ',ext).strip()
    base=a['abstract'].strip(); trunc=base.endswith('...'); base_core=base[:-3] if trunc else base
    if norm(base)==norm(a['authors'].replace(', ',',')) or norm(base).startswith(norm(a['authors'])[:40]):
        ext0=re.sub(r'-\n(?=[a-z])','',m.group(1)) if m else ''
        ext0=ext0.replace('¶','’'); ext0=re.sub(r'\s+',' ',ext0).strip()
        if len(ext0)>200: rec['abstract']=ext0; rec['status']='backup abstract was the author list; taken from PDF (unverifiable against backup)'
        else: rec['status']='backup abstract was the author list; PDF abstract not recoverable'
        res[pid]=rec; continue
    nb,ne=norm(base_core),norm(ext)
    if len(ext)<len(base_core)*0.9 and trunc: rec['status']='extracted shorter than backup'
    elif ne.startswith(nb[:max(60,len(nb)-10)]) and nb[:60]==ne[:60]:
        rec['abstract']=ext; rec['status']='verified: backup text is a prefix of PDF abstract' if trunc else 'verified: backup abstract matches PDF'
    else: rec['status']='MISMATCH backup vs PDF'
    res[pid]=rec
json.dump(res,open(out,'w'),ensure_ascii=False,indent=1)
import collections
print(collections.Counter(r['status'].split(':')[0] for r in res.values()))
for pid,r in res.items():
    a=[x for s in d for x in s['articles'] if x['paper_id']==pid][0]
    print(f"{pid:<18} {r['status'][:48]:<48} backup={len(a['abstract']):>3} full={len(r['abstract'] or ''):>4} kw={len(r['keywords'] or [])}")
