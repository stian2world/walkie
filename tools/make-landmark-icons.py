import math, os
import pathlib; OUT=str(pathlib.Path(__file__).resolve().parent.parent / 'img' / 'landmarks')
C30=math.cos(math.radians(30))
BLUE='#3D6FE6'; DEEP='#2C56C2'; INK='#1B2434'
# face palette: (top, left(+y face), right(+x face))
WHITE=('#FFFFFF','#E3EAFB','#B9CAF3')
STONE=('#F7F3EA','#E9DFC9','#CDBF9F')
BLUEF=('#8FB0F7','#5F8BEE','#3D6FE6')
GOLD=('#FFE08A','#F5C451','#D9A22E')
BROWN=('#C99878','#A8724F','#86553A')
GREEN=('#BFE5B4','#8FCB7E','#6BAE5B')
DARK=('#5E6A80','#3F4A5E','#2B3445')
RED=('#F5A3A3','#E06C6C','#C24E4E')
def P(x,y,z): return ((x-y)*C30, (x+y)*0.5 - z)
class Icon:
  def __init__(s): s.shapes=[]
  def poly(s, pts3, fill, stroke=DEEP, sw=0.9, op=1):
    s.shapes.append(('poly',[P(*p) for p in pts3],fill,stroke,sw,op))
  def raw(s, kind, *a): s.shapes.append((kind,)+a)
  def box(s,x0,y0,z0,dx,dy,dz,pal=WHITE,stroke=DEEP):
    x1,y1,z1=x0+dx,y0+dy,z0+dz
    s.poly([(x1,y0,z0),(x1,y1,z0),(x1,y1,z1),(x1,y0,z1)],pal[2],stroke)
    s.poly([(x0,y1,z0),(x1,y1,z0),(x1,y1,z1),(x0,y1,z1)],pal[1],stroke)
    s.poly([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],pal[0],stroke)
  def extrude(s,poly,z0,z1,pal=WHITE,stroke=DEEP):
    n=len(poly); faces=[]
    for i in range(n):
      a=poly[i]; b=poly[(i+1)%n]
      ex,ey=b[0]-a[0],b[1]-a[1]; nx,ny=ey,-ex  # outward for ccw (in x-right,y-down screen-like iso plane)
      if nx+ny<=0: continue
      col=pal[1] if ny>=nx else pal[2]
      depth=(a[0]+b[0]+a[1]+b[1])
      faces.append((depth,[(a[0],a[1],z0),(b[0],b[1],z0),(b[0],b[1],z1),(a[0],a[1],z1)],col))
    for _,f,c in sorted(faces): s.poly(f,c,stroke)
    s.poly([(x,y,z1) for x,y in poly],pal[0],stroke)
  def pyramid(s,x0,y0,z0,dx,dy,h,pal=GOLD):
    x1,y1=x0+dx,y0+dy; ap=(x0+dx/2,y0+dy/2,z0+h)
    s.poly([(x1,y0,z0),(x1,y1,z0),ap],pal[2]); s.poly([(x0,y1,z0),(x1,y1,z0),ap],pal[1])
  def win_y(s,x0,x1,y,z0,z1,fill='#2C56C2',op=0.55):  # window on +y face
    s.poly([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],fill,'none',0,op)
  def win_x(s,x,y0,y1,z0,z1,fill='#2C56C2',op=0.55):
    s.poly([(x,y0,z0),(x,y1,z0),(x,y1,z1),(x,y0,z1)],fill,'none',0,op)
  def tile(s,x0,y0,dx,dy):
    s.box(x0,y0,-0.35,dx,dy,0.35,('#EAF0FD','#D6E1FA','#C3D3F7'),'#C3D3F7')
  def svg(s,name,size=64):
    pts=[pt for sh in s.shapes if sh[0]=='poly' for pt in sh[1]]+[pt for sh in s.shapes if sh[0]=='circle' for pt in [(sh[1][0]-sh[2],sh[1][1]-sh[2]),(sh[1][0]+sh[2],sh[1][1]+sh[2])]]
    minx=min(p[0] for p in pts);maxx=max(p[0] for p in pts);miny=min(p[1] for p in pts);maxy=max(p[1] for p in pts)
    w,h=maxx-minx,maxy-miny; m=0.06; sc=size*(1-2*m)/max(w,h)
    ox=(size-w*sc)/2-minx*sc; oy=(size-h*sc)/2-miny*sc
    f=lambda p:f"{p[0]*sc+ox:.1f},{p[1]*sc+oy:.1f}"
    out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">']
    for sh in s.shapes:
      if sh[0]=='poly':
        _,pp,fill,stroke,sw,op=sh
        out.append(f'<polygon points="{" ".join(f(p) for p in pp)}" fill="{fill}" stroke="{stroke}" stroke-width="{1.3*sw:.2f}" stroke-linejoin="round" opacity="{op}"/>')
      elif sh[0]=='circle':
        _,c,r,fill,stroke=sh
        out.append(f'<circle cx="{c[0]*sc+ox:.1f}" cy="{c[1]*sc+oy:.1f}" r="{r*sc:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="1.2"/>')
    out.append('</svg>')
    open(os.path.join(OUT,name+'.svg'),'w').write('\n'.join(out))
