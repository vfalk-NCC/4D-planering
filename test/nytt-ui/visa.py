from PIL import Image,ImageDraw,ImageFont
import glob
U='/tmp/claude-0/s/877830914521/scratchpad/v_'
f=[x for x in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'Sans' in x and 'Bold' not in x and 'Oblique' not in x and 'Italic' not in x]
F=ImageFont.truetype(f[0],26) if f else ImageFont.load_default()
def ark(names,pre,out,W=None):
    I=[(n,Image.open(U+pre+n+'.png').convert('RGB')) for n in names]
    w=sum(i.width for _,i in I)+30*(len(I)+1);h=max(i.height for _,i in I)+90
    o=Image.new('RGB',(w,h),'#e9ebed');d=ImageDraw.Draw(o);x=30
    for n,i in I: d.text((x,18),n,fill='#1c2126',font=F);o.paste(i,(x,60));x+=i.width+30
    o.save('/tmp/claude-0/s/877830914521/scratchpad/'+out)
ark(['Lager','Egenskaper','4D-planering','Placerat objekt','Byggdel'],'','paneler.png');ark(['Flytta','Mät','Vyer','Visa','Exportera','Fäst mot'],'m_','menyer.png')
