# Draws images/notation-graph.svg (the notation pop-up in section 1.2).
# Run from this folder: python3 notation-graph.py notation-graph.svg
import random, sys
W,H=660,420; L,R,T,B=56,600,22,360
X0,X1,Y0,Y1=0,10,0,10
sx=lambda x: L+(x-X0)/(X1-X0)*(R-L)
sy=lambda y: B-(y-Y0)/(Y1-Y0)*(B-T)
tb0,tb1=1.3,0.72      # true line
fb0,fb1=2.9,0.46     # fitted line
random.seed(4)
xs=[0.7,1.3,1.9,3.3,3.9,4.6,5.2,5.8,6.4,7.0,9.4]
pts=[(x, tb0+tb1*x+random.gauss(0,0.8)) for x in xs]
xi=2.6; yi=7.0; Ei=tb0+tb1*xi; yh=fb0+fb1*xi
GREY="#555"; GREEN="#637238"; OR="#D55E00"; BL="#0072B2"
o=[]
a=o.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Helvetica, Arial, sans-serif" font-size="14">')
a('<defs><marker id="ah" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#333"/></marker></defs>')
a(f'<rect width="{W}" height="{H}" fill="#fff"/>')
# axes
a(f'<line x1="{L}" y1="{B}" x2="{R+20}" y2="{B}" stroke="#333" marker-end="url(#ah)"/>')
a(f'<line x1="{L}" y1="{B}" x2="{L}" y2="{T-10}" stroke="#333" marker-end="url(#ah)"/>')
a(f'<text x="{R+18}" y="{B+22}" font-style="italic" font-family="Georgia, serif" font-size="17">x</text>')
a(f'<text x="{L-30}" y="{T}" font-style="italic" font-family="Georgia, serif" font-size="17">Y</text>')
# x_i guide
a(f'<line x1="{sx(xi)}" y1="{B}" x2="{sx(xi)}" y2="{sy(yi)}" stroke="#bbb" stroke-dasharray="2 4"/>')
a(f'<text x="{sx(xi)}" y="{B+22}" text-anchor="middle" font-family="Georgia, serif" font-size="16"><tspan font-style="italic">x</tspan><tspan font-size="11" dy="4" font-style="italic">i</tspan></text>')
# points
for x,y in pts: a(f'<circle cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="5" fill="#9aa0a6" fill-opacity=".75"/>')
# lines
a(f'<line x1="{sx(0)}" y1="{sy(tb0)}" x2="{sx(10)}" y2="{sy(tb0+tb1*10)}" stroke="{GREY}" stroke-width="2.5" stroke-dasharray="9 6"/>')
a(f'<line x1="{sx(0)}" y1="{sy(fb0)}" x2="{sx(10)}" y2="{sy(fb0+fb1*10)}" stroke="{GREEN}" stroke-width="3"/>')
# intercepts
a(f'<circle cx="{sx(0)}" cy="{sy(tb0)}" r="4.5" fill="#fff" stroke="{GREY}" stroke-width="2"/>')
a(f'<circle cx="{sx(0)}" cy="{sy(fb0)}" r="4.5" fill="{GREEN}"/>')
def sub(base,s,col,x,y,anchor="end",hat=False,size=16):
    return (f'<text x="{x}" y="{y}" text-anchor="{anchor}" fill="{col}" font-family="Georgia, serif" font-size="{size}">'
            f'<tspan font-style="italic">{base}</tspan><tspan font-size="{size*0.68:.0f}" dy="4"{' font-style="italic"' if s=="i" else ""}>{s}</tspan></text>')
