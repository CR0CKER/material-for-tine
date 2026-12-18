# Contact sheet: sheet.py <dir> <scheme> <out> [names...]
import sys
from PIL import Image
d, scheme, out, *names = sys.argv[1:]
names = names or ["home","drawer","edit","search","settings","menu","right","pagemenu"]
ims = [Image.open(f"{d}/{scheme}-{n}.png") for n in names]
w = 360; h = int(ims[0].height * w / ims[0].width)
sheet = Image.new("RGB", (w*4+30, h*((len(ims)+3)//4)+10*((len(ims)+3)//4)), "#888")
for i, im in enumerate(ims):
    sheet.paste(im.resize((w, h), Image.LANCZOS), ((i%4)*(w+10), (i//4)*(h+10)))
sheet.save(out)
