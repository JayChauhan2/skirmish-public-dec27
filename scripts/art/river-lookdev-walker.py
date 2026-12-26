"""Build the original hooded river villager and four-limb walk loop."""

import json
from math import pi, sin, cos, tau
from pathlib import Path
import struct

import bpy
from mathutils import Vector


OUTPUT = Path(__file__).resolve().parents[2] / "output/river-lookdev/assets/walker.glb"
TUNIC = (.99, .94, .86)
FOLD = (.47, .41, .31)
HOOD = (.90, .84, .76)
LINEN = (.83, .70, .50)
SKIN = (.92, .62, .43)
LEATHER = (.28, .20, .145)
BOOT = (.19, .15, .12)
SACK = (.52, .37, .22)
SURFACE = None


class Form:
    def __init__(self):
        self.points = []
        self.faces = []
        self.colors = []

    def loft(self, sections, sides, color):
        offset = len(self.points)
        for i, (x,y,z,width,depth) in enumerate(sections):
            before = sections[max(0,i-1)]
            after = sections[min(len(sections)-1,i+1)]
            tangent = Vector((after[0]-before[0],0,after[2]-before[2])).normalized()
            normal = Vector((-tangent.z,0,tangent.x))
            for side in range(sides):
                a = side * tau / sides
                r = depth*cos(a)
                point = (x+normal.x*r, y+width*sin(a), z+normal.z*r)
                self.points.append(point)
                shade = color(*point) if callable(color) else color
                self.colors.append((*shade,1))
        for ring in range(len(sections)-1):
            for side in range(sides):
                a = offset + ring*sides + side
                b = offset + ring*sides + (side+1)%sides
                self.faces.append((a,a+sides,b+sides,b))
        end = offset + sides*(len(sections)-1)
        self.faces.extend((tuple(range(offset,offset+sides)),tuple(range(end+sides-1,end-1,-1))))

    def finish(self, name, parent, origin=(0,0,0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v-p for v,p in zip(point,origin)) for point in self.points], [], self.faces)
        mesh.update()
        colors = mesh.color_attributes.new(name="Cloth and skin", type="BYTE_COLOR", domain="POINT")
        for item,color in zip(colors.data,self.colors):
            item.color_srgb = color
        for face in mesh.polygons:
            face.use_smooth = True
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = parent
        obj.data.materials.append(SURFACE)
        return obj


def pivot(name, parent=None, location=(0,0,0)):
    obj = bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    return obj


def cloth(x,y,z):
    shade = .82 + .15 * (sin(y*32+x*18)+1)/2
    shade *= .90 + .10 * max(0,min(1,(z-.65)/.5))
    return tuple(value*shade for value in TUNIC)


def tunic(root):
    form = Form()
    form.loft([
        (-.018,0,.680,.204,.121),(-.016,0,.730,.208,.126),
        (-.022,0,.88,.172,.117),(-.019,0,1.02,.136,.104),
        (-.004,0,1.163,.166,.109),(-.007,0,1.293,.212,.116),
        (-.012,0,1.379,.211,.104),(-.005,0,1.427,.076,.076),
    ], 12, cloth)
    # The doubled back panel and oversized hood read from the raised camera.
    form.loft([
        (-.127,0,.753,.182,.027),(-.131,0,.83,.198,.034),
        (-.116,0,1.037,.169,.025),(-.105,0,1.271,.204,.025),
        (-.074,0,1.377,.190,.025),(-.013,0,1.436,.120,.024),
    ], 10, FOLD)
    form.loft([
        (-.046,0,1.414,.118,.081),(-.041,0,1.463,.092,.085),
        (-.051,0,1.534,.098,.098),(-.055,0,1.613,.103,.103),
        (-.050,0,1.672,.069,.083),(-.064,0,1.694,.016,.027),
    ], 12, HOOD)
    # A folded mantle with a rolled hem catches light at map scale.
    form.loft([(0,0,1.22,.278,.151),(0,0,1.25,.285,.155),
               (0,0,1.38,.266,.163),(0,0,1.46,.153,.133)],14,cloth)
    form.finish("Tunic",root)


