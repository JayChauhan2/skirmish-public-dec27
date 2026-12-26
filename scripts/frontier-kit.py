"""Run in Blender from the project root to rebuild the archipelago mesh library."""
import bpy, math, json, pathlib
from math import sin,cos,pi
root=pathlib.Path(__file__).resolve().parents[1]
library={}
from mathutils import Vector
from mathutils.bvhtree import BVHTree
# Short cosine-weighted hemisphere probes bake contact shadows into the reusable geometry.
def occlusion(m):
    tree=BVHTree.FromPolygons([v.co for v in m.vertices],[f.vertices[:] for f in m.polygons])
    probes=[]
    for j in range(20):
        a=j*2.39996
        r=((j+.5)/20)**.5
        probes.append(Vector((r*cos(a),r*sin(a),(1-r*r)**.5)))
    ao={}
    for f in m.polygons:
        basis=f.normal.to_track_quat('Z','Y')
        rays=[basis@p for p in probes]
        for i in f.vertices:
            origin=m.vertices[i].co.lerp(f.center,.075)+.018*f.normal
            dark=0
            for ray in rays:
                d=tree.ray_cast(origin,ray,.94)[3]
                if d!=None:dark+=1-d/.94
            ao[f.index,i]=round(100-69*dark/len(rays))
    return [ao[t.polygon_index,i] for t in m.loop_triangles for i in t.vertices]
colors=['79553b','f4ca66','372937','ffecad','ffffff','726658','b43832','428779']
# Palette slots 0 and 1 take the local roof and limestone colors in game.
palette=['367e98','eddabd']+colors
scene=bpy.data.scenes.new('Sea Courts')
def begin():
    global verts,faces,slots
    verts=[]; faces=[]; slots=[]
def tower(x,y,z,r,h,c,n=8,t=1,w=1,rot=0):
    start=len(verts)
    for a,b in [(1,0),(t,h)]:
        for j in range(n):
            u=2*pi*(j+.5)/n
            p,q=r*a*cos(u),r*a*w*sin(u)
            verts.append((x+p*cos(rot)-q*sin(rot),-y+p*sin(rot)+q*cos(rot),z+b))
    for j in range(n):
        i=start+j; k=start+(j+1)%n
        faces.append((i,k,k+n,i+n));slots.append(c)
    faces.append(tuple(range(start+n,start+2*n)));slots.append(c)
def box(x,y,z,w,d,h,c,rot=0):
    tower(x,y,z,w*.707107,h,c,4,1,d/w,rot)
