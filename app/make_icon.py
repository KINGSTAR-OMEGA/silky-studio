from PIL import Image, ImageDraw, ImageFont
S=256; im=Image.new("RGBA",(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rectangle([8,8,S-8,S-8],fill=(24,27,38,255),outline=(122,92,255,255),width=10)
for i,c in enumerate([(91,141,239),(169,123,255),(43,182,115),(255,138,76)]):
    d.rectangle([40,48+i*14,40+176-i*30,48+i*14+9],fill=c+(255,))
try: f=ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf",120)
except Exception: f=ImageFont.load_default()
d.text((S/2,S*0.68),"S",font=f,fill=(255,255,255,255),anchor="mm")
im.save("silky.ico",sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])
