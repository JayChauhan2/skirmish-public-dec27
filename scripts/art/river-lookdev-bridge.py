"""Build the original weathered limestone bridge for the isolated river look-dev scene."""

from math import cos, pi, sin, sqrt
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory

import bpy
import bmesh
import numpy as np
from PIL import Image


OUTPUT = Path(__file__).resolve().parents[2] / "output/river-lookdev/assets/bridge.glb"
SPAN = 9.58
HALF = SPAN / 2
ARCHES = ((-1.78, 1.39, 1.10), (1.60, 1.46, 1.15))
SPRING = -0.53
RANDOM = Random(26017)
GEOMETRY = {}


def noise(size, cells, seed):
    """Periodic smooth lattice noise keeps the masonry maps seamless."""
    lattice = np.random.default_rng(seed).random((cells, cells))
    p = np.arange(size) * cells / size
    i = np.floor(p).astype(int)
    t = p - i
    w = t * t * (3 - 2 * t)
    x0, x1 = i[None, :], (i[None, :] + 1) % cells
    y0, y1 = i[:, None], (i[:, None] + 1) % cells
    row0 = lattice[y0, x0] * (1 - w[None, :]) + lattice[y0, x1] * w[None, :]
    row1 = lattice[y1, x0] * (1 - w[None, :]) + lattice[y1, x1] * w[None, :]
    return row0 * (1 - w[:, None]) + row1 * w[:, None]


def images(directory):
    size = 512
    salts = noise(size, 12, 173)
    granular = noise(size, 68, 89)
    layer = noise(size, 7, 146)
    pits = np.maximum(0, 0.43 - noise(size, 44, 189)) ** 1.6
    strata = noise(size, 28, 7)
    age = noise(size, 16, 810) * 0.72 + noise(size, 52, 37) * 0.28
    lichen = np.clip((age - 0.64) * 5.0, 0, 1)
    mottling = (layer - .5) * 42 + (salts - .5) * 29 + (granular - .5) * 24 + (strata - .5) * 11 - pits * 145
    stone = np.asarray([125, 117, 103])[None, None, :] + mottling[:, :, None]
    growth = np.asarray([105, 103, 64])[None, None, :] + (granular[:, :, None] - .5) * 46
    stone = stone * (1 - lichen[:, :, None] * .76) + growth * lichen[:, :, None] * .76
    for name, scale, shift in (
        ("Limestone", (1.12, 1.12, 1.10), (3, 2, 0)),
        ("Worn limestone", (.97, .95, .92), (13, 9, 4)),
        ("Damp limestone", (.74, .78, .76), (0, 0, 1)),
    ):
        color = np.clip(stone * np.asarray(scale) + np.asarray(shift), 0, 255).astype(np.uint8)
        Image.fromarray(color).save(directory / f"{name}.jpg", quality=87, subsampling=0, optimize=True)
    relief = salts * .014 + strata * .011 + granular * .009 - pits * .044 + lichen * .004
    dy = (np.roll(relief, -1, axis=0) - np.roll(relief, 1, axis=0)) * 25
    dx = (np.roll(relief, -1, axis=1) - np.roll(relief, 1, axis=1)) * 25
    normals = np.stack((-dx, dy, np.ones_like(relief)), axis=-1)
    normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
    Image.fromarray(np.clip((normals * .5 + .5) * 255, 0, 255).astype(np.uint8)).save(
        directory / "limestone-normal.png", optimize=True
    )