def finish(key):
    if key.startswith('house') and key not in ('house10','house11'):
        # Recessed door surround, projecting sill and chimney cap.
        for side in (-1,1):
            box(side*.36,1.055,-.12,.12,.17,1.39,2)
        box(0,1.13,1.24,.99,.48,.12,2)
        box(0,1.19,-.13,1.01,.44,.19,7)
        if key=='house12':
            box(0,1.14,.06,.58,.12,1.11,4)
            for j in (-1,1):box(j*1.24,0,1.48,.2,2.29,.13,2)
            tower(.81,-.54,3.38,.35,.08,4,6)
    m=bpy.data.meshes.new(key);m.from_pydata(verts,[],faces);m.update()
    for i,h in enumerate(palette):
        mat=bpy.data.materials.get('Sea '+h) or bpy.data.materials.new('Sea '+h)
        mat.use_nodes=True
        color=tuple((int(h[j:j+2],16)/255)**2.2 for j in (0,2,4))+(1,)
        mat.diffuse_color=color
        next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=color
        m.materials.append(mat)
    for p,c in zip(m.polygons,slots):p.material_index=c
    o=bpy.data.objects.new(key,m);scene.collection.objects.link(o)
    o.location=(len(library)%5*14,len(library)//5*14,0)
    m.calc_loop_triangles()
    library[key]=[[round(v*100) for p in m.vertices for v in (p.co.x,p.co.z,-p.co.y)],
        [v for tri in m.loop_triangles for v in (*tri.vertices,tri.material_index)]]
    if key.startswith("house") or key[0].isupper():library[key].append(occlusion(m))
    return o
def roof(i,x,y,z,r):
    n=[6,12,7,4,4,8,12,8,8,6][i]
    if i in (1,6,8):
        for k,(a,b) in enumerate([(1,1.06),(1.06,.91),(.91,.6),(.6,.03)]):
            tower(x,y,z+k*r*.32,r*a,r*.32,3 if i==1 else 0,n,b/a)
        tower(x,y,z+1.25*r,.1*r,.58*r,3,6,.02)
    elif i in (5,7,9):
        tower(x,y,z,r,.32*r,7,n,1.1)
        tower(x,y,z+.32*r,r,.12*r,4,n)
        for k in range(n):
            a=k*2*pi/n
            box(x+r*cos(a),y+r*sin(a),z+.32*r,.37*r,.36*r,.48*r,1,a)
        if i==7:
            tower(x,y,z+.43*r,r*.62,r*1.2,2,8,.7)
            tower(x,y,z+1.6*r,r*.51,.15*r,8)
    else:
        tower(x,y,z,r,.17*r,3 if i==4 else 2,n,.84)
        tower(x,y,z+.17*r,.88*r,r*[2,.8,1.2,1.65,.72][i],0,n,.025)
        if i==0:tower(x,y,z+1.41*r,.36*r,.8*r,6,n,.01)
# Form follows the terrain. Coordinates face the public approach (+y).
def gable(x,y,z,w,d,h,mat):
    start=len(verts)
    for dy in (d/2,-d/2):
        verts.extend([(x-w/2,-y+dy,z),(x+w/2,-y+dy,z),(x,-y+dy,z+h)])
    for f in [(0,1,2),(3,5,4),(0,2,5,3),(2,1,4,5)]:
        faces.append(tuple(start+k for k in f));slots.append(2 if len(f)==3 else mat)
def lodge(x,y,z,w,d,h,roofmat=0,wall=1):
    box(x,y,z,w,d,h,wall)
    for s in [-1,1]:
        box(x+s*w*.47,y,z,w*.07,d+.1,h,2)
        for a in [-.26,0,.26]:
            box(x+s*w*.5,y+d*a,z+h*.44,.05,.34,.63,4)
    for k in range(3):
        box(x,y,z+h*(.17+.39*k),w+.1,d+.1,.11,2)
    for j in (-1,0,1):
        box(x+w*.28*j,y+d/2,z+h*.52,.39,.14,h*.29,4)
        box(x+w*.28*j,y+d/2+.07,z+h*.6,.18,.04,h*.16,5)
    gable(x,y,z+h,w+.5,d+.45,w*.53,roofmat)
    box(x,y,z+h+w*.53,.15,d+.7,.15,3 if roofmat==0 else 2)
    # Projecting rafters, weatherboards and a shuttered attic.
    for side in [-1,1]:
        box(x+side*(w*.5+.2),y,z+h-.07,.14,d+.55,.19,2)
        for j in range(1,4):
            box(x+side*(w+.5)*j/8,y,z+h+w*.53*(1-j/4),.13,d+.49,.09,roofmat)
    box(x,y+d*.5+.24,z+h+.12,w*.19,.08,w*.19,4)
    box(x,y+d*.5+.29,z+h+.15,w*.12,.04,w*.13,5)
def drum(x,y,z,r,h,mat=1,cap=0,n=12):
    tower(x,y,z,r,h,mat,n,.92)
    for f in (.07,.76,.98):tower(x,y,z+h*f,r*(1.07-.06*f),.14,7 if f<.5 else 3,n)
    for j in range(n):
        a=j*2*pi/n
        box(x+.955*r*sin(a),y+.955*r*cos(a),z+h*.55,r*.24,.16,h*.18,4,a)
        if j%2==0:
            box(x+1.035*r*sin(a),y+1.035*r*cos(a),z+h*.565,r*.13,.055,h*.125,5,a)
        box(x+r*sin(a),y+r*cos(a),z+h*.53,r*.32,.22,.072,7,a)
    if cap>=0:
        tower(x,y,z+h+.12,r*1.23,r*1.54,cap,n,.035)
        for k in range(3):
            radius=r*(1.27-k*.31)
            tower(x,y,z+h+.12+r*.4*k,radius,.085,3 if k==0 else cap,n,.94)
        tower(x,y,z+h+.11+r*1.54,.085,.36,3,6,.06)
    else:
        for j in range(n):
            a=j*2*pi/n
            box(x+r*.86*sin(a),y+r*.86*cos(a),z+h+.12,r*.33,.25,.34,mat,a)
def dome(x,y,z,r,c):
    for j in range(5):
        a,b=j*pi/10,(j+1)*pi/10
        tower(x,y,z+r*sin(a),r*cos(a),r*(sin(b)-sin(a)),c,16,max(.01,cos(b)/cos(a)))
    for k in (0,2,4):
        tower(x,y,z+sin(k*pi/10)*r,r*cos(k*pi/10)+.045,.074,3,16,.96)
    tower(x,y,z+r,.105,.58,3,8,.05)
def columns(x,y,z,n,length,h,c=1):
    for k in range(n):
        u=x-length/2+k*length/(n-1)
        tower(u,y,z,.135,h,c)
        for f in [0,h-.17]:box(u,y,z+f,.4,.43,.17,3)
    box(x,y,z+h,length+.55,.53,.24,c)
def stair(x,y,w,n,h,step=.27):
    # Recess the top tread below the landing so the two surfaces never share depth.
    for j in range(n):box(x,y-j*step,-.08,w,step+.02,.08+h*(j+1)/n-(.04 if j==n-1 else 0),7 if j%2 else 1)
def beacon(x,y,z):
    tower(x,y,z,.11,1.55,2)
    tower(x,y,z+1.52,.15,.34,3,6,2)
    tower(x,y,z+1.86,.23,.59,5,7,.02)
def seat(i):
    if i==0: # Frosthold, split ice cliffs with a covered bridge
        for s in [-1,1]:
            for j in range(5):
                x=s*(2.02+.41*sin(j*4)); y=-2.65+j*1.28
                tower(x,y,-.5,1.61,2.2+.25*cos(j),7,6,.8)
                tower(x,y,1.7+.25*cos(j),1.32,.14,6,6,.9)
            lodge(s*2,-.6,1.6,2.15,4.9,3.6+.7*s,6,7)
            drum(s*2,2.1,.2,.96,4.1+.65*s,1,6,6)
        lodge(0,-2,2.6,2.38,2,2.8,6)
        box(0,.74,3.35,3.6,1.25,.37,7)
        columns(0,1.24,3.71,6,2.53,1.06,2)
        box(0,.77,4.98,3.27,1.73,.28,6)
        stair(0,3.81,1.8,15,2.67)
    elif i==1: # Sunspire, inner court, cistern and high wind catchers
        box(0,0,-.42,6.55,5.9,1.17,1)
        box(0,-1.3,.75,5.38,3.2,2.23,1)
        tower(-.42,-1,2.97,1.92,.42,3,16)
        dome(-.42,-1,3.39,1.82,9)
        for x,y,h in [(-2.62,1.85,3.1),(2.39,-1.95,6.87),(2.7,2,2.26)]:
            box(x,y,.75,1.28,1.3,h,1)
            for j in [-1,0,1]:box(x+j*.32,y+.66,h+.75-1,.16,.08,.79,4)
            box(x,y,h+.75,1.57,1.57,.17,3)
        columns(0,.4,.75,8,4.54,1.8)
        tower(0,1.67,.75,.94,.17,3,16)
        tower(0,1.67,.92,.82,.04,9,16)
        stair(0,3.91,3,4,.75)
    elif i==2: # Mistvale, high arboreal watch
        for j in range(9):
            a=j*2*pi/9
            tower(1.36*sin(a),1.36*cos(a),-.24,1.06,1.65,2,6,.24)
        tower(0,0,0,1.67,6.5,2,10,.47)
        for x,y,h,r in [(0,0,4,2.26),(-2.24,-1.27,2.4,1.28),(2.3,.53,1.9,1.17)]:
            tower(x,y,0,.58,h,2,7)
            tower(x,y,h-.28,r,.35,2,10,1.2)
            drum(x,y,h,r*.74,1.85,2,9,8)
            for j in range(7):
                a=j*2*pi/7
                tower(x+r*sin(a),y+r*cos(a),h,.07,.65,2)
                tower(x+r*sin(a),y+r*cos(a),h-.4,.73,.47,9,7,.46)
        for k in range(36):
            a=k*.16;box(1.95*sin(a),1.95*cos(a),k*.11,1,1,.15,2,a)
        stair(0,3.9,1.5,6,.22)
    elif i==3: # Stormreach, stepped longhouse with prow finials
        box(0,-.25,-.35,4.4,6,1.16,7)
        lodge(0,-.25,.81,3.5,5.7,3.05,4,2)
        for side in (-1,1):
            lodge(side*2.43,-.83,.5,1.32,4,1.96,9,2)
            for k in range(7):tower(side*1.81,-2.8+k*.85,.65,.15,3.35,2)
            for j in range(7):
                box(side*(.09+j*.13),2.74+j*.084,5.13+j*.26,.22,.41,.46,3)
        lodge(0,2.88,.81,1.6,.92,1.89,4,2)
        stair(0,4,2,4,.81)
    elif i==4: # Jadecrest, axial series of swept eaves
        box(0,0,-.3,6.28,5.5,1,7)
        for j in range(4):
            w=4.7-.8*j;z=.7+1.75*j
            box(0,-.7,z,w,2.66-.4*j,1.3,1)
            columns(0,.65-.2*j,z,5,w,1.07,8)
            for k in range(4):
                box(0,-.7,z+1.29+k*.15,w+1.53-.4*k,4-.39*j-.36*k,.18,9)
            for s in [-1,1]:
                for b in [-1,1]:
                    box(s*(w*.5+.74),-.7+b*(1.92-.19*j),z+1.42,.29,.27,.25,3)
        for s in [-1,1]:lodge(s*2.18,1.77,.7,1.39,1.89,1.34,9,8)
        stair(0,3.88,2.47,5,.7)
    elif i==5: # Blackwater, uneven stilt decks and a needle belfry
        for x,y,h in [(-1.86,.4,1.44),(.78,-1.3,2.1),(2,1.57,1)]:
            for s in [-1,1]:
                for j in [-1,0,1]:tower(x+s*1.03,y+j,-.55,.15,h+.58,2)
            box(x,y,h,2.92,3.2,.19,2)
            lodge(x,y,h+.18,2.1,2.5,1.8,4,7)
        drum(-1.71,-1.83,0,.98,6.9,7,4,6)
        tower(-1.71,-1.83,7,.79,3.5,4,6,.04)
        box(0,1.1,1.16,2.62,1.52,.26,2)
        stair(0,3.9,1.42,9,1.4)
    elif i==6: # Highgarden, terraced villa
        for k in range(3):
            z=k*1.38;w=6.8-.94*k;y=2.36-1.73*k
            box(0,y-.85,z-.3,w,2.18,1.68,1)
            columns(0,y+.27,z,8,w-.37,1.22)
            box(0,y-.54,z+1.41,w+.35,1.97,.19,8)
            for s in [-1,1]:
                tower(s*w*.44,y+.53,z+1.41,.243,.31,2)
                tower(s*w*.44,y+.53,z+1.72,.34,1.02,9,7,.05)
        lodge(0,-1.82,4.14,3.44,1.72,1.62,8)
        stair(0,4.1,2.55,6,1.38)
    elif i==7: # Ironpeak, staggered quarry buttresses
        for s in [-1,1]:
            for k in range(4):
                h=2.9+k*.98+s*.48;x=s*(2.14+.34*cos(k));y=2.1-k*1.62
                tower(x,y,-.6,1.5,h+.6,7,5,.76)
                tower(x,y,h,1.17,.24,4,5)
                box(s*1.37,y,0,.44,.64,h+.64,4)
            for j in range(6):box(s*1.17,2.78,j*.55,.32,.34,.39,3)
        box(0,0,3,4.4,3.82,1.86,7)
        box(0,1.99,3.47,4.4,.33,.57,4)
        box(0,.94,0,2.63,.4,3.1,4)
        for j in range(-4,5):box(.28*j,1.19,0,.1,.1,3,7)
        stair(0,3.84,2.38,7,.4)
    elif i==8: # Coral Isles, open crescent and pearl dome
        tower(0,0,-.32,3.84,1,1,18)
        for j in range(-7,8):
            a=j*.321;x=3*sin(a);y=-3*cos(a)
            tower(x,y,.68,.18,2.25,6)
            box(x,y,2.9,1.23,1.3,.21,1,-a)
            tower(x,y,3.1,.77,.48,0,8,.53)
        drum(0,-1.38,.68,1.83,3.64,6,-1)
        dome(0,-1.38,4.51,1.7,5)
        tower(0,.97,.68,1.32,.08,9,18)
        stair(0,4.24,1.66,4,.68)
    elif i==9: # Dreadhaven battery, dock mouth and light tower
        for side in [-1,1]:
            box(side*2.08,-.2,-.42,2.1,5.8,2.42,7)
            drum(side*2.13,1.91,0,1.38,2.48,4,-1,10)
            for k in range(4):
                box(side*3.07,-2.47+k*1.14,1.78,.87,.46,.5,4)
        box(0,-1.9,0,5.7,2.5,3.28,7)
        drum(1.62,-1.79,2.86,1.29,4.24,7,-1)
        tower(1.62,-1.79,7.11,.91,.96,5)
        tower(1.62,-1.79,8.07,1.24,1.24,8,8,.08)
        box(0,1.84,2.18,3.74,.81,.29,2)
        for j in range(-5,6):box(.24*j,1.85,1.76+.02*j*j,.15,.17,.13,4)
        stair(0,3.92,1.84,10,.48)
    elif i==10: # Sunstone
        tower(0,0,-.35,4,1.19,1,12)
        drum(0,-.9,.84,2.32,3.9,1,-1,16)
        dome(0,-.9,4.91,2.15,3)
        for s in [-1,1]:
            drum(s*2.43,1.12,.84,.89,2.69,1,8)
        columns(0,1.82,.84,6,3.1,1.98)
        stair(0,4.2,2.31,6,.84)
    elif i==11: # Frostpine
        lodge(0,-.76,0,4.26,4.43,2.92,9,2)
        lodge(-1.38,1.44,0,2.23,2.5,1.92,9,2)
        drum(2.1,-1.66,0,1.15,4.81,2,9,6)
        for j in range(31):
            a=.43+j*.18
            tower(3.56*sin(a),3.56*cos(a),-.38,.296,2.21,2,6)
            tower(3.56*sin(a),3.56*cos(a),1.83,.296,.53,2,6,.01)
        stair(0,4,1.8,5,.25)
    elif i==12: # Emberforge
        box(0,-.42,-.29,6.5,5,1.93,4)
        for j in [-1,0,1]:
            h=3.31+1.8*(j==0)
            tower(j*1.94,-1,1.64,1.08,h,7,8,.54)
            for k in [.17,.61,.96]:tower(j*1.94,-1,1.64+k*h,1.17-.46*k,.21,4,8)
            tower(j*1.94,-1,1.64+h,.62,.08,8,8)
            box(j*1.94,2.09,.37,1.13,.15,.89,8)
            box(j*1.94,2.18,.47,.84,.06,.53,5)
        stair(0,4,2.07,8,1.64)
        # Furnace gallery, flanking gatehouses, copper flues and white-hot throats.
        for side in (-1,1):
            x=side*2.64
            drum(x,1.64,-.18,.91,3.25,7,8,8)
            tower(x,1.64,4.53,.09,.74,3,6,.05)
            for k in range(4):
                box(side*3.19,-2.61+k*.98,-.34,.54,.42,2.44,7)
                box(side*3.19,-2.61+k*.98,2.1,.61,.48,.16,3)
            box(side*1.38,.26,1.64,.35,3.97,1.13,7)
            for k in range(6):
                box(side*1.38,-1.41+k*.68,2.76,.4,.36,.32,4)
            box(side*1.32,2.53,.02,.27,1.58,1.23,7)
        box(0,1.39,1.64,2.56,1.21,1.24,7)
        box(0,2.02,1.64,1.32,.14,1.18,4)
        for j in range(-3,4):
            box(j*.18,2.12,1.64,.09,.08,1.01,8 if j%2 else 5)
        gable(0,1.39,2.88,2.96,1.56,.95,8)
        for j in (-1,0,1):
            z=4.95+1.8*(j==0)
            x=j*1.94
            for a in range(8):
                u=a*pi/4
                tower(x+.68*sin(u),-1+.68*cos(u),z-.04,.13,.41,7,5)
            tower(x,-1,z+.09,.53,.08,5,12)
            for k in range(3):
                tower(x,-1,z-.51-k*.23,.79+k*.04,.09,3 if k==0 else 8,12)
    for s in [-1,1]:beacon(s*1.63,3.18,0)
for i,name in enumerate(['Frosthold','Sunspire','Mistvale','Stormreach','Jadecrest','Blackwater','Highgarden','Ironpeak','Coral Isles','Dreadhaven','Sunstone','Frostpine','Emberforge']):
    begin()
    seat(i)
    finish(name)
    begin()
    if i==10:
        box(0,0,0,2.46,1.96,1.64,1)
        columns(0,1.28,0,4,2.24,1.46)
        for j in range(4):
            box(0,0,1.64+j*.12,2.71-j*.23,2.91-j*.26,.13,8)
        tower(-.52,-.34,2.11,.61,.53,1,8,.32)
    elif i==11:
        lodge(0,0,0,1.94,2.58,1.67,9,2)
        for x in [-.84,.84]:tower(x,1.38,-.15,.14,1.91,2,6)
    elif i==12:
        box(0,0,0,2.56,2,1.53,7)
        for k in [-1,0,1]:
            box(k*.82,1,.55,.55,.14,.59,8)
            box(k*.82,1.07,.6,.33,.08,.39,5)
        gable(0,0,1.53,2.87,2.28,.83,4)
        tower(.81,-.54,1.45,.34,1.96,7,6,.72)
        tower(.81,-.54,3.4,.29,.12,8,6)
    if i>=10:
        finish('house'+str(i))
        continue
    box(0,0,0,2.3,1.96,1.7,1)
    box(0,1,.01,.55,.11,1.18,2)
    for s in (-1,1):box(s*.78,1,.7,.36,.08,.48,5)
    if i in (0,3,5,7):
        gable(0,0,1.7,2.63,2.43,1.42 if i!=7 else .7,[6,0,0,2,0,4,0,7][i])
        box(.69,-.45,1.89,.35,.35,1.23,7)
    elif i==1:
        box(0,0,1.7,2.53,2.31,.24,1)
        dome(-.34,0,1.94,.76,1)
    elif i==4:
        for k in range(4):box(0,0,1.7+.19*k,3.15-.54*k,2.88-.41*k,.2,9)
    elif i==6:
        gable(0,0,1.7,2.77,2.68,.94,8)
        columns(0,1.38,0,3,2.1,1.51)
    else:roof(i,0,0,1.7,1.93)
    for side in (-1,1):
        for row in (-1,1):
            box(side*1.1,row*.95,0,.14,.16,1.78,2)
        box(side*.78,1.05,.63,.5,.2,.08,2)
        box(side*.78,1.05,.94,.052,.06,.55,2)
    box(0,1.03,1.26,.86,.25,.12,2)
    box(0,1.15,.06,.8,.38,.12,7)
    box(0,0,1.55,2.44,2.1,.12,2)
    for side in [-1,1]:
        for row in [-1,1]:
            box(side*1.16,row*.42,.72,.08,.46,.58,4)
            box(side*1.21,row*.42,.75,.03,.31,.44,5)
        box(side*1.18,0,.65,.09,1.68,.08,2)
        box(side*1.18,0,1.35,.09,1.83,.09,2)
    box(0,0,.08,2.45,2.12,.23,7)
    finish('house'+str(i))
begin()
tower(0,0,0,.72,.7,2,8,1.48,2.3)
tower(0,0,.69,1.08,.18,3,8,1,2.3)
tower(0,0,.85,1,.07,2,8,1,2.3)
for y,h in [(-.68,4.1),(1,3)]:
    box(0,y,.87,.11,.12,h,2)
    for j in range(5):
        box(0,y-.35*sin(pi*j/4),1.36+j*.16*h,1.9-j*.15,.14,h*.17,0 if j==2 else 6)
    box(.48,y,h+.68,1,.08,.32,0)
finish('sail')
# Quay, lantern piles, stacked barrels and mooring posts.
begin()
for j in range(39):
    box(0,j*.49-9.31,-.26,3.5,.46,.26,2 if j%4 else 7)
    if j%5==0:
        for side in (-1,1):
            tower(side*1.65,j*.49-9.31,-6,.19,6.48,2)
            tower(side*1.65,j*.49-9.31,.28,.22,.09,3)
for j in range(4):
    for y in [3.4,6.7]:
        tower(1.15,y+j*.72,0,.31,.8,2)
        for z in (.1,.64):tower(1.15,y+j*.72,z,.33,.055,7)
finish('quay')
begin()
tower(0,0,0,2.16,.86,7,12,.93)
for j in range(6):tower(0,0,.86+j*1.31,1.8-j*.17,1.31,1 if j%2 else 0,12,.9)
tower(0,0,8.72,1.44,.33,7,12)
tower(0,0,9.05,.95,1.44,5,12)
for j in range(8):
    a=pi*j/4
    tower(cos(a),sin(a),9.05,.086,1.44,2,5)
tower(0,0,10.49,1.48,1.52,0,12,.03)
tower(0,0,12,.16,.54,3)
finish('beacon')

# Two articulated townsfolk. Parts are authored around their local rotation pivots.
def oval(x,y,z,w,d,h,c,n=10):
    base=len(verts)
    for k in range(7):
        a=pi*(k/6-.5)
        for j in range(n):
            b=2*pi*j/n
            verts.append((x+w*cos(a)*cos(b),-y+d*cos(a)*sin(b),z+h*sin(a)))
    for k in range(6):
        for j in range(n):
            a=base+n*k+j;b=base+n*k+(j+1)%n
            faces.append((a,b,b+n,a+n));slots.append(c)
clips={}
def animate(part,key,origin,keys):
    part.location=origin
    clips[key]=keys
    for frame,x,y,z in keys:
        part.rotation_euler=(x,y,z)
        part.keyframe_insert(data_path='rotation_euler',frame=frame)
for i in range(2):
    begin()
    for side in (-1,1):
        tower(side*.108,0,.06,.088,.58,4,8,1.13)
        oval(side*.108,.045,.093,.105,.16,.093,2)
    tower(0,0,.34 if i else .5,.28 if i else .225,.37 if i else .21,0,10,.72,.73)
    tower(0,0,.68,.166,.33,0,10,1.24,.78)
    tower(0,0,.685,.19,.066,2,10,1,.8)
    box(0,.154,.714,.1,.03,.07,3)
    tower(0,0,1,.205,.08,1,10,.66,.8)
    body=finish('body'+str(i))
    body.location=(i*2,70,0)
    begin()
    oval(0,0,.185,.18,.164,.218,1)
    oval(0,-.035,.27,.196,.17,.166,2)
    for side in (-1,1):
        oval(side*.063,.15,.183,.028,.019,.029,4,6)
        oval(side*.176,0,.163,.035,.035,.05,1,6)
        box(side*.065,.15,.235,.074,.02,.019,2)
    oval(0,.17,.133,.037,.043,.035,1,7)
    if i:
        oval(0,-.177,.33,.122,.11,.127,2)
        tower(0,0,.31,.196,.055,0,12)
    else:
        tower(0,0,.28,.255,.052,2,12)
        tower(0,0,.33,.19,.16,0,12,.68)
        oval(0,.014,.057,.16,.116,.106,2)
    head=finish('face'+str(i));head.parent=body
    animate(head,'nod'+str(i),(0,0,1.04),[(1,0,0,0),(9,.13,0,.21),(16,-.14,.08,.12),(26,.04,0,-.09),(41,0,0,0)])
    for side in (-1,1):
        begin()
        oval(0,0,-.12,.089,.088,.183,0)
        oval(0,.065,-.297,.068,.115,.086,1)
        oval(0,.15,-.343,.068,.096,.068,1)
        arm=finish('arm'+str(i)+'_'+str(side));arm.parent=body
        animate(arm,'work'+str(side),(side*.21,0,.962),[(1,-.48,-side*.17,0),(13,-1.42,-side*.22,0),(17,-1.51,-side*.22,0),(21,-.42,-side*.15,0),(34,-.45,-side*.16,0),(41,-.48,-side*.17,0)])
# Local hats, hoods and hair ornaments share the animated head pivot.
for style in range(7):
    begin()
    if style==0: # mountain fur
        tower(0,0,.291,.217,.113,6,14)
        oval(0,0,.403,.19,.19,.147,0)
        oval(0,0,.559,.052,.052,.06,6)
    elif style==1: # wrapped linen
        for k in range(4):
            tower(0,0,.29+k*.056,.206+.029*sin(k),.067,5 if k!=1 else 0,14,.96)
        oval(0,.221,.37,.044,.03,.069,3)
    elif style==2: # petals
        for j in range(9):
            a=2*pi*j/9
            oval(.191*sin(a),.176*cos(a),.339,.05,.046,.05,8 if j%2 else 5,6)
    elif style==3: # smith's cap
        tower(0,0,.285,.212,.22,7,10,.77)
        tower(0,0,.286,.22,.047,2,10)
        for side in (-1,1):box(side*.18,0,.12,.05,.113,.19,7)
    elif style==4: # orchard straw
        tower(0,0,.295,.354,.044,5,16)
        tower(0,0,.339,.335,.206,3,16,.08)
    elif style==5: # river hood
        oval(0,-.059,.282,.218,.185,.26,0)
        for side in (-1,1):oval(side*.178,-.017,.084,.06,.14,.221,0)
    else: # mariner's tricorn
        tower(0,0,.32,.303,.194,4,3,1.42)
        tower(0,0,.51,.432,.031,3,3)
    finish('dress'+str(style))
begin()
box(0,0,0,1.64,.59,.09,2)
for x in [-.68,.68]:
    for y in [-.21,.21]:box(x,y,-.63,.086,.086,.64,2)
for j in range(3):box(0,j*.156-.17,.09,1.23,.128,.08,1 if j==0 else 2)
finish('bench')
begin()
box(0,.15,-.36,.06,.49,.06,2)
box(0,.36,-.36,.12,.13,.31,7)
finish('mallet')
begin()
tower(0,0,0,.35,.74,2,10)
for z in [.08,.61]:tower(0,0,z,.375,.058,7,10)
finish('cask')
scene.frame_end=41
scene.render.fps=20
scene.frame_set(1)
(root/'src/assets/sea-courts.json').write_text(json.dumps(library,separators=(',',':')))
(root/'src/assets/work-clips.json').write_text(json.dumps(clips,separators=(',',':')))
print(len(library),sum(len(v[1])//4 for v in library.values()))
