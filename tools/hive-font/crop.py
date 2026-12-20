import sys, json
from PIL import Image, ImageDraw
import numpy as np
HERE=__import__('os').path.dirname(__import__('os').path.abspath(__file__))
D=sys.argv[1] if len(sys.argv)>1 else HERE
WORK=f'{D}/work'; __import__('os').makedirs(WORK, exist_ok=True)
# Shapes come from slide 4 (no letter labels). Slide 6 has the same runes at the same
# places with the letter names (A-Y, 1-5) that are used as the character map.
BOX={ # name: (slide, x0,y0,x1,y1)
 'N':(4,165,195,355,322),'R':(4,380,200,520,325),'K':(4,545,200,722,322),'A':(4,755,200,875,310),
 'G':(4,905,195,1060,315),'D':(4,1095,195,1275,325),
 'S':(4,180,500,320,590),'T':(4,350,495,450,622),'U':(4,485,495,645,615),
 'Q':(4,780,600,935,705),'1':(4,965,640,1085,662),'2':(4,1120,640,1260,662),'3':(4,1278,632,1415,672),
 '4':(4,1435,628,1580,676),'5':(4,1608,626,1752,685),'L':(4,1790,598,1930,705),
 'F':(4,630,758,780,866),'M':(4,790,755,970,870),'P':(4,990,742,1165,870),'B':(4,1190,752,1370,870),
 'C':(4,1385,742,1565,870),'I':(4,1575,742,1755,870),'H':(4,1773,742,1950,870),
 'J':(4,705,912,890,1035),'Y':(4,900,912,1080,1032),'E':(4,1090,912,1265,1032),'O':(4,1278,902,1428,1032),
 'V':(4,1438,915,1595,1040),'W':(4,1610,918,1770,1040),'X':(4,1790,918,1950,1040),
}
imgs={4:np.asarray(Image.open(f'{D}/slides/Hive-language-project-4-2048.webp').convert('RGB')).astype(int)}
out={}
sheet=Image.new('L',(10*200,4*200),255); dr=ImageDraw.Draw(sheet)
for i,(k,(s,x0,y0,x1,y1)) in enumerate(BOX.items()):
    a=imgs[s][y0:y1,x0:x1]
    dark=(a.max(axis=2)<110)  # black only (red/blue labels and grey are dropped)
    np.save(f'{WORK}/{ "u" if k.isupper() else "l"}{k}.npy', dark)
    im=Image.fromarray(np.where(dark,0,255).astype('uint8'))
    im.thumbnail((180,180)); sheet.paste(im,((i%10)*200+10,(i//10)*200+20)); dr.text(((i%10)*200+5,(i//10)*200+2),k,fill=0)
    out[k]=dict(slide=s,w=x1-x0,h=y1-y0)
sheet.save(f'{WORK}/sheet.png'); json.dump(out,open(f'{WORK}/boxes.json','w'))
print(len(out))