def face_and_gear(root):
    form = Form()
    hair = (.255,.144,.092)
    brass = (.93,.67,.28)
    def oval(x,y,z,w,d,h,c,n=8):
        form.loft([(x,y,z+h*a,w*b,d*b) for a,b in
                   ((-1,.27),(-.42,.91),(.32,1),(1,.35))],n,c)
    oval(.052,0,1.55,.122,.127,.152,SKIN,12)
    oval(.166,0,1.536,.036,.048,.034,SKIN)
    oval(.102,0,1.456,.107,.084,.085,hair,10)
    oval(.012,0,1.653,.148,.16,.085,hair,12)
    for side in (-1,1):
        oval(.037,side*.116,1.546,.03,.032,.04,SKIN)
        oval(.153,side*.051,1.562,.013,.015,.018,BOOT,6)
        oval(.151,side*.051,1.586,.039,.019,.011,hair,6)
        oval(.168,side*.032,1.498,.045,.023,.019,hair,6)
        oval(.025,side*.109,1.61,.039,.067,.046,hair)
        oval(.121,side*.11,1.32,.023,.023,.023,brass,6)
        # Leather bands run over the shoulders to the bedroll.
        form.loft([(.10,side*.077,1.05,.021,.012),(.146,side*.102,1.26,.024,.016),
                   (.12,side*.117,1.38,.025,.016),(0,side*.13,1.46,.024,.015),
                   (-.15,side*.13,1.34,.023,.017)],6,LEATHER)
    oval(-.18,0,1.114,.147,.084,.169,SACK)
    oval(-.244,0,1.16,.137,.024,.07,LEATHER)
    oval(-.266,0,1.133,.024,.014,.022,brass,6)
    oval(-.2,0,1.327,.233,.08,.079,(.64,.44,.28),12)
    form.loft([(0,0,.695,.213,.135),(0,0,.722,.215,.139)],12,LEATHER)
    form.loft([
        (-.020,0,.991,.141,.110),(-.020,0,1.036,.143,.114),
    ], 12, LEATHER)
    form.loft([
        (.091,0,1.002,.033,.020),(.095,0,1.025,.037,.020),
    ], 7, (.64,.48,.24))
    form.loft([
        (.018,.153,.827,.057,.057),(.014,.171,.845,.071,.066),
        (.011,.178,.895,.068,.069),(.011,.163,.959,.043,.041),
    ], 8, SACK)
    form.finish("Face, belt and satchel",root)


def arm(root, side):
    shoulder = (-.014,side*.177,1.323)
    name = ("Near" if side > 0 else "Far") + " arm"
    hinge = pivot(name + " pivot",root,shoulder)
    form = Form()
    form.loft([
        (-.013,side*.163,1.390,.072,.091),
        (-.016,side*.209,1.305,.069,.071),
        (-.032,side*.230,1.169,.055,.055),
        (-.016,side*.228,1.070,.044,.053),
        (.030,side*.214,.989,.038,.041),
        (.067,side*.205,.949,.027,.033),
    ], 9, LINEN)
    form.loft([
        (.057,side*.204,.980,.031,.033),(.075,side*.201,.943,.032,.038),
        (.090,side*.194,.909,.027,.031),(.107,side*.188,.895,.010,.015),
    ], 8, SKIN)
    form.loft([(-.026,side*.23,1.14,.064,.061),(-.026,side*.23,1.115,.063,.065),
               (.037,side*.21,.987,.053,.057)],9,LEATHER)
    form.finish(name,hinge,shoulder)
    return hinge


