from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).parent
im=Image.open(p/'01-sonora-graphite.png').convert('RGB')
pixels=np.array(im)
colors={'101414':'0b1423','141918':'101d30','1a211e':'142238','1b2320':'17263b',
        'c8f36a':'66baff','a4b1a9':'a5b6cd','344135':'273f5a','303b34':'25364b',
        '38463e':'293c55','344138':'2b405a','354039':'2b405a','172318':'12233b',
        '19241b':'10233b','425347':'354b67'}
for old,new in colors.items():
    before=tuple(bytes.fromhex(old));after=tuple(bytes.fromhex(new))
    pixels[np.all(pixels==before,axis=2)]=after
out=Image.fromarray(pixels)
hsv=np.array(out.convert('HSV')).astype(float)
h,s=hsv[:,:,0],hsv[:,:,1]
weight=np.clip((h-155)/18,0,1)*np.clip((235-h)/18,0,1)*np.clip((s-25)/55,0,1)
hsv[:,:,0]=h*(1-weight)+158*weight
out=Image.fromarray(np.uint8(np.clip(hsv,0,255)),'HSV').convert('RGB')
out.save(p/'04-sonora-blue.png',optimize=True)
