"""Blender: build a single vertex-coloured mesh per field order. No scene edits."""
from pathlib import Path
from math import sin, cos, tau
from mathutils import Vector
import bpy
import bmesh

output = Path(__file__).resolve().parents[2] / 'public/models/kingdom/expedition.glb'
wood, oak, iron, linen, brass, dye = '76442a','b87839','343339','f9e6bf','f1ad48','245288'
vertices, faces, colors = [], [], []

def patch(points, color):
    start=len(vertices)
    vertices.extend(points)
    faces.append(list(range(start,len(vertices))))
    colors.append([ (int(color[i:i+2],16)/255)**2.2 for i in (0,2,4) ]+[1])

def beam(a,b,r,color,n=4,end=None):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    def ring(center,radius):
        return [center+radius*(cos(tau*(i+.5)/n)*u+sin(tau*(i+.5)/n)*v) for i in range(n)]
    low,high=ring(a,r),ring(b,r if end is None else end)
    patch(low[::-1],color)
    patch(high,color)
    for i in range(n):
        patch([low[i-1],low[i],high[i],high[i-1]],color)

def flag(x,y,z):
    beam((x,y,0),(x,y,z),.05,wood)
    beam((x,y,z),(x,y,z+.18),.09,brass,8,.01)
    for i in range(6):
        def point(k,t):
            return (x+k*.19,y+.12*sin(k),z-.06-t*(.66-.07*k))
        patch([point(i,0),point(i+1,0),point(i+1,1),point(i,1)],brass if i==0 else dye)

def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    attr=mesh.color_attributes.new(name="Color",type='BYTE_COLOR',domain='CORNER')
    for face,c in zip(mesh.polygons,colors):
        for k in face.loop_indices: attr.data[k].color=c
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    owned.extend([obj,mesh])
    vertices.clear()
    faces.clear()
    colors.clear()

def siege():
    for s in (-1,1):
        beam((s*.52,-1,.37),(s*.52,1,.37),.13,wood)
        for t in (-1,1):
            beam((s*.5,t*.83,.35),(s*.5,0,1.8),.095,oak)
            for width,r,c in [(.10,.36,iron),(.12,.3,oak),(.16,.13,brass)]:
                beam((s*(.7-width),t*.82,.36),(s*(.7+width),t*.82,.36),r,c,12)
        for i in range(-3,4):
            beam((-.59,i*.25,.44),(.59,i*.25,.44),.077,oak)
    beam((-.68,0,1.8),(.68,0,1.8),.13,iron,10)
    beam((0,-.88,.95),(0,1.57,3.31),.15,wood,4,.09)
    beam((-.4,-.87,.98),(.4,-.87,.98),.36,iron)
    for s in (-1,1):
        beam((0,1.57,3.31),(s*.22,1.4,2.31),.025,brass)
    beam((0,1.4,2.16),(0,1.4,2.46),.25,'605b57',8)
    flag(-.52,-.83,1.86)
    finish("siege")

def guard():
    for i in range(12):
        def point(k,r,h): return (r*cos(k*tau/12),r*sin(k*tau/12),h)
        a,b=point(i,1.04,1),point(i+1,1.04,1)
        if i!=9: patch([point(i,.95,-.15),point(i+1,.95,-.15),b,a],linen)
        patch([a,b,(0,0,2)],dye if i%2 else linen)
        beam(a,b,.044,brass)
        if i%2: beam(a,point(i,1.42,0),.019,wood)
    flag(0,0,2.9)
    for i in range(8):
        x=(i-3.5)*.34
        beam((x,1.3,0),(x,1.48,.87),.16,wood,6)
        beam((x,1.48,.87),(x,1.53,1.1),.16,oak,6,.005)
    beam((-1.34,1.5,.56),(1.34,1.5,.56),.085,oak)
    finish("guard")

def fleet():
    for s in (-1,1):
        def hull(i,h):
            u=i/5
            return (s*(.32+.47*h)*(1-u*u),u*(1.95+.29*h),h-.21+u*u*.28)
        for i in range(-5,5):
            for j,c in enumerate([wood,oak,wood,brass]):
                patch([hull(i,j*.2),hull(i+1,j*.2),hull(i+1,j*.2+.2),hull(i,j*.2+.2)],c)
            patch([hull(i,.75),hull(i+1,.75),(0,(i+1)*.43,.49),(0,i*.43,.49)],oak)
        for i in range(-2,3):
            beam((s*.32,i*.47,.54),(s*1.24,i*.47+.35,0),.036,oak)
        beam((0,s*2.16,.78),(0,0,3.17),.018,linen)
    beam((0,0,.4),(0,0,3.3),.078,wood,8)
    beam((-1.18,0,2.89),(1.18,0,2.89),.061,oak)
    for i in range(-4,4):
        for j in range(5):
            def sail(a,b): return (a*(.255-.01*b),-.41*sin(b*.63),2.86-.326*b)
            patch([sail(i,j),sail(i+1,j),sail(i+1,j+1),sail(i,j+1)],dye if i%2 else linen)
    # Clinker rails, shield bosses and rigging on both gunwales.
    for s in (-1,1):
        for i in range(-4,4):
            a,b=hull(i,.83),hull(i+1,.83)
            beam(a,b,.045,wood)
            beam(a,(a[0],a[1],a[2]+.19),.032,brass)
            beam((a[0],a[1],a[2]+.19),(b[0],b[1],b[2]+.19),.028,oak)
        for i in range(-3,4):
            x,y,h=hull(i,.77)
            for dx,r,c in [(.035,.191,brass),(.061,.153,dye),(.088,.061,iron)]:
                beam((x+s*dx,y,h),(x+s*(dx+.03),y,h),r,c,10)
        for t in (-1,1):
            beam((s*1.14,0,2.91),(s*.42,t*1.56,.72),.016,linen)
            beam((s*.2,t*1.72,.62),(s*.2,t*1.72,.98),.048,oak)
        for i in range(4):
            y=s*(1.18+.19*i)
            w=.53-.105*i
            beam((-w,y,.77),(w,y,.77),.13,oak if i%2 else wood)
        beam((0,s*1.97,.62),(0,s*2.32,1.17),.12,wood,6,.075)
        beam((0,s*2.32,1.17),(0,s*2.26,1.37),.1,brass,6,.04)
    beam((0,0,3.18),(0,0,4.26),.049,wood)
    beam((0,0,4.22),(0,0,4.42),.105,brass,8,.01)
    # The cloth is animated independently by the battle renderer.
    finish("blockade")

owned=[]
scene=bpy.data.scenes.new('Expedition export')
window=bpy.context.window
old=window.scene
try:
    window.scene=scene
    siege()
    guard()
    fleet()
    bpy.ops.export_scene.gltf(filepath=str(output),use_active_scene=True,export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_animations=False)
finally:
    window.scene=old
    bpy.data.batch_remove(ids=[scene]+owned)
print(output.stat().st_size)
