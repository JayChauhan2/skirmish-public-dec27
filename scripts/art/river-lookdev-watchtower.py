"""Build the original watchtower for the isolated river look-dev scene.

uv run --no-project --python 3.13 --with bpy==5.3.1 --with pillow python scripts/art/river-lookdev-watchtower.py
Set WATCHTOWER_REVIEW to a PNG path for an optional studio render.
"""

from math import cos, pi, sin
from os import environ
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "output/river-lookdev/assets/watchtower.glb"
RAND = Random(4117)
SIZE = 256
COLORS = {
    "stone": (133, 126, 112),
    "basalt": (91, 89, 81),
    "oak": (94, 70, 51),
    "slate": (77, 85, 85),
    "plaster": (186, 165, 128),
    "iron": (68, 69, 62),
    "wool": (111, 61, 53),
    "recess": (43, 32, 25),
}


def maps(directory):
    noise_rng = np.random.default_rng(8214)
    y, x = np.mgrid[:SIZE, :SIZE]
    base = Image.new("RGB", (SIZE * 4, SIZE * 2))
    normal = Image.new("RGB", base.size)
    for i, (kind, rgb) in enumerate(COLORS.items()):
        weathering = np.zeros((SIZE, SIZE))
        for frequency, weight in ((4, 20), (12, 12), (33, 8), (76, 4)):
            noise = Image.fromarray(noise_rng.integers(0, 256, (frequency, frequency), dtype=np.uint8))
            weathering += (np.asarray(noise.resize((SIZE, SIZE), Image.Resampling.BICUBIC)) / 127.5 - 1) * weight
        weathering += noise_rng.normal(0, 2.4, (SIZE, SIZE))
        if kind == "oak":
            phase = (x * .43 + np.sin(y * .033) * .9 + np.cos(y * .051 + x * .07) * .65)
            weathering += (np.sin(phase) + np.sin(phase * 3.05) * .68) * 8
        elif kind == "slate":
            weathering += np.sin(x * .068 + y * .38 + np.sin(x * .069) * .47) * 4
        elif kind == "wool":
            weathering += 1.6 * (np.sin(x * 2.5) + np.sin(y * 2.1))
        tile = Image.fromarray(np.clip(np.array(rgb)[None, None, :] + weathering[:, :, None], 0, 255).astype(np.uint8))
        draw = ImageDraw.Draw(tile)
        for _ in range(85):
            sx, sy = RAND.randrange(SIZE), RAND.randrange(SIZE)
            if kind == "oak":
                end = (sx + RAND.randint(-2, 2), sy + RAND.randint(4, 40))
            else:
                end = (sx + RAND.randint(1, 8), sy + RAND.randint(-2, 3))
            factor = RAND.uniform(.68, 1.06)
            draw.line([(sx, sy), end], fill=tuple(int(c * factor) for c in rgb))
        dy, dx = np.gradient(weathering)
        normals = np.stack((-dx * .019, dy * .019, np.ones_like(dx)), axis=-1)
        normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
        origin = (i % 4 * SIZE, i // 4 * SIZE)
        base.paste(tile, origin)
        normal.paste(Image.fromarray((normals * 127.5 + 127.5).astype(np.uint8)), origin)
    base.save(directory / "watchtower-color.jpg", quality=92, subsampling=0)
    normal.save(directory / "watchtower-normal.jpg", quality=88, subsampling=0)
    return directory / "watchtower-color.jpg", directory / "watchtower-normal.jpg"


def materials(directory):
    color_path, normal_path = maps(directory)
    material = bpy.data.materials.new("Watchtower • timber, stone and slate")
    material.use_nodes = True
    tree = material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .91
    for path, name in ((color_path, "Albedo"), (normal_path, "Relief")):
        node = tree.nodes.new("ShaderNodeTexImage")
        node.name = name
        node.image = bpy.data.images.load(str(path))
        node.image.pack()
        if name == "Albedo":
            vertex = tree.nodes.new("ShaderNodeVertexColor")
            vertex.layer_name = "Patina"
            multiply = tree.nodes.new("ShaderNodeMixRGB")
            multiply.blend_type = "MULTIPLY"
            multiply.inputs[0].default_value = 1
            tree.links.new(node.outputs["Color"], multiply.inputs[1])
            tree.links.new(vertex.outputs["Color"], multiply.inputs[2])
            tree.links.new(multiply.outputs["Color"], shader.inputs["Base Color"])
        else:
            node.image.colorspace_settings.name = "Non-Color"
            bump = tree.nodes.new("ShaderNodeNormalMap")
            bump.inputs["Strength"].default_value = .68
            tree.links.new(node.outputs["Color"], bump.inputs["Color"])
            tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    lamplight = bpy.data.materials.new("Amber behind iron")
    lamplight.use_nodes = True
    bulb = lamplight.node_tree.nodes.get("Principled BSDF")
    bulb.inputs["Base Color"].default_value = (.32, .13, .032, 1)
    bulb.inputs["Emission Color"].default_value = (1, .42, .10, 1)
    bulb.inputs["Emission Strength"].default_value = .34
    return material, lamplight


class Parts:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.patches = []

    def add(self, vertices, faces, kind, offset=(0, 0, 0), rotation=None, tint=None):
        origin = len(self.vertices)
        for vertex in vertices:
            self.vertices.append(tuple(Vector(offset) + (rotation @ Vector(vertex) if rotation else Vector(vertex))))
        low = [min(v[k] for v in vertices) for k in range(3)]
        high = [max(v[k] for v in vertices) for k in range(3)]
        dim = [max(high[k] - low[k], .001) for k in range(3)]
        index = list(COLORS).index(kind)
        scale = RAND.uniform(.82, 1.12) if tint is None else tint
        for face in faces:
            a, b, c = (Vector(vertices[i]) for i in face[:3])
            normal = (b - a).cross(c - a)
            axis = max(range(3), key=lambda k: abs(normal[k]))
            u, v = ((1, 2), (0, 2), (0, 1))[axis]
            patch_u = min(.91, max(.34, dim[u] * .57))
            patch_v = min(.91, max(.34, dim[v] * .57))
            seed_u = RAND.uniform(.025, .975 - patch_u)
            seed_v = RAND.uniform(.025, .975 - patch_v)
            UV = []
            for idx in face:
                vert = vertices[idx]
                s = seed_u + (vert[u] - low[u]) / dim[u] * patch_u
                t = seed_v + (vert[v] - low[v]) / dim[v] * patch_v
                UV.append(((index % 4 + s) / 4, 1 - (index // 4 + t) / 2))
            self.faces.append(tuple(origin + i for i in face))
            self.patches.append((UV, (scale, scale * RAND.uniform(.97, 1.021), scale * RAND.uniform(.96, 1.018), 1)))

    def finish(self, name, material, parent):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(material)
        uv = mesh.uv_layers.new(name="UVMap")
        color = mesh.color_attributes.new(name="Patina", type="BYTE_COLOR", domain="CORNER")
        mesh.color_attributes.active_color = color
        for face, (UV, tint) in zip(mesh.polygons, self.patches):
            for idx, point in zip(face.loop_indices, UV):
                uv.data[idx].uv = point
                color.data[idx].color = tuple(min(1, channel) for channel in tint)
        obj.parent = parent
        return obj


SURFACES = Parts()
GLOWS = Parts()


def box(at, size, material, bevel=0, rot=None, tint=None, target=SURFACES):
    hx, hy, hz = (s * .5 for s in size)
    bevel = min(bevel, hx * .45, hy * .45, hz * .45)
    if bevel:
        def ring(z, pad):
            x, y, cut = hx - pad, hy - pad, bevel * .55
            return [(-x + cut, -y, z), (x - cut, -y, z), (x, -y + cut, z), (x, y - cut, z),
                    (x - cut, y, z), (-x + cut, y, z), (-x, y - cut, z), (-x, -y + cut, z)]
        if bevel < .026:
            points = ring(-hz, 0) + ring(hz, 0)
        else:
            points = ring(-hz, bevel) + ring(-hz + bevel, 0) + ring(hz - bevel, 0) + ring(hz, bevel)
        faces = [tuple(reversed(range(8))), tuple(range(len(points) - 8, len(points)))]
        faces.extend((h + j, h + (j + 1) % 8, h + (j + 1) % 8 + 8, h + j + 8)
                     for h in range(0, len(points) - 8, 8) for j in range(8))
    else:
        points = [(x, y, z) for z in (-hz, hz) for x, y in [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]]
        faces = [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
    target.add(points, faces, material, at, rot, tint)


def beam(a, b, width, depth=None, material="oak", bevel=.019, tint=None):
    start, finish = Vector(a), Vector(b)
    vec = finish - start
    box((start + finish) * .5, (width, depth or width, vec.length), material, bevel,
        vec.to_track_quat("Z", "Y").to_matrix(), tint)


def cylinder(a, b, radius, material="iron", sides=8):
    start, finish = Vector(a), Vector(b)
    vec = finish - start
    z = vec.length * .5
    points = [(radius * cos(i * 2 * pi / sides), radius * sin(i * 2 * pi / sides), level)
              for level in (-z, z) for i in range(sides)]
    faces = [tuple(reversed(range(sides))), tuple(range(sides, sides * 2))]
    faces.extend((i, (i+1) % sides, (i+1) % sides+sides, i+sides) for i in range(sides))
    SURFACES.add(points, faces, material, (start+finish)*.5, vec.to_track_quat("Z","Y").to_matrix())


def arch_panel(outline, y, depth, material, tint=None):
    n = len(outline)
    points = [(x, v, z) for v in (y - depth * .5, y + depth * .5) for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
    faces.extend((i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n))
    SURFACES.add(points, faces, material, tint=tint)


def faceted_stone(at, size, tint):
    rx, ry, h = (d / 2 for d in size)
    ring = [(cos(i*pi/3) * rx * RAND.uniform(.82, 1.13), sin(i*pi/3) * ry * RAND.uniform(.83, 1.12), 0)
            for i in range(6)]
    top = [(x*.72 + .025, y*.74 - .012, h * RAND.uniform(.65, 1.3)) for x, y, _ in ring]
    base = [(x, y, -h * .74) for x, y, _ in ring]
    faces = [tuple(reversed(range(6))), tuple(range(6,12))]
    faces.extend((i,(i+1) % 6,(i+1) % 6+6,i+6) for i in range(6))
    SURFACES.add(base+top, faces, "basalt", at, Matrix.Rotation(RAND.random()*pi,3,"Z"), tint)


def masonry():
    box((0, .02, .115), (3.08, 2.90, .23), "basalt", .095)
    box((0, .02, .275), (2.87, 2.71, .16), "stone", .050)
    box((0, .025, .405), (2.71, 2.59, .15), "stone", .042, tint=.93)
    box((0, .12, 1.96), (2.11, 2.0, 3.11), "recess", .03, tint=.77)
    facade_turn = Matrix.Rotation(pi * .5, 3, "Z")
    for level in range(10):
        center_z = .551 + level * .293
        radius = 1.257 - (level / 9) * .10
        for face in range(4):
            start = -radius - (.04 if (level+face)%2 else 0)
            intervals = [(-radius, radius)]
            if face == 0 and center_z < 1.75:
                # Keep a recessed entry set back from the stone head.
                half = .427 if center_z < 1.27 else .43 * max(0, 1-((center_z-1.27)/.49)**2)**.5
                intervals = [(-radius,-half), (half,radius)]
            if face in (1,2,3) and level in (5,6):
                shift = .26 if face == 1 else -.19
                intervals = [(-radius,shift-.065), (shift+.065,radius)]
            for left,right in intervals:
                if right-left < .1: continue
                count = max(1,round((right-left)/.44))
                cuts = [left]+[left+(right-left)*i/count+RAND.uniform(-.072,.072) for i in range(1,count)]+[right]
                for a,b in zip(cuts,cuts[1:]):
                    u = (a+b)*.5
                    projecting = radius + RAND.uniform(-.029,.025)
                    z = center_z + RAND.uniform(-.022,.022)
                    coordinates = [(u,-projecting,z),(projecting,u,z),(u,projecting,z),(-projecting,u,z)][face]
                    box(coordinates,(b-a-.015,.231,RAND.uniform(.242,.281)),"stone",
                        RAND.uniform(.011,.023),facade_turn if face % 2 else None,
                        RAND.uniform(.72,.96) if level <= 1 else RAND.uniform(.83,1.13))
    for z,w,h in ((3.355,2.62,.13),(3.485,2.97,.22),(3.64,2.91,.16)):
        box((0,0,z),(w,w-.06,h),"stone" if z < 3.4 else "oak",.043)
    for i in range(3):
        box((0,-1.52-i*.111,.27-i*.082), (1.24+i*.075,.43,.145), "stone", .027, tint=.88 + i*.064)
    for i in range(22):
        side = RAND.choice((-1,1))
        s = RAND.uniform(.12,.30)
        if i % 3:
            x, y = side*RAND.uniform(1.38,1.63), RAND.uniform(-1.40,1.40)
        else:
            x, y = RAND.uniform(.70,1.39)*side, RAND.uniform(-1.57,-1.41)
        faceted_stone((x,y,s*.38),(s,s*RAND.uniform(.60,1.16),s*RAND.uniform(.36,.57)),RAND.uniform(.68,1.06))
    # Real curved voussoirs lean into the recessed lintel.
    arch_z = 1.25
    for j in range(11):
        a,b = pi*(j/11+.006), pi*((j+1)/11-.006)
        outline = [(r*cos(t),arch_z+r*sin(t)) for r,t in [(.413,a),(.413,b),(.579,b),(.579,a)]]
        arch_panel(outline, -1.31, .26, "stone", RAND.uniform(.94,1.12))
    outline = [(-.40,.40),(.40,.40),(.40,arch_z)]
    outline.extend((.40*cos(i*pi/12),arch_z+.40*sin(i*pi/12)) for i in range(1,13))
    arch_panel(outline,-1.13,.046,"recess")
    for x in [-.33,-.22,-.11,0,.11,.22,.33]:
        top = arch_z + max(0,.39**2-x*x)**.5
        box((x,-1.164,(top+.41)*.5),(.103,.039,top-.41),"oak",.008,tint=RAND.uniform(.75,.94))
    for z in (.66,1.10):
        box((0,-1.193,z),(.72,.030,.078),"iron",.009)
        for x in (-.30,-.16,0,.16,.30):
            cylinder((x,-1.212,z),(x,-1.244,z),.015,"iron")
    for x in (-.46,.46):
        for i in range(3):
            box((x,-1.305,.56+i*.243),(.23,.241,.229),"stone",.026)


def gate_lamp():
    ox, oy, oz = .77, -1.40, 1.93
    beam((ox,-1.24,oz+.12),(ox,oy-.19,oz+.12),.038,material="iron",bevel=.006)
    cylinder((ox,oy-.16,oz+.12),(ox,oy-.16,oz-.042),.018,"iron")
    box((ox,oy-.16,oz-.19),(.104,.125,.224),"iron",.012)
    box((ox,oy-.229,oz-.19),(.067,.008,.139),"recess",target=GLOWS)
    box((ox+.054,oy-.16,oz-.19),(.008,.071,.139),"recess",target=GLOWS)
    for s in (-1,1):
        beam((ox+s*.044,oy-.235,oz-.285),(ox+s*.044,oy-.235,oz-.075),.010,material="iron",bevel=0)
    for z in (oz-.307,oz-.067):
        box((ox,oy-.16,z),(.13,.141,.033),"iron",.008)


def watchroom():
    turn = Matrix.Rotation(pi*.5,3,"Z")
    box((0, .04, 4.54), (2.28, 2.12, 1.87), "recess", .037)
    for x in (-1.32,1.32):
        for y in (-1.27,1.30):
            beam((x,y,3.60),(x*.955,y*.968,5.66),.189,.198,"oak",.029)
    for z in (3.67,4.17,5.35,5.64):
        for sign in (-1,1):
            box((0,sign*1.266,z),(2.74,.205,.224 if z != 4.17 else .105),"oak",.025)
            box((sign*1.315,0,z),(.209,2.65,.224 if z != 4.17 else .105),"oak",.025)
    for side in (-1,1):
        # Upper lime panels flank an inset window rather than covering the opening.
        for x in (-.955,.955):
            box((x,side*1.218,4.68),(.52,.144,1.08),"plaster",.028,tint=RAND.uniform(.91,1.04))
        box((0,side*1.171,4.91),(1.31,.13,.22),"plaster",.022)
        box((0,side*1.174,4.323),(1.31,.13,.238),"plaster",.023)
        box((0,side*1.245,4.611),(1.33,.126,.419),"recess",.019)
        for x in (-.642,-.218,.218,.642):
            box((x,side*1.333,4.613),(.092,.119,.527),"oak",.015)
        for offset in (-.40,.40):
            box((offset,side*1.316,4.603),(.19,.015,.297),"recess",target=GLOWS)
        for x in (-.728,.728):
            box((x,side*1.299,4.678),(.111,.12,1.28),"oak",.018)
            beam((x,side*1.322,5.270),(x*1.58,side*1.322,4.924),.10,bevel=.014,tint=.81)
        for x in (-1.042,1.042):
            beam((x,side*1.285,3.24),(x*1.29,side*1.392,3.596),.117,.174,"oak",.014)
        for y in (-.88,.88):
            box((side*1.264,y,4.70),(.149,.62,1.12),"plaster",.026)
        box((side*1.264,0,4.23),(.146,1.19,.49),"plaster",.023)
        box((side*1.271,0,4.992),(.148,1.17,.384),"plaster",.022)
        box((side*1.337,0,4.728),(.059,.57,.383),"recess",.012)
        for y in (-.29,0,.29):
            box((side*1.374,y,4.73),(.081,.061,.446),"oak",.010)
        for y in (-.149,.149):
            box((side*1.369,y,4.723),(.015,.161,.279),"recess",target=GLOWS)
        for y in (-1.088,.344):
            beam((side*1.337,y,4.32),(side*1.351,y+.65,5.27),.116,.121,"oak",.018)
        for i in range(9):
            pos = -.98+i*.25
            box((pos,side*1.306,3.816),(.227,.054,.20),"oak",.010,tint=RAND.uniform(.70,1.04))
    # The upper chamber has a narrow, worn external drying rail.
    for x in (-1.16,-.76,-.36,.04):
        box((x,-1.522,4.145),(.065,.066,.492),"oak",.013)
    beam((-1.28,-1.535,4.373),(.18,-1.535,4.373),.065,.096,"oak",.012)


def roof_sides(xmid, ymid, ridge, eaves, half_width, half_length, rows, shingles):
    slope = (ridge-eaves)/half_width
    r = Matrix.Rotation
    for side in (-1,1):
        angle = side * np.arctan(slope)
        rotation = r(angle,3,"Y")
        y_extent = half_length*2
        for row in range(rows):
            arp = (row+.49)/rows
            x = xmid + side*arp*half_width
            z = ridge - arp*(ridge-eaves)
            for i in range(shingles):
                nominal = (i+.5)/shingles*y_extent-half_length
                y = ymid + nominal + (row%2-.5)*.081 + RAND.uniform(-.012,.012)
                length = half_width/rows*(1+slope*slope)**.5*1.21
                box((x+RAND.uniform(-.018,.019),y,z+RAND.uniform(-.021,.021)),
                    (length,y_extent/shingles*RAND.uniform(.938,1.115),.088),
                    "slate",0,rotation,RAND.uniform(.69,1.135))
        edge = xmid + side*half_width
        beam((edge,ymid-half_length,eaves-.086),(edge,ymid+half_length,eaves-.097),.133,.119,"oak",.020)
        for dy in (-half_length,half_length):
            beam((xmid,ymid+dy,ridge-.035),(edge,ymid+dy,eaves-.065),.134,.159,"oak",.022)
    for i in range(shingles):
        y = ymid+(i+.5)/shingles*half_length*2-half_length
        box((xmid,y,ridge+.043),(.213,half_length*2/shingles*1.036,.139),"slate",.028,tint=RAND.uniform(.94,1.14))


def roof():
    for y in (-1.361,1.37):
        arch_panel([(-1.36,5.542),(1.30,5.542),(.10,7.065)],y,.135,"oak")
        for x in (-.99,-.713,-.427,-.14,.136,.412,.688,.964):
            peak = 7.11 - abs(x-.10)*1.03
            box((x,y+(.065 if y > 0 else -.065),(5.64+peak)*.5),(.255,.046,max(.07,peak-5.64)),"oak",0,tint=RAND.uniform(.74,1.02))
        beam((.0,y,5.63),(.10,y,7.03),.119,.144,"oak",.014)
        for side in (-1,1):
            beam((.11,y,6.29),(side*.82,y,5.64),.081,.092,"oak",.013)
    roof_sides(.10,.015,7.14,5.69,1.53,1.68,9,10)
    beam((.10,-.92,7.18),(.10,-.94,7.62),.040,material="iron",bevel=.005)
    cylinder((.10,-.94,7.59),(.10,-.94,7.67),.033)


def standard():
    # Weathered cloth continues past its riveted iron hanging rod in shallow folds.
    benchmark_y = -1.690
    cylinder((-.90,benchmark_y,5.48),(-.02,benchmark_y,5.48),.025)
    for x in (-.88,-.05):
        beam((x,-1.36,5.64),(x,benchmark_y,5.48),.032,material="iron",bevel=.005)
    for stripe,(left,right) in enumerate(zip(np.linspace(-.863,-.068,10),np.linspace(-.863,-.068,10)[1:])):
        for band in range(5):
            def point(x,step):
                t = step/5
                bottom = 3.99+.22*(1-abs((x+.465)/.40)) + .038*sin((x+.05)*31)
                z = (1-t)*5.414+t*bottom
                y = benchmark_y-.011-.068*sin((x+.9)*21+t*.8)*(.42+t*.58)-.073*t
                return (x,y,z)
            patch = [point(left,band+1),point(right,band+1),point(right,band),point(left,band)]
            cloth_tint = .86 + .15*sin(stripe*.74+band*.19)
            SURFACES.add(patch,[(0,1,2,3)],"wool",tint=cloth_tint)


def render_review(filepath):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.render.resolution_x = 780
    scene.render.resolution_y = 780
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = filepath
    scene.world = bpy.data.worlds.new("Neutral skylight")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.33,.39,.48,1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .43
    scene.view_settings.view_transform = "AgX"
    bpy.ops.mesh.primitive_plane_add(size=100)
    neutral = bpy.data.materials.new("Preview terrain")
    neutral.diffuse_color = (.165,.144,.103,1)
    bpy.context.object.data.materials.append(neutral)
    for name, location, energy, size, color in [
        ("Late sun",(0,-9,12),1250,5,(1,.87,.67)),
        ("Cool rim",(6,4,8),880,6,(.68,.80,1)),
    ]:
        lamp = bpy.data.lights.new(name,"AREA")
        lamp.energy = energy
        lamp.size = size
        lamp.color = color
        ob = bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(ob)
        ob.location = location
        ob.rotation_euler = (Vector((0,0,3.6))-ob.location).to_track_quat("-Z","Y").to_euler()
    camera = bpy.data.cameras.new("Oblique")
    ob = bpy.data.objects.new("Oblique",camera)
    scene.collection.objects.link(ob)
    ob.location = (10,-15,8.35)
    ob.rotation_euler = (Vector((0,0,3.63))-ob.location).to_track_quat("-Z","Y").to_euler()
    camera.type = "ORTHO"
    camera.ortho_scale = 8.7
    scene.camera = ob
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp:
        surface, lamps = materials(Path(tmp))
        parent = bpy.data.objects.new("Riverside Watchtower",None)
        bpy.context.collection.objects.link(parent)
        masonry()
        gate_lamp()
        watchroom()
        roof()
        standard()
        frames = [SURFACES.finish("Weathered Watchtower",surface,parent),
                  GLOWS.finish("Lamplight and slits",lamps,parent)]
        for ob in frames:
            ob.select_set(True)
        parent.select_set(True)
        bpy.context.view_layer.objects.active = parent
        bpy.context.view_layer.update()
        bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", use_selection=True,
                                  export_yup=True, export_animations=False,
                                  export_vertex_color="ACTIVE", export_all_vertex_colors=False)
        # Footprint and facing are intentional for the look-dev scene.
        print(f"{OUT.relative_to(ROOT)} • {OUT.stat().st_size:,} bytes • "
              f"{sum(len(ob.data.polygons) for ob in frames):,} polygons • entrance +Z after export")
        if review := environ.get("WATCHTOWER_REVIEW"):
            render_review(review)


if __name__ == "__main__":
    main()
