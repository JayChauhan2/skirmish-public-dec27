"""Run from the repo root with Blender --background --factory-startup --python scripts/field-medals.py."""
import bpy as b, math as m, sys
from pathlib import Path
from mathutils import Vector
out=Path.cwd()/'public/icons/field'
out.mkdir(exist_ok=True)
scene=b.context.scene
b.ops.object.select_all(action='SELECT')
b.ops.object.delete()
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.render.resolution_x=scene.render.resolution_y=144
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
b.ops.object.camera_add(location=(0,-1.2,8))
scene.camera=b.context.object
scene.camera.rotation_euler=(.149,0,0)
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=2.18
for pos,power,color in [((-2,3,4),490,(1,.81,.54)),((2,-3,2),220,(.64,.8,1))]:
    b.ops.object.light_add(type='AREA',location=pos)
    obj=b.context.object
    obj.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    obj.data.energy=power
    obj.data.color=color
    obj.data.size=2.5

def metal(color,shine=.55):
    mat=b.data.materials.new("Enamel")
    mat.use_nodes=True
    shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=shine
    shader.inputs['Roughness'].default_value=.32
    return mat
gold=metal((.98,.49,.09),.78)
ivory=metal((1,.84,.48),.35)
def finish(mat,width=.02):
    obj=b.context.object
    obj.data.materials.append(mat)
    bevel=obj.modifiers.new("Edge",'BEVEL')
    bevel.width=width
    bevel.segments=3
    return obj
b.ops.mesh.primitive_cylinder_add(vertices=80,radius=1,depth=.18)
finish(gold,.05)
b.ops.mesh.primitive_cylinder_add(vertices=80,radius=.88,depth=.2)
disc=finish(gold)
for radius in [.82,.96]:
    b.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=.023,location=(0,0,.11))
    finish(gold)
base=set(scene.objects)
def relief(path,mat=ivory,z=.14,w=.021):
    data=b.data.curves.new('Relief','CURVE')
    data.dimensions='2D'
    data.fill_mode='BOTH'
    data.extrude=.04
    data.bevel_depth=w
    data.bevel_resolution=3
    s=data.splines.new('POLY')
    s.points.add(len(path)-1)
    for p,(x,y) in zip(s.points,path): p.co=(x,y,0,1)
    s.use_cyclic_u=True
    ob=b.data.objects.new('Crest',data)
    ob.location.z=z
    scene.collection.objects.link(ob)
    data.materials.append(mat)
for name,color in [('dragon',(.3,.009,.01)),('fire',(.48,.05,.003)),('snow',(.008,.12,.3)),('flood',(.01,.13,.14)),('sand',(.24,.07,.008)),('guard',(.01,.15,.055)),
                   ('beacon',(.04,.12,.23)),('rescue',(.008,.18,.12)),('sabotage',(.16,.018,.14))]:
    if '--' in sys.argv and name not in sys.argv[sys.argv.index('--')+1:]: continue
    disc.data.materials[0]=metal(color,.3)
    if name=='dragon':
        relief([(-.44,-.49),(-.06,-.24),(.02,.05),(-.18,.07),(-.49,-.06),(-.62,.1),(-.3,.32),(-.28,.47),(-.08,.43),(.42,.62),(.23,.37),(.57,.32),(.35,.15),(.62,.01),(.34,-.08),(.44,-.39),(.23,-.58),(-.06,-.37)])
        relief([(-.22,.27),(.04,.32),(-.13,.17)],disc.data.materials[0],.24,.009)
    elif name=='fire':
        relief([(-.04,.69),(.33,.23),(.35,-.06),(.5,.14),(.48,-.32),(.23,-.57),(0,-.63),(-.31,-.53),(-.48,-.28),(-.45,.24),(-.31,.04),(-.08,.32)])
        relief([(-.22,-.38),(-.17,-.14),(0,.09),(.04,-.18),(.2,-.12),(.22,-.44),(0,-.56)],gold,.24)
    elif name=='snow':
        for i in range(6):
            a=i*m.pi/3
            relief([(x*m.cos(a)-y*m.sin(a),x*m.sin(a)+y*m.cos(a)) for x,y in [(-.038,0),(-.038,.26),(-.18,.4),(-.15,.46),(-.038,.37),(0,.68),(.038,.37),(.15,.46),(.18,.4),(.038,.26),(.038,0)]])
    elif name=='beacon':
        relief([(-.39,-.55),(-.23,.05),(-.33,.16),(.33,.16),(.23,.05),(.39,-.55)],gold)
        relief([(-.11,-.56),(-.11,-.26),(0,-.17),(.11,-.26),(.11,-.56)],disc.data.materials[0],.24)
        relief([(-.16,.24),(-.19,.41),(-.05,.35),(.03,.65),(.19,.38),(.12,.24)])
        for sign in [-1,1]:
            relief([(sign*x,y) for x,y in [(.3,.31),(.51,.47),(.55,.37)]])
    elif name=='rescue':
        relief([(-.58,.14),(-.49,.41),(-.26,.52),(0,.36),(.26,.52),(.49,.41),(.58,.14),(.49,-.09),(0,-.56),(-.49,-.09)],gold)
        relief([(-.07,.32),(.07,.32),(.07,.13),(.26,.13),(.26,-.01),(.07,-.01),(.07,-.2),(-.07,-.2),(-.07,-.01),(-.26,-.01),(-.26,.13),(-.07,.13)],ivory,.24)
    elif name=='sabotage':
        relief([(-.56,-.12),(-.41,.3),(0,.63),(.41,.3),(.56,-.12),(.39,-.42),(0,-.61),(-.39,-.42)],gold)
        relief([(-.46,-.1),(0,.23),(.46,-.1),(.28,-.38),(0,-.51),(-.28,-.38)],disc.data.materials[0],.24)
        for sign in [-1,1]:
            relief([(x*sign,y) for x,y in [(.07,-.13),(.32,-.05),(.22,-.2),(.12,-.2)]],ivory,.33,.012)
    elif name=='guard':
        relief([(-.49,.38),(0,.59),(.49,.38),(.37,-.25),(0,-.61),(-.37,-.25)],gold)
        relief([(-.32,.11),(-.09,.12),(-.07,.36),(.07,.36),(.09,.12),(.32,.11),(.32,-.04),(.09,-.04),(.07,-.34),(-.07,-.34),(-.09,-.04),(-.32,-.04)],ivory,.24)
    else:
        for y,length in [(.32,.5),(.0,.66),(-.32,.5)]:
            points=[(length*(i/15-1),y+.075*m.sin(i*m.pi/15)) for i in range(31)]
            relief(points+[(x,v-.112) for x,v in reversed(points)])
        if name=='sand':
            for x,y in [(-.26,.54),(0,.55),(.26,.49),(-.1,-.59),(.15,-.57)]:
                b.ops.mesh.primitive_ico_sphere_add(radius=.065,location=(x,y,.15))
                finish(gold)
    scene.render.filepath=str(out/(name+'.png'))
    b.ops.render.render(write_still=True)
    for ob in set(scene.objects)-base: b.data.objects.remove(ob,do_unlink=True)