def circ(ic,x,y,z,r,fill,stroke=DEEP): ic.raw('circle',P(x,y,z),r,fill,stroke)
def tree(ic,x,y,z=0,h=1.4,r=0.75):
  ic.box(x-0.1,y-0.1,z,0.2,0.2,h*0.5,BROWN,'#86553A'); circ(ic,x,y,z+h*0.5+r*0.8,r,'#8FCB7E','#5E9E50')

# 1 Flatiron: wedge, the narrow prow toward you
ic=Icon(); ic.tile(-0.5,-0.5,4.0,4.0)
tri=[(0.0,2.1),(2.1,0.0),(2.85,2.85)]
ic.extrude(tri,0,4.6,STONE,'#8C7A55')
for k in range(1,9):
  z=k*0.5
  ic.poly([(0.0,2.1,z),(2.85,2.85,z)],'none','#B8A57E',0.5); ic.poly([(2.1,0.0,z),(2.85,2.85,z)],'none','#A8956E',0.5)
for t in [0.2,0.45,0.7]:
  for k in range(1,8):
    z=k*0.55+0.1
    a=(0.0+2.85*t,2.1+0.75*t); ic.poly([(a[0],a[1],z),(a[0]+0.18,a[1]+0.05,z),(a[0]+0.18,a[1]+0.05,z+0.3),(a[0],a[1],z+0.3)],'#8C7A55','none',0,0.45)
    b=(2.1+0.75*t,0.0+2.85*t); ic.poly([(b[0],b[1],z),(b[0]+0.05,b[1]+0.18,z),(b[0]+0.05,b[1]+0.18,z+0.3),(b[0],b[1],z+0.3)],'#6E5E3E','none',0,0.45)
ic.extrude([(0.1,2.05),(2.05,0.1),(2.75,2.75)],4.6,4.95,STONE,'#8C7A55')
ic.svg('flatiron')

# 2 MetLife clock tower
ic=Icon(); ic.tile(-0.4,-0.4,3.0,3.0)
ic.box(0.2,0.2,0,1.8,1.8,5.6,WHITE)
for z in [1,1.8,2.6,3.4]:
  ic.win_y(0.45,0.85,2.0,z,z+0.45); ic.win_y(1.25,1.65,2.0,z,z+0.45); ic.win_x(2.0,0.45,0.85,z,z+0.45); ic.win_x(2.0,1.25,1.65,z,z+0.45)
circ(ic,1.1,2.0,4.6,0.42,'#FFFFFF',DEEP); circ(ic,2.0,1.1,4.6,0.38,'#FFFFFF',DEEP)
ic.box(0.4,0.4,5.6,1.4,1.4,0.5,WHITE); ic.pyramid(0.4,0.4,6.1,1.4,1.4,1.4,GOLD)
ic.box(1.05,1.05,7.5,0.1,0.1,0.6,GOLD,'#D9A22E')
ic.svg('metlife')

