from pathlib import Path
root=Path(__file__).resolve().parent.parent
source=(Path(__file__).parent/'luxury-blue.py').read_text(encoding='utf-8').split('themes=[')[0]
exec(source)
dest=root/'assets'
dest.mkdir(exist_ok=True)
palette=['101a39','244d91','6ca9f2','d7eaff']
artwork(1600,540,0,palette,901).save(dest/'midnight-tides.jpg',quality=94)
pals=[
 palette,['142344','48668e','b8d3f0','e3f2ff'],
 ['111e48','304eb0','8daaff','e3dcff'],['0a263b','17566b','68bbd2','d6f5ff'],
 ['18274a','305c8d','8ebfec','d6eaff'],['1b2549','4c548e','a6a8f0','e1dfff'],
 ['10243a','26627d','71c5df','d7f5ff'],['142a46','41658c','a5c9ed','e5f4ff']
]
for i,pal in enumerate(pals):
    artwork(520,520,i%4,pal,100+i).save(dest/('cover-'+str(i)+'.jpg'),quality=92)