a(sub("β","0",GREY,L-8,sy(tb0)+5))
a(sub("b","0",GREEN,L-8,sy(fb0)+5))
# line labels
a(f'<text x="{sx(10)-4}" y="{sy(tb0+tb1*10)-16}" text-anchor="end" fill="{GREY}" font-family="Georgia, serif" font-size="15">True line: E(<tspan font-style="italic">Y</tspan> | <tspan font-style="italic">x</tspan>) = <tspan font-style="italic">β</tspan><tspan font-size="10" dy="4">0</tspan><tspan dy="-4"> + </tspan><tspan font-style="italic">β</tspan><tspan font-size="10" dy="4">1</tspan><tspan dy="-4" font-style="italic">x</tspan></text>')
a(f'<text x="{sx(10)-4}" y="{sy(fb0+fb1*10)+62}" text-anchor="end" fill="{GREEN}" font-family="Georgia, serif" font-size="15">Fitted line: <tspan font-style="italic">ŷ</tspan> = <tspan font-style="italic">b</tspan><tspan font-size="10" dy="4">0</tspan><tspan dy="-4"> + </tspan><tspan font-style="italic">b</tspan><tspan font-size="10" dy="4">1</tspan><tspan dy="-4" font-style="italic">x</tspan></text>')
# error and residual segments
dx=9
a(f'<line x1="{sx(xi)-dx}" y1="{sy(yi)}" x2="{sx(xi)-dx}" y2="{sy(Ei)}" stroke="{OR}" stroke-width="3"/>')
for yy in (yi,Ei): a(f'<line x1="{sx(xi)-dx-5}" y1="{sy(yy)}" x2="{sx(xi)-dx+5}" y2="{sy(yy)}" stroke="{OR}" stroke-width="2"/>')
a(f'<line x1="{sx(xi)+dx}" y1="{sy(yi)}" x2="{sx(xi)+dx}" y2="{sy(yh)}" stroke="{BL}" stroke-width="3"/>')
for yy in (yi,yh): a(f'<line x1="{sx(xi)+dx-5}" y1="{sy(yy)}" x2="{sx(xi)+dx+5}" y2="{sy(yy)}" stroke="{BL}" stroke-width="2"/>')
# marks on lines
a(f'<circle cx="{sx(xi)}" cy="{sy(Ei)}" r="5" fill="#fff" stroke="{GREY}" stroke-width="2"/>')
a(f'<rect x="{sx(xi)-5}" y="{sy(yh)-5}" width="10" height="10" fill="{GREEN}"/>')
# the observation
a(f'<circle cx="{sx(xi)}" cy="{sy(yi)}" r="7" fill="{OR}" stroke="#fff" stroke-width="2"/>')
a(sub("y","i","#222",sx(xi),sy(yi)-14,anchor="middle",size=17))
# labels for segments (left: error, right: residual)
my=(sy(yi)+sy(Ei))/2
a(f'<text x="{sx(xi)-dx-12}" y="{my-4}" text-anchor="end" fill="{OR}" font-family="Georgia, serif" font-size="15">error <tspan font-style="italic">ε</tspan><tspan font-size="10" dy="4" font-style="italic">i</tspan></text>')
a(f'<text x="{sx(xi)-dx-12}" y="{my+16}" text-anchor="end" fill="{OR}" font-family="Georgia, serif" font-size="13">= <tspan font-style="italic">y</tspan><tspan font-size="9" dy="4" font-style="italic">i</tspan><tspan dy="-4"> − E(</tspan><tspan font-style="italic">Y</tspan> | <tspan font-style="italic">x</tspan><tspan font-size="9" dy="4" font-style="italic">i</tspan><tspan dy="-4">)</tspan></text>')
ry=(sy(yi)+sy(yh))/2
a(f'<text x="{sx(xi)+dx+12}" y="{ry-4}" fill="{BL}" font-family="Georgia, serif" font-size="15">residual <tspan font-style="italic">e</tspan><tspan font-size="10" dy="4" font-style="italic">i</tspan></text>')
a(f'<text x="{sx(xi)+dx+12}" y="{ry+16}" fill="{BL}" font-family="Georgia, serif" font-size="13">= <tspan font-style="italic">y</tspan><tspan font-size="9" dy="4" font-style="italic">i</tspan><tspan dy="-4"> − </tspan><tspan font-style="italic">ŷ</tspan><tspan font-size="9" dy="4" font-style="italic">i</tspan></text>')
# point labels on lines
a(f'<text x="{sx(xi)+12}" y="{sy(Ei)+22}" text-anchor="start" fill="{GREY}" font-family="Georgia, serif" font-size="13">E(<tspan font-style="italic">Y</tspan> | <tspan font-style="italic">x</tspan><tspan font-size="9" dy="4" font-style="italic">i</tspan><tspan dy="-4">)</tspan></text>')
a(f'<text x="{sx(xi)+dx+14}" y="{sy(yh)-7}" fill="{GREEN}" font-family="Georgia, serif" font-size="13"><tspan font-style="italic">ŷ</tspan><tspan font-size="9" dy="4" font-style="italic">i</tspan></text>')
a('</svg>')
open(sys.argv[1],'w').write("\n".join(o)+"\n")