# 3 New York Life (gold pyramid top)
ic=Icon(); ic.tile(-0.4,-0.4,3.6,3.6)
ic.box(0,0,0,2.8,2.8,3.4,STONE,'#8C7A55')
for z in [0.8,1.6,2.4]:
  for x in [0.4,1.2,2.0]: ic.win_y(x,x+0.45,2.8,z,z+0.45); ic.win_x(2.8,x,x+0.45,z,z+0.45)
ic.box(0.5,0.5,3.4,1.8,1.8,0.9,STONE,'#8C7A55'); ic.pyramid(0.5,0.5,4.3,1.8,1.8,1.6,GOLD)
ic.svg('nylife')

# 4 Empire State
ic=Icon(); ic.tile(-0.5,-0.5,4.0,4.0)
ic.box(0,0,0,3,3,1.6,WHITE); ic.box(0.4,0.4,1.6,2.2,2.2,3.0,WHITE); ic.box(0.8,0.8,4.6,1.4,1.4,1.2,WHITE); ic.box(1.15,1.15,5.8,0.7,0.7,0.8,BLUEF)
ic.box(1.42,1.42,6.6,0.16,0.16,1.6,DARK,'#2B3445')
for z in [2.0,2.8,3.6]:
  for x in [0.7,1.3,1.9]: ic.win_y(x,x+0.3,2.6,z,z+0.5); ic.win_x(2.6,x,x+0.3,z,z+0.5)
ic.svg('empire')

# 5 Park
ic=Icon(); ic.box(0,0,-0.35,4,4,0.35,GREEN,'#6BAE5B')
ic.box(0.3,2.9,0,3.4,0.5,0.02,('#F1EAD8','#E3D9C0','#D0C3A3'),'#D0C3A3')
tree(ic,0.9,0.9,0,1.6,0.85); tree(ic,2.9,1.0,0,1.4,0.75); tree(ic,1.0,2.2,0,1.2,0.65)
ic.box(2.2,2.2,0,1.0,0.35,0.35,BROWN,'#86553A')
ic.svg('park')

# 6 Subway entrance (green globe lamps)
ic=Icon(); ic.tile(-0.4,-0.4,3.6,3.6)
ic.box(0.3,0.3,-0.01,2.4,1.6,0.05,DARK,'#2B3445')
for i in range(5): ic.box(0.5,0.4+i*0.28,-0.02,2.0,0.22,0.03,('#8A94A6','#5E6A80','#3F4A5E'),'#3F4A5E')
for x,y in [(0.3,0.3),(2.7,0.3),(0.3,1.9),(2.7,1.9)]: ic.box(x-0.05,y-0.05,0,0.1,0.1,1.1,DARK,'#2B3445')
ic.box(0.25,0.25,1.0,2.5,0.1,0.1,DARK,'#2B3445'); ic.box(0.25,1.85,1.0,2.5,0.1,0.1,DARK,'#2B3445')
for x,y in [(0.3,1.9),(2.7,1.9)]: circ(ic,x,y,1.45,0.3,'#4CC36E','#2E8A4B')
ic.svg('subway')

# 7 Market hall (Eataly): low building + striped awning
ic=Icon(); ic.tile(-0.4,-0.4,4.4,3.6)
ic.box(0,0,0,3.6,2.8,2.4,STONE,'#8C7A55')
for x in [0.4,1.4,2.4]: ic.win_y(x,x+0.7,2.8,0.2,1.3,'#5F8BEE',0.7)
for i in range(6):
  pal=RED if i%2==0 else WHITE
  x=i*0.6; ic.poly([(x,2.8,1.6),(x+0.6,2.8,1.6),(x+0.6,3.5,1.2),(x,3.5,1.2)],pal[1],'#C24E4E',0.6)
ic.svg('market')

# 8 Burger kiosk in the park
ic=Icon(); ic.box(-0.4,-0.4,-0.35,3.8,3.8,0.35,GREEN,'#6BAE5B')
ic.box(0.4,0.4,0,2.2,1.6,1.4,DARK,'#2B3445'); ic.win_y(0.6,2.4,2.0,0.6,1.2,'#FFE08A',0.9)
ic.box(0.2,0.2,1.4,2.6,2.0,0.2,('#B7E3C0','#7DC98F','#5BAE6E'),'#3F8A50')
ic.box(2.5,2.6,0,0.6,0.6,0.5,('#F7F3EA','#E9DFC9','#CDBF9F'),'#8C7A55'); ic.box(2.75,2.85,0.5,0.1,0.1,0.7,DARK,'#2B3445'); ic.pyramid(2.3,2.4,1.2,1.0,1.0,0.35,('#B7E3C0','#7DC98F','#5BAE6E'))
ic.svg('kiosk')