def leg(root, side):
    hip = (-.024,side*.089,.826)
    name = ("Near" if side > 0 else "Far") + " leg"
    hinge = pivot(name + " pivot",root,hip)
    form = Form()
    form.loft([
        (-.018,side*.085,.889,.100,.102),(-.019,side*.091,.744,.081,.080),
        (.013,side*.092,.599,.065,.071),(.016,side*.095,.481,.054,.058),
        (-.007,side*.095,.352,.048,.047),(-.016,side*.097,.268,.045,.048),
    ], 9, (.36,.29,.22))
    form.loft([
        (-.014,side*.097,.381,.052,.055),(-.011,side*.098,.300,.053,.052),
        (-.017,side*.100,.190,.047,.049),(-.014,side*.106,.099,.048,.051),
        (.011,side*.108,.062,.059,.091),(.022,side*.108,.020,.061,.104),
        (.020,side*.108,.011,.054,.100),
    ], 9, BOOT)
    form.loft([(-.014,side*.097,.39,.068,.071),(-.014,side*.097,.326,.073,.073)],9,LEATHER)
    form.finish(name,hinge,hip)
    return hinge


def merge_nla(objects):
    for obj in objects:
        animation = obj.animation_data
        action = animation.action
        track = animation.nla_tracks.new()
        track.name = "Walk"
        clip = track.strips.new("Walk",1,action)
        clip.action_slot = animation.action_slot
        animation.action = None


def walk(root, arms, legs):
    frames = 28
    for frame in range(frames+1):
        t = tau * frame / frames
        root.location.z = .015*(1-cos(t*2))
        root.rotation_euler.x = .027*sin(t)
        root.keyframe_insert("location",index=2,frame=frame+1)
        root.keyframe_insert("rotation_euler",index=0,frame=frame+1)
        for i in range(2):
            phase = t + pi*i
            legs[i].rotation_euler.y = .358*sin(phase)+.022*sin(phase*2)
            arms[i].rotation_euler.y = -.31*sin(phase)
            for limb in (legs[i],arms[i]):
                limb.keyframe_insert("rotation_euler",index=1,frame=frame+1)
    bpy.context.scene.frame_end = frames+1
    merge_nla([root,*arms,*legs])


def main():
    global SURFACE
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    SURFACE = bpy.data.materials.new("Homespun linen, leather and skin")
    surface = SURFACE.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Roughness"].default_value = .90
    surface.inputs["Specular IOR Level"].default_value = .24
    walker = pivot("Walker")
    body = pivot("Walking body",walker)
    tunic(body)
    face_and_gear(body)
    arms = [arm(body,side) for side in (-1,1)]
    legs = [leg(body,side) for side in (-1,1)]
    # Keep the boot soles planted and broaden silhouettes for the elevated camera.
    for obj in body.children:
        if obj.type == 'MESH':
            for v in obj.data.vertices:
                v.co.x *= 1.22
                v.co.y *= 1.17
        else:
            obj.location.y *= 1.17
            obj.scale = (1.22,1.2,1)
    walk(body,arms,legs)
    bpy.context.scene.frame_set(1)
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT),export_format="GLB",export_vertex_color="ACTIVE",
                              export_animation_mode="NLA_TRACKS",export_cameras=False,
                              export_lights=False,export_extras=False)
    binary = OUTPUT.read_bytes()
    metadata = json.loads(binary[20:20+struct.unpack_from("<I",binary,12)[0]])
    meshes = [primitive for item in metadata["meshes"] for primitive in item["primitives"]]
    triangles = sum(metadata["accessors"][part["indices"]]["count"]//3 for part in meshes)
    assert len(binary) < 145_000
    assert [animation["name"] for animation in metadata["animations"]] == ["Walk"]
    assert all("COLOR_0" in mesh["attributes"] for mesh in meshes)
    print(f"{OUTPUT}: {len(binary):,} bytes, {len(meshes)} draws, {triangles:,} tris, Walk clip")


if __name__ == "__main__":
    main()
