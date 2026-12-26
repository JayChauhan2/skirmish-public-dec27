"""Author the river-crossing model kit.

Run with uv run --no-project --python 3.13 --with bpy==5.3.1 --with pillow python scripts/art/build-river-crossing.py
"""
from math import cos, pi, sin
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / "public/models/river-crossing.glb"
RNG = Random(39081)
TILES = ("limestone", "oak", "slate", "iron", "linen", "leather", "skin", "earth")
SIZE = 256


def surface_atlas(path):
    palette = [(121, 113, 99), (98, 71, 48), (65, 74, 77), (127, 135, 137),
               (216, 209, 191), (74, 50, 39), (167, 118, 92), (108, 89, 64)]
    atlas = Image.new("RGB", (SIZE * 4, SIZE * 2))
    random = np.random.default_rng(729)
    for i, (name, color) in enumerate(zip(TILES, palette)):
        grains = random.normal(0, 2.2, (SIZE, SIZE))
        for scale, weight in ((8, 8), (24, 5), (64, 3)):
            noise = Image.fromarray(random.integers(0, 256, (scale, scale), dtype=np.uint8))
            grains += (np.asarray(noise.resize((SIZE, SIZE), Image.Resampling.BICUBIC))/128 - 1) * weight
        if name in ("oak", "leather"):
            y, x = np.mgrid[:SIZE, :SIZE]
            grains += np.sin(x*.47 + np.sin(y*.03)*1.8 + np.cos(y*.053+x*.1)) * 6
            grains += np.sin(x*1.75 + np.sin(y*.09)*1.3) * 3
        if name == "linen":
            y, x = np.mgrid[:SIZE, :SIZE]
            grains += (np.cos(x * 2.4) + np.cos(y * 2.4)) * 3.5
        array = np.clip(np.array(color)[None, None, :] + grains[:, :, None], 0, 255).astype(np.uint8)
        tile = Image.fromarray(array)
        draw = ImageDraw.Draw(tile)
        if name in ("oak", "iron", "slate", "limestone"):
            for _ in range(65):
                x, y = RNG.randrange(SIZE), RNG.randrange(SIZE)
                factor = RNG.uniform(.78, 1.15)
                tone = tuple(int(c * factor) for c in color)
                if name == "oak":
                    draw.line((x, y, x+RNG.choice((-2, -1, 1, 2)), y+RNG.randrange(5, 32)), fill=tone)
                else:
                    draw.line((x, y, x+RNG.randrange(1, 5), y+RNG.randrange(-2, 3)), fill=tone)
        atlas.paste(tile, (i % 4 * SIZE, i // 4 * SIZE))
    atlas.save(path, quality=90, subsampling=0)


def material(name, image, roughness, metallic=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    node = result.node_tree.nodes.get("Principled BSDF")
    texture = result.node_tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    result.node_tree.links.new(texture.outputs["Color"], node.inputs["Base Color"])
    node.inputs["Roughness"].default_value = roughness
    node.inputs["Metallic"].default_value = metallic
    return result


def texture_mesh(obj, tile, material_name="Historic"):
    index = TILES.index(tile)
    obj.data.materials.append(MATS[material_name])
    uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name="UVMap")
    vertices = [v.co for v in obj.data.vertices]
    low = [min(v[k] for v in vertices) for k in range(3)]
    high = [max(v[k] for v in vertices) for k in range(3)]
    inset = 0.018
    for polygon in obj.data.polygons:
        normal = polygon.normal
        axis = max(range(3), key=lambda k: abs(normal[k]))
        u, v = ((1, 2), (0, 2), (0, 1))[axis]
        for loop in polygon.loop_indices:
            coord = vertices[obj.data.loops[loop].vertex_index]
            px = (coord[u] - low[u]) / max(high[u] - low[u], .001)
            py = (coord[v] - low[v]) / max(high[v] - low[v], .001)
            local_x = inset + (1 - inset * 2) * px
            local_y = inset + (1 - inset * 2) * py
            uv.data[loop].uv = ((index % 4 + local_x) / 4, 1 - (index // 4 + local_y) / 2)
    shade = RNG.uniform(.76, 1.0) if tile in ("limestone", "oak", "slate") else 1
    tint = obj.data.color_attributes.new(name="Patina", type="BYTE_COLOR", domain="CORNER")
    for entry in tint.data:
        entry.color = (shade, shade, shade, 1)
    obj.data.color_attributes.active_color = tint
    obj.parent = ROOT
    return obj


def box(pos, size, tile, bevel=.025, material_name="Historic", rotation=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("Worn edges", "BEVEL")
        mod.width, mod.segments = bevel, 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if rotation is not None:
        obj.rotation_euler = rotation
    return texture_mesh(obj, tile, material_name)


def beam(a, b, width, depth, tile="oak", bevel=.016):
    a, b = Vector(a), Vector(b)
    delta = b - a
    obj = box((a+b)/2, (width, depth, delta.length), tile, bevel if min(width, depth) >= .17 else 0)
    obj.rotation_euler = delta.to_track_quat("Z", "Y").to_euler()
    return obj


def cylinder(a, b, radius, tile, material_name="Historic", vertices=8, tip=None):
    a, b = Vector(a), Vector(b)
    delta = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius if tip is None else tip,
                                    depth=delta.length, location=(a+b)/2)
    obj = bpy.context.object
    obj.rotation_euler = delta.to_track_quat("Z", "Y").to_euler()
    return texture_mesh(obj, tile, material_name)


def mesh(name, vertices, faces, tile, material_name="Historic"):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return texture_mesh(obj, tile, material_name)


def prism(name, outline, front, back, tile, material_name="Historic"):
    points = [(x, depth, z) for depth in (front, back) for x, z in outline]
    count = len(outline)
    faces = [tuple(reversed(range(count))), tuple(range(count, count*2))]
    faces.extend((i, (i+1) % count, (i+1) % count+count, i+count) for i in range(count))
    return mesh(name, points, faces, tile, material_name)


def assemble(name, build):
    global ROOT
    ROOT = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ROOT)
    build()
    for mat in MATS.values():
        parts = [o for o in ROOT.children if o.type == "MESH" and o.data.materials[0] == mat]
        if not parts:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for part in parts:
            part.select_set(True)
        obj = parts[0]
        bpy.context.view_layer.objects.active = obj
        if len(parts) > 1:
            bpy.ops.object.join()
        obj.name = f"{name}-{mat.name}"


def tower():
    # Bundled limestone courses, heavy exposed braces, timber gallery and split slate roof.
    box((0, 0, .19), (3.08, 3.08, .38), "limestone", .065)
    box((0, 0, .40), (2.90, 2.90, .24), "limestone", .035)
    for side in (-1, 1):
        for col in range(6):
            run = (col - 2.5) * .465
            box((run, side*1.42, .34), (.44, .17, .23), "limestone", 0)
            box((side*1.42, run, .34), (.17, .44, .23), "limestone", 0)
        for lane in (-1, 1):
            beam((side*1.04, lane*1.04, .49), (side*.91, lane*.91, 3.78), .23, .24)
        for turn in (False, True):
            def p(x, z):
                return (side*.99, x, z) if turn else (x, side*.99, z)
            for a, b in ((-1, 1), (1, -1)):
                beam(p(a*.94, .74), p(b*.91, 3.48), .13, .16)
            beam(p(-1.07, 3.55), p(1.07, 3.55), .22, .18)
    for i in range(10):
        box(((i-4.5)*.252, 0, 3.84), (.246, 2.64, .13), "oak", 0)
    box((0, 0, 4.5), (1.99, 1.96, 1.26), "oak", .035)
    for side in (-1, 1):
        for i in (-1, 0, 1):
            for z in (4.06, 4.98):
                box((i*.66, side*1.005, z), (.49, .11, .115), "oak", 0)
        for i in (-.63, .63):
            beam((i, side*1.015, 3.96), (i, side*1.015, 5.15), .16, .075)
        box((0, side*1.015, 4.54), (.77,.035,.48), "iron", 0)
        for i in (-.27, -.05, .17):
            box((i, side*1.041, 4.55), (.095, .028, .39), "oak", 0)
        for i in (-1.13, 0, 1.13):
            beam((i, side*1.24, 3.91), (i, side*1.24, 4.46), .10, .105)
        beam((-1.33, side*1.24, 4.44), (1.33, side*1.24, 4.44), .11, .12)
    # Gable profiles and weathered courses overlap like real slate.
    prism("Timber gable", [(-1.07,5.08),(1.07,5.08),(0,6.45)], -1.02, 1.02, "oak")
    beam((0, -1.4, 6.43), (0, 1.4, 6.43), .19, .16, "slate")
    for side in (-1,1):
        for row in range(7):
            rim = (row+.47)/7
            for col in range(9):
                y = (col-4)*.288 + (row % 2 - .5)*.10
                box((side*rim*1.31, y, 6.46-rim*1.38+RNG.uniform(-.015,.015)),
                    (.30, .315, .06), "slate", 0, rotation=(0, side*.81, 0))
    # Open stair, ladder and two readable vertical colors.
    for side in (-1, 1):
        beam((side*.31,-1.45,.54), (side*.31,-1.05,3.76), .11,.12)
        for i in range(10):
            box((0,-1.45+.039*i,.65+.30*i), (.67,.14,.09), "oak", 0)
    for side in (-1, 1):
        y = side*1.38
        cylinder((-.98,y,5.04),(.93,y,5.04),.033,"iron")
        prism("Swallowtail standard",[(-.73,5.02),(.72,5.02),(.71,3.36),(0,3.62),(-.72,3.36)],
              y-.023,y+.023,"linen","Heraldry")
        # An ivory chevron has enough surface to survive at tactical zoom.
        outer = side*1.405
        prism("Woven chevron",[(-.47,4.34),(0,4.66),(.47,4.34),(.47,4.19),(0,4.49),(-.47,4.19)],
              outer-.009,outer+.009,"linen")
    cylinder((.07,0,6.4),(.07,0,7.13),.033,"iron")
    prism("Roof pennant",[(.08,7.1),(.78,7.0),(.54,6.86),(.78,6.7),(.08,6.71)],-.021,.021,"linen","Heraldry")


def bridge():
    span = 8.0
    arches = (-1.73, 1.73)
    arch_radius = 1.38
    arch_base = -.68
    arch_rise = .89

    def deck(x):
        return .17 + .62*sin(pi*(x/span+.5))

    def underside(x):
        for center in arches:
            across = (x-center) / arch_radius
            if abs(across) < 1:
                return arch_base + arch_rise*(1-across*across)**.5
        return arch_base

    # One continuous masonry vault, with real openings below the deck.
    sample_x = [-4, 4, 0]
    sample_x.extend(center + arch_radius*cos(i*pi/12) for center in arches for i in range(13))
    sample_x.sort()
    slab = []
    faces = []
    for i, x in enumerate(sample_x):
        low, high = underside(x), deck(x)-.16
        slab.extend(((x,-1.0,low),(x,1.0,low),(x,1.0,high),(x,-1.0,high)))
        if i:
            faces.extend(((i-1)*4+k, (i-1)*4+(k+1)%4, i*4+(k+1)%4, i*4+k) for k in range(4))
    faces.extend(((3,2,1,0),tuple(range(len(slab)-4,len(slab)))))
    mesh("Twin masonry vault",slab,faces,"limestone")

    for i in range(16):
        x = ((i+.5)/16-.5)*span
        high = deck(x)
        slope = .62*pi/span*cos(pi*(x/span+.5))
        for j in range(4):
            box((x,(j-1.5)*.51,high-.13),(.49,.50,.24),"limestone",0,
                rotation=(0,-slope,0))
        for side in (-1,1):
            box((x,side*.945,high+.095),(.50,.19,.19),"limestone",0,
                rotation=(0,-slope,0))
            box((x,side*.95,high+.22),(.493,.225,.075),"slate",0,
                rotation=(0,-slope,0))

    # Flat voussoirs frame the openings without breaking the continuous silhouette.
    for side in (-1,1):
        for center in arches:
            for i in range(11):
                t0 = pi*(i+.044)/11
                t1 = pi*(i+.956)/11
                points = [
                    (center+rx*cos(t), arch_base+rz*sin(t))
                    for rx,rz,t in (
                        (arch_radius,arch_rise,t0),(arch_radius,arch_rise,t1),
                        (arch_radius+.15,arch_rise+.16,t1),(arch_radius+.15,arch_rise+.16,t0),
                    )
                ]
                prism("Arch masonry",points,side-.027,side+.027,"limestone")

    for side in (-1,1):
        # Stone abutments turn into brief, irregular paving on the dry bank.
        box((side*3.76,0,-.42),(.85,2.23,1.14),"limestone",.025)
        box((side*3.78,0,.065),(.71,2.27,.16),"limestone",.016)
        for row in range(3):
            for col in range(4):
                x = side*(4.16 + row*.28 + (.025 if col % 2 else 0))
                z = .09 - row*.047
                box((x,(col-1.5)*(.495+row*.06),z-.05),
                    (.33+RNG.uniform(-.04,.037),.49,.10),"limestone",0)
        for depth in (-1,1):
            box((side*3.92,depth*.97,.21),(.35,.33,.35),"limestone",.03)
            box((side*3.92,depth*.97,.407),(.39,.36,.07),"slate",.018)


def body(archer):
    global ROOT
    # Layered clothed silhouette, distinct hood and helmet. Bow rig is kept in Three.js.
    shoulder = .27 if archer else .30
    torso = []
    for z, rx, ry in ((.47,.215,.16),(.72,.175,.125),(1.02,shoulder,.18),(1.12,.18,.135)):
        torso.extend((rx*cos(i*pi/4),ry*sin(i*pi/4),z) for i in range(8))
    faces = [tuple(reversed(range(8))),tuple(range(24,32))]
    faces.extend((row*8+i,row*8+(i+1)%8,(row+1)*8+(i+1)%8,(row+1)*8+i)
                 for row in range(3) for i in range(8))
    mesh("Layered coat",torso,faces,"leather")
    for side in (-1,1):
        prism("Panel of worn livery",[(-.155,1.08),(.155,1.08),(.113,.54),(-.103,.49),(-.17,.63)],
              side*.163,side*.18,"linen","Heraldry")
        box((0,side*.183,.72),(.374,.072,.09),"leather",.014)
    box((.04,-.223,.72),(.12,.025,.09),"iron",.013,"Forged")
    cylinder((0,0,1.04),(0,0,1.24),.112,"skin")
    if archer:
        for side in (-1,1):
            box((side*.052,-.182,1.31),(.05,.012,.017),"leather",0)
            cylinder((side*.12,-.074,1.133),(side*.133,-.11,1.39),.047,"linen","Heraldry")
        cylinder((0,.02,1.12),(0,.025,1.49),.169,"leather",tip=.10,vertices=10)
        box((0,-.092,1.281),(.195,.18,.22),"skin",.031)
        cylinder((0,-.01,1.38),(.02,.02,1.54),.151,"linen","Heraldry",vertices=12,tip=.07)
        cylinder((.17,.13,.68),(.29,.17,1.42),.085,"leather")
        for x in (.24,.29,.34):
            cylinder((x,.17,1.33),(x+.03,.19,1.61),.012,"oak")
    else:
        cylinder((0,0,1.14),(0,0,1.47),.174,"iron","Forged",vertices=12,tip=.125)
        cylinder((0,0,1.34),(0,0,1.50),.157,"iron","Forged",vertices=12,tip=.084)
        box((0,-.159,1.298),(.185,.03,.043),"leather",.007)
        box((0,-.183,1.263),(.042,.028,.106),"iron",.008,"Forged")
        for side in (-1,1):
            cylinder((side*.20,0,1.02),(side*.36,-.045,.87),.103,"iron","Forged")
            cylinder((side*.36,-.045,.87),(side*.36,-.137,.94),.075,"leather")
        # Rolled helmet rim, segmented pauldrons, bevor and fauld.
        cylinder((0,0,1.33),(0,0,1.36),.197,"iron","Forged",vertices=12,tip=.168)
        cylinder((0,0,1.106),(0,0,1.17),.223,"iron","Forged",vertices=10,tip=.151)
        for side in (-1,1):
            for k in range(2):
                x=side*(.28+.036*k)
                z=1.04-.062*k
                cylinder((x,0,z-.048),(x,0,z+.046),.128,"iron","Forged",tip=.089)
            for z in (.58,.645):
                box((side*.18,0,z),(.098,.292,.055),"iron",0,"Forged")
        # Export the moving equipment as child groups. Runtime pivots sit at the grips.
        torso_root=ROOT
        for name, build in (("AshPike", pike), ("Heater", shield)):
            assemble(name, build)
            ROOT.parent=torso_root
        ROOT=torso_root


def shield():
    outline=[(-.63,1.18),(-.10,1.18),(-.15,.70),(-.36,.48),(-.56,.69)]
    prism("Heater shield",outline,-.20,-.275,"iron","Forged")
    prism("Shield livery",[(-.586,1.13),(-.144,1.13),(-.194,.73),(-.361,.56),(-.521,.72)],-.276,-.286,"linen","Heraldry")
    cylinder((-.36,-.29,.87),(-.36,-.35,.87),.085,"iron","Forged")
    for side in (-1,1):
        beam((-.36,-.292,.88),(-.36+side*.179,-.292,1.047),.045,.012,"limestone")
        for z in (.76,1.092):
            cylinder((-.36+side*.151,-.284,z),(-.36+side*.151,-.31,z),.019,"iron","Forged",6)


def pike():
    cylinder((.36,-.15,.07),(.36,-.15,2.10),.026,"oak")
    cylinder((.36,-.15,.82),(.36,-.15,1.04),.044,"leather")
    cylinder((.36,-.15,2.03),(.36,-.15,2.16),.04,"iron","Forged")
    cylinder((.36,-.15,2.13),(.36,-.15,2.43),.075,"iron","Forged",vertices=4,tip=0)
    prism("Swallowtail",[(.36,2.045),(.69,1.994),(.575,1.936),(.66,1.873),(.36,1.909)],-.149,-.159,"linen","Heraldry")


def boot():
    box((0,.0,-.165),(.153,.25,.15),"leather",.035)
    cylinder((0,.035,-.13),(0,.045,.25),.074,"leather",tip=.083)
    box((0,-.031,.05),(.109,.047,.19),"iron",.026)


def main():
    global MATS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with TemporaryDirectory() as tmp:
        atlas = Path(tmp)/"river-materials.jpg"
        surface_atlas(atlas)
        image = bpy.data.images.load(str(atlas))
        image.pack()
        MATS = {
            "Historic": material("Historic",image,.88),
            "Heraldry": material("Heraldry",image,.86),
            "Forged": material("Forged",image,.55,.24),
        }
        assemble("Outpost",tower)
        assemble("Bridge",bridge)
        assemble("Pikeman",lambda:body(False))
        assemble("Archer",lambda:body(True))
        assemble("Boot",boot)
        OUT.parent.mkdir(exist_ok=True, parents=True)
        bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_yup=True,
                                  export_animations=False, export_vertex_color="ACTIVE")
    assert OUT.stat().st_size < 1024 * 1024, OUT.stat().st_size
    print(f"{OUT.name}: {OUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
