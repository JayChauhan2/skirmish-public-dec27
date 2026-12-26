"""Build the original timber cottage for the isolated river look-dev scene.

uv run --no-project --python 3.13 --with bpy==5.3.1 --with pillow python scripts/art/river-lookdev-cottage.py
Set COTTAGE_REVIEW to a PNG path for an optional studio render.
Set COTTAGE_DISTANCE=1 to build the lower-detail version used by the live battle.
"""
from importlib.util import module_from_spec, spec_from_file_location
import json
from math import atan, pi
from os import environ
from pathlib import Path
import struct
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Matrix, Vector

source = Path(__file__).with_name("river-lookdev-watchtower.py")
spec = spec_from_file_location("watchtower_materials", source)
kit = module_from_spec(spec)
spec.loader.exec_module(kit)
DISTANCE = environ.get("COTTAGE_DISTANCE") == "1"
OUT = kit.ROOT / ("public/models/kingdom/cottage-distance.glb" if DISTANCE
                  else "output/river-lookdev/assets/cottage.glb")
kit.SIZE = 176
kit.COLORS["slate"] = (97, 76, 64)
kit.COLORS["plaster"] = (160, 149, 120)
kit.RAND.seed(52119)
box, beam, stone, rand = kit.box, kit.beam, kit.faceted_stone, kit.RAND
TURN = Matrix.Rotation(pi * .5, 3, "Z")


def footing():
    box((0, 0, .086), (2.93, 1.99, .172), "basalt", .035)
    box((0, 0, .255), (2.76, 1.82, .24), "stone")
    if DISTANCE:
        box((.42,-.995,.119),(.82,.37,.155),"stone")
        return
    for side in (-1, 1):
        for row in range(2):
            for i in range(8):
                start = -1.38 + (i+.5) * .345 + (row % 2 - .5) * .070
                width = .34 + rand.uniform(-.039, .020)
                box((start, side*.923, .158+row*.126+rand.uniform(-.009,.009)),
                    (width,.12,.116),"stone",.011,tint=rand.uniform(.73,1.08))
            for i in range(5):
                y = -.92+(i+.5)*.368 + (.043 if row%2 else -.028)
                box((side*1.374,y,.158+row*.126+rand.uniform(-.009,.009)),
                    (.12,.35,.111),"stone",.011,tint=rand.uniform(.72,1.08))
    for at, size in [((.42,-.995,.119),(.82,.37,.155)),
                     ((.41,-1.135,.052),(.87,.27,.104))]:
        box(at,size,"stone",.023)
    for _ in range(8):
        x = rand.choice((-1,1))*rand.uniform(.83,1.38)
        y = rand.choice((-1,1))*rand.uniform(.915,1.014)
        stone((x,y,.072),(.17,.11,.092),rand.uniform(.62,1.04))


def window(x, y, z, rotate=None):
    out = Vector((0,-1,0)) if not rotate else rotate @ Vector((0,-1,0))
    center = Vector((x,y,z))
    def piece(dx,dz, width,height,finish, depth=.033, inset=0, glow=False):
        local = Vector((dx,0,dz))
        pos = center + (rotate @ local if rotate else local) + out * inset
        box(pos,(width,depth,height),finish,rot=rotate,target=kit.GLOWS if glow else kit.SURFACES)
    piece(0,0,.665,.574,"oak",.095)
    piece(0,0,.531,.450,"recess",.035,.059)
    for dx in (-.133,.133):
        for dz in (-.111,.111):
            piece(dx,dz,.19,.157,"recess",.016,.070,True)
    piece(0,0,.055,.451,"oak",.06,.093)
    piece(0,0,.54,.056,"oak",.06,.093)
    piece(0,-.29,.727,.082,"oak",.155,.062)
    if DISTANCE:
        for sign in (-1,1):
            piece(sign*.378,0,.206,.482,"oak",.062,.077)
        return
    for sign in (-1,1):
        for i in range(3):
            piece(sign*(.31+i*.068), 0,.069,.482,"oak",.062,.056+i*.02)
        for dz in (-.145,.15):
            piece(sign*.378,dz,.202,.057,"iron",.071,.108)


