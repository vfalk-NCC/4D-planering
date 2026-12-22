import re,glob,sys,os
d=sys.argv[1];C={r'https://cdnjs\.cloudflare\.com/ajax/libs/[^"\'`\s)]*/([\w.-]+\.min\.js)':r'vendor-cdn/\1',r'https://unpkg\.com/pdf-lib@1\.17\.1/dist/(pdf-lib\.min\.js)':r'vendor-cdn/\1',r'https://cdn\.jsdelivr\.net/npm/@mlightcad/libredwg-web/dist/libredwg-web\.js':'./vendor-cdn/libredwg/dist/libredwg-web.js'}
for f in glob.glob(d+'/*.js')+glob.glob(d+'/*.html'):
    s=t=open(f,encoding='utf-8',newline='').read()
    for a,b in C.items():
        n=len(re.findall(a,s));s=re.sub(a,b,s)
        if n:print(os.path.basename(f),n)
    if s!=t:open(f,'w',encoding='utf-8',newline='').write(s)