# 9 Church with pointed tower
ic=Icon(); ic.tile(-0.4,-0.4,4.4,3.4)
ic.box(0,0.4,0,2.6,1.8,1.8,STONE,'#8C7A55')
ic.poly([(0,2.2,1.8),(2.6,2.2,1.8),(2.6,1.3,2.8),(0,1.3,2.8)],STONE[1],'#8C7A55'); ic.poly([(2.6,0.4,1.8),(2.6,2.2,1.8),(2.6,1.3,2.8)],STONE[2],'#8C7A55')
ic.box(2.6,0.6,0,1.2,1.2,3.2,STONE,'#8C7A55'); ic.pyramid(2.6,0.6,3.2,1.2,1.2,2.0,BLUEF)
ic.win_y(0.5,0.8,2.2,0.6,1.4,'#5F8BEE',0.7); ic.win_y(1.6,1.9,2.2,0.6,1.4,'#5F8BEE',0.7); ic.win_x(3.8,0.95,1.45,1.6,2.6,'#5F8BEE',0.7)
ic.svg('church')

# 10 Brownstone with stoop and flag
ic=Icon(); ic.tile(-0.4,-0.4,3.4,3.6)
ic.box(0,0,0,2.4,2.2,3.4,BROWN,'#6E432C')
for z in [1.4,2.4]:
  for x in [0.3,1.0,1.7]: ic.win_y(x,x+0.4,2.2,z,z+0.6,'#FFF4D6',0.9)
for i in range(3): ic.box(0.9,2.2+i*0.25,0,0.7,0.25,1.0-i*0.33,BROWN,'#6E432C')
ic.box(2.38,0.3,2.6,0.05,0.05,0.9,DARK,'#2B3445'); ic.poly([(2.4,0.35,3.5),(2.4,1.1,3.5),(2.4,1.1,3.1),(2.4,0.35,3.1)],'#E06C6C','#C24E4E',0.5)
ic.box(-0.05,-0.05,3.4,2.5,2.3,0.2,DARK,'#2B3445')
ic.svg('brownstone')

# 11 Obelisk
ic=Icon(); ic.tile(-0.6,-0.6,3.2,3.2)
ic.box(0.2,0.2,0,1.6,1.6,0.4,STONE,'#8C7A55'); ic.box(0.5,0.5,0.4,1.0,1.0,0.5,STONE,'#8C7A55')
ic.extrude([(0.7,0.7),(1.3,0.7),(1.3,1.3),(0.7,1.3)][::-1],0.9,4.6,STONE,'#8C7A55'); ic.pyramid(0.7,0.7,4.6,0.6,0.6,0.6,STONE)
ic.svg('obelisk')

# 12 Store with rug
ic=Icon(); ic.tile(-0.4,-0.4,4.0,3.6)
ic.box(0,0,0,3.2,2.6,3.0,WHITE)
ic.win_y(0.3,1.5,2.6,0.2,1.6,'#5F8BEE',0.7); ic.win_y(1.8,2.9,2.6,0.2,1.6,'#5F8BEE',0.7)
ic.poly([(0.5,2.6,2.0),(2.7,2.6,2.0),(2.7,2.6,2.7),(0.5,2.6,2.7)],'#E06C6C','#C24E4E',0.6)
ic.poly([(0.7,2.6,2.15),(2.5,2.6,2.15),(2.5,2.6,2.55),(0.7,2.6,2.55)],'#FFE08A','#D9A22E',0.4)
ic.svg('store')

# 13 City hall: stone block with columns and a dome (Jersey City City Hall)
ic=Icon(); ic.tile(-0.4,-0.4,4.6,3.8)
ic.box(0,0,0,3.8,3.0,2.4,STONE,'#8C7A55')
for x in [0.9,1.5,2.1,2.7]: ic.box(x,3.0,0,0.2,0.25,1.9,WHITE,'#8C7A55')
ic.box(0.7,3.0,1.9,2.4,0.4,0.35,STONE,'#8C7A55')
for z in [0.6,1.5]:
  for y in [0.4,1.2,2.0]: ic.win_x(3.8,y,y+0.45,z,z+0.6,'#5F8BEE',0.6)
