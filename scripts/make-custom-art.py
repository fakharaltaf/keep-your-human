# Writes the hand-drawn item SVGs (OpenMoji style: 72x72, 2px black outline, OpenMoji palette).
# Run: python3 scripts/make-custom-art.py   (then npm run sprites)
import os
S = 'stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
def svg(body): return f'<svg viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg">{body}</svg>\n'
def r(x,y,w,h,f,rx=0): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" {S}/>'
def c(x,y,rad,f): return f'<circle cx="{x}" cy="{y}" r="{rad}" fill="{f}" {S}/>'
def e(x,y,rx,ry,f): return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" {S}/>'
def p(d,f='none',w=2): return f'<path d="{d}" fill="{f}" stroke="#000" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def l(x1,y1,x2,y2,col='#000',w=2): return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{col}" stroke-width="{w}" stroke-linecap="round"/>'
BOWL = p('M12 42 H60 L54 58 H18 Z', '#61b2e4')
A = {
 'stove': r(14,24,44,40,'#d0cfce',2)+r(12,19,48,6,'#3f3f3f',2)+e(26,17,7,2,'#ea5a47')+e(46,17,7,2,'#ea5a47')
          +''.join(c(x,30,2,'#3f3f3f') for x in (22,30,42,50))+r(20,36,32,22,'#fff',2)+r(25,43,22,10,'#3f3f3f',1)+l(24,39,48,39),
 'table': r(14,35,5,28,'#6a462f')+r(53,35,5,28,'#6a462f')+r(8,28,56,7,'#a57939',2),
 'kibble': ''.join(c(x,y,3.6,col) for x,y,col in [(22,40,'#a57939'),(29,38,'#6a462f'),(36,37,'#a57939'),(43,38,'#6a462f'),(50,40,'#a57939'),(26,33,'#a57939'),(33,32,'#6a462f'),(40,32,'#a57939'),(47,34,'#6a462f'),(36,27,'#a57939')])+BOWL,
 'water': BOWL+e(36,42,24,4,'#92d3f5')+p('M30 34 q2 -4 4 0 q0 3 -2 3 q-2 0 -2 -3z','#92d3f5',1.5),
 'kibblepiece': p('M28 40 q8 -10 16 0 q4 8 -8 9 q-12 -1 -8 -9z','#a57939'),
 'towel': l(14,14,58,14,'#9b9b9a',4)+l(14,14,58,14)+r(20,14,32,48,'#ea5a47',2)+r(20,48,32,5,'#fff')+r(20,56,32,3,'#fff')+l(24,20,48,20,'#d22f27',2),
 'treadmill': p('M50 52 L56 22 L60 22 L56 52 Z','#9b9b9a')+r(44,12,20,9,'#61b2e4',2)+l(36,27,58,27,'#000',3)+r(6,50,60,10,'#3f3f3f',5)+l(12,52,60,52,'#9b9b9a',2)+c(12,55,2,'#d0cfce')+c(60,55,2,'#d0cfce'),
 'wheel': p('M22 66 L36 36 L50 66','none',4)+r(14,64,44,5,'#9b9b9a',2)+c(36,32,28,'none')+f'<circle cx="36" cy="32" r="28" fill="none" stroke="#f4aa41" stroke-width="4"/>'+c(36,32,30,'none')+c(36,32,26,'none')+''.join(l(36,32,36+26*__import__("math").cos(a*1.0472),32+26*__import__("math").sin(a*1.0472)) for a in range(6))+c(36,32,3,'#3f3f3f'),
 'wheelring': f'<circle cx="36" cy="36" r="28" fill="none" stroke="#f4aa41" stroke-width="4"/>'+c(36,36,30,'none')+c(36,36,26,'none')+''.join(l(36,36,36+26*__import__("math").cos(a*1.0472),36+26*__import__("math").sin(a*1.0472)) for a in range(6))+c(36,36,3,'#3f3f3f'),
 'remote': r(26,10,20,52,'#3f3f3f',5)+c(36,18,3,'#ea5a47')+''.join(c(x,y,1.8,'#d0cfce') for y in (28,35,42,49) for x in (31,36,41)),
 'remotehalf': r(26,30,20,32,'#3f3f3f',4)+p('M26 30 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l2 4','#3f3f3f')+''.join(c(x,y,1.8,'#d0cfce') for y in (42,49) for x in (31,36,41)),
 'whistle': p('M30 30 q-10 -16 6 -18 q14 0 8 18','none',2)+f'<path d="M30 30 q-10 -16 6 -18 q14 0 8 18" fill="none" stroke="#ea5a47" stroke-width="1.5"/>'+c(28,44,12,'#d0cfce')+r(28,32,28,10,'#d0cfce',2)+c(28,44,4,'#3f3f3f'),
 'blanket': r(10,46,52,12,'#8967aa',4)+r(12,36,48,11,'#b399c8',4)+r(14,26,44,11,'#8967aa',4)+''.join(c(x,31,1.6,'#fcea2b') for x in (22,32,42,52))+''.join(c(x,52,1.6,'#fcea2b') for x in (20,30,40,50)),
 'pillow': p('M14 30 Q36 22 58 30 Q64 41 58 52 Q36 60 14 52 Q8 41 14 30Z','#fff')+p('M18 34 Q36 29 54 34','none',1.5),
 'crib': r(8,18,5,46,'#a57939',1)+r(59,18,5,46,'#a57939',1)+r(10,46,52,6,'#92d3f5',2)+''.join(r(x,24,2.5,22,'#a57939') for x in range(17,56,6))+r(8,20,56,5,'#a57939',2)+r(8,52,56,5,'#a57939',2),
 'cone': p('M36 10 L50 58 H22 Z','#f4aa41')+p('M31.5 26 H40.5 L43 35 H29 Z','#fff')+p('M27 42 H45 L47 49 H25 Z','#fff')+r(14,57,44,6,'#e27022',2),
 'gate': ''.join(r(x,22,3,38,'#fff') for x in range(16,58,7))+r(10,18,52,6,'#fff',3)+r(10,56,52,6,'#fff',3)+r(8,16,5,48,'#d0cfce',2)+r(59,16,5,48,'#d0cfce',2)+r(52,34,8,6,'#61b2e4',2),
 'fan': c(36,28,19,'#e8f6fd')+e(36,19,5,8,'#61b2e4')+e(44,33,8,5,'#61b2e4')+e(28,33,8,5,'#61b2e4')+c(36,28,3,'#3f3f3f')+l(17,28,55,28,'#9b9b9a',1)+l(36,9,36,47,'#9b9b9a',1)+r(34,47,4,12,'#9b9b9a',1)+e(36,62,14,4,'#3f3f3f'),
 'litterbox': p('M8 44 H64 L59 60 H13 Z','#b399c8')+r(12,40,48,5,'#e9c98f',2)+p('M46 40 L56 22 l5 2 l-6 18','#61b2e4'),
 'switch': r(24,14,24,42,'#fff',4)+r(31,22,10,24,'#d0cfce',2)+r(32,23,8,10,'#fcea2b',2),
 'glue': r(22,24,28,38,'#fff',4)+r(22,36,28,12,'#61b2e4')+r(30,13,12,11,'#ea5a47',2)+p('M34 13 L36 6 L38 13')+e(54,56,6,3,'#fff')+c(58,46,3,'#fff'),
 'ballface': c(36,36,24,'#fff')+p('M14 30 Q36 40 58 30','none',1.5)+p('M30 12 Q24 36 32 60','none',1.5)+c(28,32,2.5,'#d22f27')+c(44,32,2.5,'#d22f27')+'<path d="M26 42 Q36 52 46 42" fill="none" stroke="#d22f27" stroke-width="3" stroke-linecap="round"/>',
 'freezer': r(8,30,56,32,'#fff',3)+r(6,22,60,9,'#d0cfce',3)+r(30,25,12,3,'#3f3f3f',1)+p('M36 38 V54 M29 42 L43 50 M43 42 L29 50','none',2)+'<path d="M36 38 V54 M29 42 L43 50 M43 42 L29 50" stroke="#61b2e4" stroke-width="1.2" fill="none"/>',
 'closet': r(14,8,44,56,'#8967aa',2)+l(36,8,36,64)+c(32,36,2,'#fcea2b')+c(40,36,2,'#fcea2b')+r(12,6,48,5,'#5b3f80',2)+r(18,64,4,4,'#3f3f3f')+r(50,64,4,4,'#3f3f3f'),
 'powerbox': r(16,14,40,44,'#9b9b9a',3)+p('M38 20 L28 38 H36 L32 52 L46 32 H38 L42 20 Z','#fcea2b')+p('M36 58 Q36 66 50 66 H66','none',3)+c(22,20,2,'#5c9e31')+c(50,20,2,'#ea5a47'),
 'marble': c(36,36,11,'#61b2e4')+p('M30 32 Q36 28 40 34 Q44 40 38 42','none',1.5),
 'button': c(36,36,11,'#ea5a47')+''.join(c(x,y,1.5,'#d22f27') for x,y in ((33,33),(39,33),(33,39),(39,39))),
 'block': p('M22 26 L30 18 H56 L48 26 Z','#f1b31c')+p('M48 26 L56 18 V44 L48 52 Z','#e27022')+r(22,26,26,26,'#fcea2b')+p('M29 46 L35 31 L41 46 M31 41 H39','none',2.5),
 'cutout': r(31,52,10,12,'#c19a65')+p('M22 64 L36 54 L50 64','none',2)+p('M18 30 Q18 8 36 8 Q54 8 54 30 Q54 40 46 44 L48 56 H24 L26 44 Q18 40 18 30Z','#c19a65')+c(36,26,14,'#b1cc33')+''.join(c(x,24,3,'#fff')+c(x,25,1.2,'#000') for x in (29,36,43))+p('M30 32 Q36 36 42 32','none',1.5)+r(26,40,20,14,'#5c9e31',2),
 'tank': r(10,18,52,38,'#e3f4fb',1)+r(10,48,52,10,'#e9c98f')+p('M10 18 V58 H62 V18','none',3)+l(10,18,62,18,'#3f3f3f',3)+l(14,22,18,26,'#fff',2),
 'earplugs': r(18,30,14,22,'#fcea2b',6)+r(40,24,14,22,'#fcea2b',6)+l(32,44,40,38,'#61b2e4',2),
 'knob': c(36,38,18,'#3f3f3f')+c(36,38,12,'#9b9b9a')+l(36,38,44,30,'#ea5a47',3)+''.join(l(36+21*__import__("math").cos(a),38+21*__import__("math").sin(a),36+24*__import__("math").cos(a),38+24*__import__("math").sin(a)) for a in (2.6,3.4,4.2,5.0,5.8,6.6)),
 'rockingchair': p('M22 12 L26 44','none',3)+r(20,10,10,36,'#a57939',3)+r(22,40,30,6,'#a57939',2)+l(26,46,24,58,'#6a462f',3)+l(48,46,50,58,'#6a462f',3)+p('M12 58 Q36 66 60 56','none',4)+'<path d="M12 58 Q36 66 60 56" fill="none" stroke="#a57939" stroke-width="2"/>'+l(48,40,50,26,'#6a462f',2),
 'pizzabox': r(10,40,52,14,'#c19a65',2)+p('M10 40 L16 32 H66 L62 40','#e0c08f')+c(36,47,4,'#ea5a47'),
 'tape': p('M36 52 L62 52 L60 62 L34 62 Z','#f6e7b8')+c(36,36,18,'#f1b31c')+c(36,36,9,'#fff')+p('M30 20 Q36 17 42 20','none',1.5),
 'floorlamp': e(36,16,14,8,'#fcea2b')+l(36,22,36,60,'#3f3f3f',3)+e(36,62,12,4,'#3f3f3f'),
 'dogcoat': p('M14 30 Q36 18 58 30 L54 54 Q36 60 18 54 Z','#b1cc33')+c(36,40,4,'#5c9e31')+''.join(c(x,y,2,'#5c9e31') for x,y in ((30,33),(36,31),(42,33)))+p('M14 30 L8 24 M58 30 L64 24'),
 'babyfood': r(26,22,20,34,'#fff',3)+r(24,16,24,8,'#f4aa41',2)+r(26,34,20,10,'#b1cc33'),
 'shelf': r(6,30,60,8,'#a57939',2)+p('M14 38 L20 52 M58 38 L52 52','none',3),
 'easel': p('M20 64 L30 14 M52 64 L42 14 M36 14 V64','none',3)+r(20,18,32,28,'#fff',2)+p('M26 38 Q32 26 38 34 T48 30','none',2),
 'speaker': r(22,16,28,42,'#3f3f3f',4)+c(36,44,9,'#9b9b9a')+c(36,26,5,'#9b9b9a'),
 'telescope': p('M14 44 L50 22 L56 32 L20 54 Z','#61b2e4')+l(34,40,26,62,'#3f3f3f',2)+l(34,40,44,62,'#3f3f3f',2),
}
os.makedirs('art/custom', exist_ok=True)
for name, body in A.items():
    open(f'art/custom/{name}.svg', 'w').write(svg(body))
print(len(A), 'custom sprites')