def body():
    # Keep plaster behind the sills and joinery, with actual recess at openings.
    box((0,.03,1.14),(2.62,1.67,1.62),"recess",tint=.91)
    for x in (-1.381,-.58,.18,.99,1.38):
        for side in (-1,1):
            beam((x,side*.880,.346),(x+rand.uniform(-.014,.014),side*.909,2.035),
                 .102,.106,"oak",.020)
    # Broad lime-infill faces vary in warmth and brightness by bay.
    for a,b in ((-1.344,-.619),(-.528,.127),(.234,.934),(1.052,1.335)):
        center=(a+b)*.5
        width=b-a
        box((center,.861,1.198),(width,.078,1.652),"plaster",.020,tint=rand.uniform(.79,.99))
        if .23<a<.3: continue
        box((center,-.862,1.226),(width,.089,1.615),"plaster",.019,tint=rand.uniform(.84,1.03))
    for side in (-1,1):
        for y in (-.62,0,.61):
            box((side*1.328,y,1.219),(.108,.605,1.614),"plaster",.019,tint=rand.uniform(.72,1.00))
        for y in (-.879,-.26,.287,.878):
            beam((side*1.375,y,.345),(side*1.392,y,2.068),.102,.102,"oak",.019)
        for z,height in ((.375,.133),(1.541,.112),(2.032,.155)):
            box((side*1.398,0,z),(.16,1.914,height),"oak",.016)
        for y in (-.246,.282):
            beam((side*1.442,y,1.541),(side*1.401,y+(-.448 if y<0 else .45),2.034),
                 .099,.104,"oak",.018)
    for y in (-.923,.923):
        for z,height in ((.365,.14),(1.545,.102),(2.056,.173)):
            box((0,y,z),(2.882,.18,height),"oak",.021)
        for x in (-1.281,.763):
            beam((x,y,.455),(x+.43,y,1.015),.109,.108,"oak",.018)
        for x in (-.432,.990):
            beam((x,y,2.002),(x-.292,y,1.553),.125,.097,"oak",.019)
    door_x=.543
    box((door_x,-.836,1.025),(.64,.075,1.39),"recess")
    for i in range(6):
        box((door_x+(i-2.5)*.091,-.878,.987),(.084,.065,1.27),
            "oak",.007,tint=rand.uniform(.67,.98))
    for x in (.208,.870):
        beam((x,-.901,.413),(x,-.927,1.706),.108,.155,"oak",.017,tint=.86)
    box((door_x,-.918,1.738),(.773,.174,.137),"oak",.023)
    for z in (.666,1.313):
        box((door_x-.078,-.917,z),(.412,.032,.064),"iron",.008)
        for dx in (-.209,-.047,.087):
            kit.cylinder((door_x+dx,-.942,z),(door_x+dx,-.967,z),.018)
    kit.cylinder((.734,-.939,1.029),(.734,-.994,1.029),.027)
    box((door_x,-.898,1.875),(.623,.078,.119),"plaster",.009,tint=.79)
    window(-.913,-.936,1.251)
    window(-.06,.929,1.245,Matrix.Rotation(pi,3,"Z"))
    window(1.401,.0,1.204,TURN)


def gables():
    faces=[(-.94,2.03),(.94,2.03),(.045,3.074)]
    for side in (-1,1):
        x=side*1.415
        outline = [(x,y,z) for y,z in faces]+[(x-side*.11,y,z) for y,z in faces]
        kit.SURFACES.add(outline,[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)],"plaster",tint=.87)
        beam((x,-.968,2.004),(x,.048,3.069),.122,.147,"oak",.024)
        beam((x,.970,2.015),(x,.048,3.069),.122,.147,"oak",.024)
        beam((x,.037,2.061),(x,.042,3.005),.106,.135,"oak",.017)
        for y in (-.56,.58):
            beam((x,y,2.073),(x,y*.6,2.727),.089,.109,"oak",.016)
        box((x,.325,2.351),(.081,.216,.287),"recess",.014)
        for z in (2.259,2.349,2.440):
            box((x,.325,z),(.121,.281,.040),"oak",.006)