def materials(directory):
    normal = bpy.data.images.load(str(directory / "limestone-normal.png"))
    normal.colorspace_settings.name = "Non-Color"
    result = {}
    for name, roughness in (("Limestone", .90), ("Worn limestone", .85), ("Damp limestone", .72)):
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        tree = material.node_tree
        shader = tree.nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = roughness
        shader.inputs["Specular IOR Level"].default_value = .23
        albedo = tree.nodes.new("ShaderNodeTexImage")
        albedo.image = bpy.data.images.load(str(directory / f"{name}.jpg"))
        tree.links.new(albedo.outputs["Color"], shader.inputs["Base Color"])
        textures = tree.nodes.new("ShaderNodeTexImage")
        textures.image = normal
        bump = tree.nodes.new("ShaderNodeNormalMap")
        bump.inputs["Strength"].default_value = .66
        tree.links.new(textures.outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
        result[name] = material
    for name, color in (
        ("Dark lime mortar", (.11, .093, .07, 1)),
        ("Moss at stone joints", (.115, .135, .048, 1)),
    ):
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = color
        shader.inputs["Roughness"].default_value = .96
        result[name] = material
    return result


def add(vertices, faces, surface):
    all_vertices, all_faces = GEOMETRY.setdefault(surface, ([], []))
    offset = len(all_vertices)
    all_vertices.extend(vertices)
    all_faces.extend(tuple(offset + vertex for vertex in face) for face in faces)


def rough_quad(x0, x1, z0, z1, chamfer=.045):
    """Chip four corners independently instead of repeating one bevel silhouette."""
    d = min(chamfer, (x1-x0)*.19, (z1-z0)*.19)
    a, b, c, e = (RANDOM.uniform(.45, 1.45)*d for _ in range(4))
    return [
        (x0+a, z0), (x1-b, z0), (x1, z0+b), (x1, z1-c),
        (x1-c, z1), (x0+e, z1), (x0, z1-e), (x0, z0+a),
    ]


def stone(poly, orient, depth, surface, bevel=.045):
    """Extrude and bevel each local stone before batching by its PBR material."""
    if len(poly) < 3 or depth < .01:
        return
    cx = sum(point[0] for point in poly) / len(poly)
    cz = sum(point[1] for point in poly) / len(poly)
    n = len(poly)
    radius = max(max(abs(x-cx), abs(z-cz)) for x,z in poly)
    scale = max(.72, 1 - bevel / max(radius, .025))
    inset = min(depth*.22, bevel)
    # The backs sit inside mortar. Save the bevel for the exposed face.
    rings = ((-depth/2,1),(depth/2-inset,1),(depth/2,scale))
    vertices = [orient(cx+(x-cx)*f, cz+(z-cz)*f,d) for d, f in rings for x,z in poly]
    faces = [tuple(reversed(range(n))), tuple(range(2*n,3*n))]
    for k in range(2):
        for j in range(n):
            a = k*n+j
            b = k*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    add(vertices, faces, surface)


def grade(x):
    return .49 + .65 * max(0, 1 - (x / HALF) ** 2)


def arch_edge(x, outer=False):
    expand = .30 if outer else 0
    return max(
        [SPRING + (rise + expand)*sqrt(1 - ((x-center)/(radius+expand))**2)
         for center, radius, rise in ARCHES if abs(x-center) < radius+expand],
        default=-.82,
    )


def fill_structure():
    samples = sorted(set(np.linspace(-HALF, HALF, 125).tolist()
                         + [c+s*r for c,r,_ in ARCHES for s in (-1,1)]))
    volume = []
    faces = []
    for i,x in enumerate(samples):
        bottom, top = arch_edge(x), grade(x)-.10
        volume.extend(((x,-1.25,bottom),(x,1.25,bottom),(x,1.25,top),(x,-1.25,top)))
        if i:
            faces.extend(((i-1)*4+j, (i-1)*4+(j+1)%4, i*4+(j+1)%4, i*4+j) for j in range(4))
    faces.extend(((3,2,1,0),tuple(range(len(volume)-4,len(volume)))))
    add(volume,faces,"Dark lime mortar")

    for side in (-1,1):
        wall = lambda x,z,d: (x,side*(1.30+d),z)
        for center,radius,rise in ARCHES:
            divisions = 15
            for i in range(divisions):
                a, b = pi*(i+.032)/divisions, pi*(i+.968)/divisions
                step = RANDOM.uniform(.23,.30) + (.11 if i == divisions//2 else 0)
                points = [
                    (center + (radius+rr) * cos(angle), SPRING + (rise+rr) * sin(angle))
                    for angle,rr in ((a,0),(b,0),(b,step),(a,step))
                ]
                surface = "Damp limestone" if min(z for x,z in points)<.04 else RANDOM.choice(("Limestone","Worn limestone"))
                stone(points,wall,RANDOM.uniform(.20,.26),surface,.024)

        # Staggered courses with clipped ends follow the arch and ramp.
        for row in range(8):
            z0 = -.80 + row*.248
            x0 = -HALF + .008
            while x0 < HALF - .02:
                x1 = min(x0+RANDOM.uniform(.35,.85), HALF-.01)
                middle = (x0+x1)/2
                z1 = min(z0+RANDOM.uniform(.208,.236), grade(middle)-.12)
                opening = [arch_edge(x,True) for x in (x0,middle,x1)]
                if z1 - max(z0,max(opening)) > .065:
                    low = max(z0,max(opening))
                    surface = "Damp limestone" if low < .10 else RANDOM.choice(("Limestone","Limestone","Worn limestone"))
                    offset = RANDOM.uniform(-.035,.029)
                    stone(rough_quad(x0,x1,low,z1),lambda x,z,d:(x,side*(1.27+d+offset),z),
                          RANDOM.uniform(.10,.18),surface,.026)
                x0 = x1 + RANDOM.uniform(.018,.029)


def pave():
    for j in range(6):
        cross = (j-2.5)*.421
        x0 = -HALF
        while x0 < HALF:
            x1 = min(x0+RANDOM.uniform(.32,.60),HALF)
            if x1-x0 > .075:
                offset = RANDOM.uniform(-.013,.022)
                floor = lambda x,y,d: (x,y,grade(x)+d+offset)
                paver = rough_quad(x0,x1,cross-.20,cross+.20,.057)
                stone(paver,floor,.16,RANDOM.choice(("Limestone","Worn limestone","Worn limestone")),.031)
            x0 = x1+.024

    for side in (-1,1):
        for i in range(22):
            x0 = -HALF+.10+i*.425
            x1 = min(x0 + RANDOM.uniform(.376,.410),HALF-.13)
            if x1-x0 < .1:
                continue
            missing = (side==1 and i in (1,2)) or (side==-1 and i==19)
            height = RANDOM.uniform(.10,.18) if missing else RANDOM.uniform(.32,.40)
            local = lambda x,z,d:(x,side*(1.282+d),grade(x)+z)
            stone(rough_quad(x0,x1,.01,height),local,.28,"Worn limestone",.042)
            if not missing:
                crown = rough_quad(x0-.009,x1+.011,side*1.282-.148,side*1.282+.148,.046)
                stone(crown,lambda x,y,d:(x,y,grade(x)+height+d),.105,"Limestone",.027)

        for x in (-4.42,4.36):
            local = lambda ax,z,d:(ax,side*(1.28+d),grade(ax)+z)
            stone(rough_quad(x-.16,x+.16,.03,.43),local,.32,"Limestone",.036)


def ruins_and_growth():
    for side in (-1,1):
        for j in range(14):
            x = side * RANDOM.uniform(4.38, 4.95)
            y = RANDOM.uniform(-1.34,1.34)
            h = RANDOM.uniform(.38,.53)
            w, d = RANDOM.uniform(.13,.26),RANDOM.uniform(.22,.37)
            stone(rough_quad(x-w/2,x+w/2,y-d/2,y+d/2,.035),
                  lambda ax,ay,z:(ax,ay,h+z),.15,"Damp limestone",.018)
    for i in range(26):
        x = RANDOM.uniform(-HALF+.2, HALF-.2)
        y = RANDOM.choice((-1,1))*RANDOM.uniform(1.04,1.34)
        depth = RANDOM.uniform(.05,.15)
        z = grade(x)+RANDOM.choice((.082,.11,.145,.16))
        w = RANDOM.uniform(.025,.09)
        verts = [(x+w*cos(t*pi/3),y+depth*sin(t*pi/3),z+RANDOM.uniform(-.025,.035)) for t in range(6)]
        if i % 3 == 0:
            add(verts,[(0,1,2,3,4,5)],"Moss at stone joints")


def make_meshes(materials_by_name):
    for surface,(vertices,faces) in GEOMETRY.items():
        mesh = bpy.data.meshes.new(surface)
        mesh.from_pydata(vertices,[],faces)
        mesh.update()
        topology = bmesh.new()
        topology.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(topology,faces=list(topology.faces))
        topology.to_mesh(mesh)
        topology.free()
        layer = mesh.uv_layers.new(name="Stone projection")
        for face in mesh.polygons:
            axis = max(range(3),key=lambda i:abs(face.normal[i]))
            axes = ((1,2),(0,2),(0,1))[axis]
            for i in face.loop_indices:
                vertex = mesh.vertices[mesh.loops[i].vertex_index].co
                layer.data[i].uv = (vertex[axes[0]]*.63,vertex[axes[1]]*.63)
        bridge = bpy.data.objects.new(surface,mesh)
        bpy.context.collection.objects.link(bridge)
        bridge.data.materials.append(materials_by_name[surface])


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix="river-bridge-maps-") as maps:
        directory = Path(maps)
        images(directory)
        fill_structure()
        pave()
        ruins_and_growth()
        make_meshes(materials(directory))
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT),export_format="GLB",
                                  export_cameras=False,export_lights=False,export_extras=False)
    assert OUTPUT.read_bytes()[:4] == b"glTF"
    assert OUTPUT.stat().st_size < 1_500_000
    print(f"{OUTPUT}: {OUTPUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
