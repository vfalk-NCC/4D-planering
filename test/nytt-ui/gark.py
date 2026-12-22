import glob,os,sys
from PIL import Image,ImageDraw
P='/home/user/nytt-ui/granska/';import re;fs=[f for f in sorted(glob.glob(P+'*.png')) if re.search(sys.argv[1] if len(sys.argv)>1 else '.',f)];W=2000;H=1500
ark=[];im=None
def ny():
    global im,x,y,rh,d; im=Image.new('RGB',(W,H),'#888');d=ImageDraw.Draw(im);x=y=8;rh=0;ark.append(im)
ny()
B=[]
for f in fs:
    i=Image.open(f).convert('RGB')
    if i.width>760: s=760/i.width;i=i.resize((760,int(i.height*s)))
    if i.height>720: i=i.crop((0,0,i.width,720))
    B.append((os.path.basename(f)[:-4],i))
B.sort(key=lambda b:-b[1].height)
for n,i in B:
    if x+i.width>W: x=8;y+=rh+22;rh=0
    if y+i.height+16>H: ny()
    d.text((x,y),n,fill='white');im.paste(i,(x,y+14));x+=i.width+10;rh=max(rh,i.height)
for k,a in enumerate(ark): a.save(f'/tmp/claude-0/s/877830914521/scratchpad/gark{k}.png')
print(len(B),len(ark))