def roofing():
    ridge, eaves, center, run = 3.111, 2.051, .042, 1.157
    for sign in (-1,1):
        angle = sign*atan((ridge-eaves)/run)
        tilt = Matrix.Rotation(-angle, 3,"X")
        half_x = 1.567
        if DISTANCE:
            box((0, center + sign * run * .5, (ridge + eaves) * .5),
                (3.18, (run**2 + (ridge - eaves)**2)**.5, .075), "slate", .01, rot=tilt)
        for row in range(0 if DISTANCE else 7):
            t = (row+.49)/7
            y = center+sign*t*run
            z = ridge - t*(ridge-eaves)
            for i in range(10):
                x=(i+.5)/10*half_x*2-half_x+(.026 if row%2 else -.025)+rand.uniform(-.010,.012)
                box((x,y+rand.uniform(-.009,.009),z+rand.uniform(-.021,.022)),
                    (rand.uniform(.303,.344),.269,.062),"slate",rot=tilt,
                    tint=rand.uniform(.71,1.114)*(1.02 if row<3 else .96))
        beam((-1.584,center+sign*run,eaves+.010),(1.585,center+sign*run,eaves-.013),
             .101,.109,"oak",.015)
        for x in (-1.568,1.569):
            beam((x,center,ridge+.031),(x,center+sign*run,eaves-.016),
                 .118,.119,"oak",.022)
    if DISTANCE:
        box((0,center,ridge+.035),(3.16,.143,.113),"slate",.009)
        box((1.043,.411,3.09),(.39,.37,.49),"stone",.016)
        box((1.043,.411,3.34),(.45,.43,.13),"iron",.014)
        return
    for i in range(10):
        x=-1.56+(i+.5)*.312
        box((x,center,ridge+.035),(.328,.143,.113),"slate",.018,tint=rand.uniform(.77,1.14))
    # Brickwork flashes into the roof and a deep top flue breaks the ridge.
    stack_x,stack_y = 1.043,.411
    box((stack_x,stack_y,2.868),(.49,.493,.137),"iron",.015)
    box((stack_x,stack_y,3.034),(.369,.357,.471),"recess",.019)
    for course in range(5):
        z=2.864+course*.087
        for side in (-1,1):
            for i in range(2):
                brick=(i-.5)*.188 + (.016 if course%2 else -.013)
                box((stack_x+brick,stack_y+side*.17,z),(.175,.076,.083),"stone",.008,
                    tint=rand.uniform(.68,1.01))
                box((stack_x+side*.183,stack_y+brick,z),(.082,.19,.083),"stone",.008,
                    tint=rand.uniform(.68,1.04))
    for side in (-1,1):
        box((stack_x+side*.169,stack_y,3.299),(.146,.451,.104),"stone",.015)
        box((stack_x,stack_y+side*.179,3.299),(.291,.117,.101),"stone",.014)


def review(path):
    scene = bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=16
    scene.render.resolution_x=780
    scene.render.resolution_y=640
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.filepath=path
    scene.world=bpy.data.worlds.new("Neutral sky")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.38,.39,.45,1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value=.44
    scene.view_settings.view_transform="AgX"
    bpy.ops.mesh.primitive_plane_add(size=90)
    neutral=bpy.data.materials.new("Preview terrain")
    neutral.diffuse_color=(.165,.144,.103,1)
    bpy.context.object.data.materials.append(neutral)
    target=Vector((0,0,1.53))
    for name,location,energy,size,color in [
        ("Late sun",(-1,-6,7),500,4,(1,.90,.73)),
        ("Sky", (4,3,6),420,4,(.68,.80,1)),
    ]:
        lamp=bpy.data.lights.new(name,"AREA")
        lamp.energy,lamp.size,lamp.color=energy,size,color
        ob=bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(ob)
        ob.location=location
        ob.rotation_euler=(target-ob.location).to_track_quat("-Z","Y").to_euler()
    camera=bpy.data.cameras.new("Aerial")
    ob=bpy.data.objects.new("Aerial",camera)
    scene.collection.objects.link(ob)
    ob.location=(7,-10,6.4)
    ob.rotation_euler=(target-ob.location).to_track_quat("-Z","Y").to_euler()
    camera.type="ORTHO"
    camera.ortho_scale=5.0
    scene.camera=ob
    bpy.ops.render.render(write_still=True)