ic.box(1.3,0.9,2.4,1.2,1.2,0.6,WHITE)
circ(ic,1.9,1.5,3.6,0.85,'#F5C451','#D9A22E')
ic.box(1.85,1.45,4.3,0.1,0.1,0.6,GOLD,'#D9A22E')
ic.svg('cityhall')

# 14 Glass tower (tall residential tower)
ic=Icon(); ic.tile(-0.4,-0.4,3.0,3.0)
ic.box(0.2,0.2,0,1.8,1.8,7.2,BLUEF,'#2C56C2')
for k in range(1,14):
  z=k*0.5; ic.poly([(0.2,2.0,z),(2.0,2.0,z),(2.0,0.2,z)],'none','#DCE6FC',0.6)
ic.box(0.5,0.5,7.2,1.2,1.2,0.4,WHITE)
ic.svg('glasstower')

# 15 Pedestrian plaza: paved street, string lights, café tables
ic=Icon(); ic.box(0,0,-0.35,4.4,3.0,0.35,('#F1EAD8','#E3D9C0','#D0C3A3'),'#D0C3A3')
for x in [0.2,4.0]:
  for y in [0.2,2.6]: ic.box(x,y,0,0.12,0.12,2.0,DARK,'#2B3445')
for y in [0.26,2.66]:
  for i in range(8):
    x=0.3+i*0.48; circ(ic,x,y,1.85-0.25*math.sin(math.pi*i/7),0.12,'#FFE08A','#D9A22E')
for x,y,c in [(1.0,1.2,RED),(2.4,1.5,BLUEF),(3.3,0.9,GREEN)]:
  ic.box(x-0.03,y-0.03,0,0.06,0.06,1.0,DARK,'#2B3445'); ic.pyramid(x-0.5,y-0.5,1.0,1.0,1.0,0.35,c)
  ic.box(x-0.25,y-0.25,0,0.5,0.5,0.45,WHITE)
ic.svg('plaza')

# 16 Big clock on the waterfront (Colgate Clock)
ic=Icon(); ic.box(0,0,-0.35,3.6,2.2,0.35,('#B9CAF3','#8FB0F7','#5F8BEE'),'#3D6FE6')
for x in [0.9,2.7]: ic.box(x,1.0,0,0.15,0.15,1.4,DARK,'#2B3445')
circ(ic,1.8,1.1,2.7,1.05,'#C24E4E','#9E3A3A'); circ(ic,1.8,1.1,2.7,0.85,'#FFFFFF','#9E3A3A')
c=P(1.8,1.1,2.7); ic.raw('circle',c,0.08,INK,INK)
ic.shapes.append(('poly',[c,(c[0],c[1]-0.6)],'none',INK,1.6,1)); ic.shapes.append(('poly',[c,(c[0]+0.45,c[1]+0.15)],'none',INK,1.6,1))
ic.svg('clock')

# 17 PATH station entrance (orange)
ic=Icon(); ic.tile(-0.4,-0.4,3.6,3.6)
ic.box(0.3,0.3,-0.01,2.4,1.6,0.05,DARK,'#2B3445')
for i in range(5): ic.box(0.5,0.4+i*0.28,-0.02,2.0,0.22,0.03,('#8A94A6','#5E6A80','#3F4A5E'),'#3F4A5E')
ic.box(0.2,0.2,1.3,2.6,1.8,0.12,('#FFC266','#FF9900','#D97E00'),'#B36800')
for x,y in [(0.3,0.3),(2.7,0.3),(0.3,1.9),(2.7,1.9)]: ic.box(x-0.05,y-0.05,0,0.1,0.1,1.3,DARK,'#2B3445')
ic.box(0.9,1.95,1.42,1.2,0.08,0.45,('#FFFFFF','#FFFFFF','#FFFFFF'),'#B36800')
ic.svg('path')
print(sorted(os.listdir(OUT)))