def quantize(path):
    magic, version, _ = struct.unpack_from("<4sII", path.read_bytes())
    assert magic == b"glTF" and version == 2
    glb = path.read_bytes()
    length = struct.unpack_from("<I", glb, 12)[0]
    document = json.loads(glb[20:20+length])
    source = memoryview(glb)[28+length:]
    formats = {
        "POSITION": ("<f4", 3, "<i2", 4, 32767 / 4, 5122),
        "NORMAL": ("<f4", 3, "i1", 4, 127, 5120),
        "TEXCOORD_0": ("<f4", 2, "<u2", 2, 65535, 5123),
        "COLOR_0": ("<u2", 4, "u1", 4, 1 / 257, 5121),
    }
    accessors = {
        document["accessors"][index]["bufferView"]: (document["accessors"][index], formats[name])
        for mesh in document["meshes"] for primitive in mesh["primitives"]
        for name, index in primitive["attributes"].items()
    }
    payload = bytearray()
    for index, view in enumerate(document["bufferViews"]):
        start = view.get("byteOffset", 0)
        data = source[start:start+view["byteLength"]]
        if index in accessors:
            accessor, (read, lanes, write, stride, multiplier, component) = accessors[index]
            values = np.frombuffer(data, dtype=read).reshape(-1, lanes)
            assert len(values) == accessor["count"] and not accessor.get("byteOffset")
            result = np.zeros((len(values), stride), dtype=write)
            result[:, :lanes] = np.rint(values * multiplier)
            data = result.tobytes()
            accessor.update(componentType=component, normalized=True)
            if "min" in accessor:
                accessor["min"] = result[:, :lanes].min(axis=0).tolist()
                accessor["max"] = result[:, :lanes].max(axis=0).tolist()
            view["byteStride"] = result.dtype.itemsize * stride
        view.update(byteOffset=len(payload), byteLength=len(data))
        payload.extend(data)
        payload.extend(b"\0" * (-len(payload) % 4))
    for node in document["nodes"]:
        if "mesh" in node:
            # Compact positions were encoded in [-1, 1] in each axis at a uniform scale.
            node["scale"] = [4, 4, 4]
    for field in ("extensionsUsed", "extensionsRequired"):
        document.setdefault(field, []).append("KHR_mesh_quantization")
    document["buffers"][0]["byteLength"] = len(payload)
    header = json.dumps(document, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28+len(header)+len(payload))
                     + struct.pack("<I4s",len(header),b"JSON") + header
                     + struct.pack("<I4s",len(payload),b"BIN\0") + payload)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as temp:
        surface, glow = kit.materials(Path(temp))
        parent = bpy.data.objects.new("Milliner's cottage",None)
        bpy.context.collection.objects.link(parent)
        footing()
        body()
        gables()
        roofing()
        frames = [kit.SURFACES.finish("Wood, plaster and weathered tile",surface,parent),
                  kit.GLOWS.finish("Room window light",glow,parent)]
        for frame in frames:
            frame.select_set(True)
        parent.select_set(True)
        bpy.context.view_layer.objects.active=parent
        bpy.context.view_layer.update()
        bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", use_selection=True,
                                  export_yup=True, export_animations=False,
                                  export_vertex_color="ACTIVE", export_all_vertex_colors=False)
        quantize(OUT)
        print(f"{OUT.relative_to(kit.ROOT)} • {OUT.stat().st_size:,} bytes • entrance +Z")
        if path:=environ.get("COTTAGE_REVIEW"):
            review(path)


if __name__=="__main__":
    main()
