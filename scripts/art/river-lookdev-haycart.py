"""Author a small original timber haycart for the isolated river look-dev scene."""

from math import cos, pi, sin
from pathlib import Path
from random import Random
import json
import struct
from tempfile import TemporaryDirectory

import bpy
import bmesh
import numpy as np
from PIL import Image

OUTPUT = Path(__file__).resolve().parents[2] / "output/river-lookdev/assets/haycart.glb"
RNG = Random(820)
TILE = 144
TILES = {"timber": (0, 0), "iron": (1, 0), "hay": (0, 1), "rope": (1, 1)}


def noise(size, frequency, seed):
    grid = np.random.default_rng(seed).random((frequency, frequency))
    p = np.arange(size) * frequency / size
    a = p.astype(int)
    b = (a + 1) % frequency
    t = p - a
    w = t * t * (3 - 2 * t)
    i0 = grid[a[:, None], a[None, :]] * (1 - w) + grid[a[:, None], b[None, :]] * w
    i1 = grid[b[:, None], a[None, :]] * (1 - w) + grid[b[:, None], b[None, :]] * w
    return i0 * (1 - w[:, None]) + i1 * w[:, None]


def atlas(directory):
    xx, yy = np.meshgrid(np.linspace(0, 1, TILE), np.linspace(0, 1, TILE))
    local = noise(TILE, 6, 56)
    fine = noise(TILE, 33, 13)
    warp = yy + .047 * np.sin(xx * 9.2 + yy * 5.5) + .028 * np.sin(xx * 25 + yy * 10)
    grain = np.sin(warp * 186) * .40 + np.sin(warp * 398) * .18 + local * .42
    knot = np.exp(-((xx - .39)**2 * 21 + (yy - .63)**2 * 76))
    straw = np.sin((yy + xx * .065 + .07 * local) * 248)**5
    patina = (fine - .5) * 29 + (local - .5) * 42
    palettes = {
        "timber": ((117, 89, 58), grain * 26 - knot * 20 + patina * .44, grain * .048),
        "iron": ((71, 62, 51), patina, fine * .022),
        "hay": ((166, 135, 71), straw * 27 + patina * .72, straw * .019 + fine * .010),
        "rope": ((98, 79, 53), np.sin((xx + yy * .34) * 185) * 22 + patina * .39, straw * .012),
    }
    color_map = np.zeros((TILE*2, TILE*2, 3), dtype=np.uint8)
    normal_map = np.zeros_like(color_map)
    for name,(base,shade,rough) in palettes.items():
        x,y = TILES[name]
        rows, columns = slice(y*TILE,(y+1)*TILE), slice(x*TILE,(x+1)*TILE)
        color_map[rows,columns] = np.clip(np.asarray(base) + shade[:,:,None],0,255).astype(np.uint8)
        dx = (np.roll(rough,-1,axis=1) - np.roll(rough,1,axis=1))*12
        dy = (np.roll(rough,-1,axis=0) - np.roll(rough,1,axis=0))*12
        normals = np.stack((-dx,dy,np.ones((TILE,TILE))),axis=-1)
        normals /= np.linalg.norm(normals,axis=-1,keepdims=True)
        normal_map[rows,columns] = np.clip((normals*.5+.5)*255,0,255).astype(np.uint8)
    Image.fromarray(color_map).save(directory / "cart-atlas.jpg",quality=88,subsampling=0,optimize=True)
    Image.fromarray(normal_map).resize((72,72), Image.Resampling.BOX).save(
        directory / "cart-normal.png", optimize=True
    )


def make_material(directory):
    material = bpy.data.materials.new("Weathered timber, straw and dark iron")
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = .89
    shader.inputs["Specular IOR Level"].default_value = .25
    color = nodes.new("ShaderNodeTexImage")
    color.image = bpy.data.images.load(str(directory / "cart-atlas.jpg"))
    links.new(color.outputs["Color"], shader.inputs["Base Color"])
    detail = nodes.new("ShaderNodeTexImage")
    detail.image = bpy.data.images.load(str(directory / "cart-normal.png"))
    detail.image.colorspace_settings.name = "Non-Color"
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = .55
    links.new(detail.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    return material


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.uvs = []

    def append(self, vertices, faces, material, uv_axes=None):
        offset = len(self.vertices)
        self.vertices.extend(vertices)
        tx, ty = TILES[material]
        u0, v0 = tx*.5+.015, (1-ty)*.5+.015
        for face in faces:
            self.faces.append(tuple(offset+i for i in face))
            # Let long timber grain follow the local longest dimension of each surface.
            local = [vertices[i] for i in face]
            sizes = [max(v[axis] for v in local) - min(v[axis] for v in local) for axis in range(3)]
            u,v = uv_axes or sorted(range(3),key=lambda k:sizes[k],reverse=True)[:2]
            base_u,base_v = min(point[u] for point in local),min(point[v] for point in local)
            scale = min(.46/max(.00001,sizes[u]),.46/max(.00001,sizes[v]))
            self.uvs.append([(u0+(point[u]-base_u)*scale,v0+(point[v]-base_v)*scale) for point in local])

    def board(self, center, size, material="timber", angle=0):
        x,y,z = center
        l,w,h = (dimension/2 for dimension in size)
        if material == "hay" and h > .07:
            bevel = min(.046,l*.23,w*.23)
            corners = ((-l+bevel,-w),(l-bevel,-w),(l,-w+bevel),(l,w-bevel),
                       (l-bevel,w),(-l+bevel,w),(-l,w-bevel),(-l,-w+bevel))
        else:
            corners = ((-l,-w),(l,-w),(l,w),(-l,w))
        vertices = [
            (x+a*cos(angle)-b*sin(angle),y+a*sin(angle)+b*cos(angle),z+d)
            for d in (-h,h) for a,b in corners
        ]
        n = len(corners)
        faces = [tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
        for i in range(n):
            j = (i+1)%n
            faces.append((i,j,j+n,i+n))
        self.append(vertices,faces,material)

    def disc(self, radii, material, count=20):
        # The wheel axle is Blender Y, which is −Z after glTF conversion.
        verts = [(r*cos(i*2*pi/count),y,r*sin(i*2*pi/count)) for y,r in radii for i in range(count)]
        faces = []
        for ring in range(len(radii)-1):
            for i in range(count):
                j = (i+1)%count
                faces.append((ring*count+i,ring*count+j,(ring+1)*count+j,(ring+1)*count+i))
        self.append(verts, faces, material)

    def object(self, name, material, location=(0,0,0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        uv = mesh.uv_layers.new(name="Cart atlas")
        for polygon,uv_points in zip(mesh.polygons,self.uvs):
            for i,point in zip(polygon.loop_indices,uv_points):
                uv.data[i].uv = point
        normal = bmesh.new()
        normal.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(normal, faces=list(normal.faces))
        normal.to_mesh(mesh)
        normal.free()
        mesh.update()
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = location
        obj.data.materials.append(material)
        return obj


def cart_body():
    body = Batch()
    for i in range(7):
        body.board((-.08,(i-3)*.177,.675),(1.88,.166,.091))
    for side in (-1,1):
        body.board((-.08,side*.582,.58),(1.98,.12,.14))
        body.board((.89,side*.445,.485),(2.24,.093,.092),angle=-side*.096)
        for i in range(4):
            x = -.85+i*.49
            body.board((x,side*.60,.892),(.097,.104,.50))
            body.board((x,side*.651,.89),(.034,.019,.11),"iron")
        for j in range(2):
            body.board((-.09,side*.624,.798+j*.252),(1.86,.076,.115))
        body.board((.844,side*.522,.895),(.10,.10,.40))
        body.board((-.97,side*.535,.88),(.105,.10,.41))
        body.board((.894,side*.445,.807),(.10,.21,.11))
    for x in (-.93,.86):
        for z in (.805,.998):
            body.board((x,0,z),(.071,1.18,.126))
    for x in (-.76,.65):
        body.board((x,0,.545),(.095,1.31,.110))
    body.board((-.165,0,.486),(.16,1.53,.14),"iron")

    # The bales form one packed, uneven mound with thin wood-colored bindings.
    for i,x in enumerate((-.57,-.05,.48)):
        for j,y in enumerate((-.29,.24)):
            h = RNG.uniform(.30,.42)
            body.board((x,y,.735+h/2),(.53,.49,h),"hay",angle=RNG.uniform(-.10,.12))
    body.board((-.38,-.025,1.103),(.69,.64,.26),"hay",angle=.17)
    body.board((.26,-.065,1.052),(.62,.58,.24),"hay",angle=-.14)
    for x in (-.50,.38):
        body.board((x,-.005,1.234),(.038,.62,.022),"rope")
        for y in (-.333,.319):
            body.board((x,y,1.097),(.034,.027,.275),"rope")
    for i in range(21):
        body.board((RNG.uniform(-.75,.67),RNG.uniform(-.50,.50),RNG.uniform(1.005,1.224)),
                   (RNG.uniform(.05,.14),.013,.012),"hay",angle=RNG.uniform(-pi,pi))
    # Bent ribs and weathered canvas above the load.
    for x,width,material in [(-.81,1.48,"rope"),(-.84,.075,"timber"),(-.18,.056,"timber"),(.62,.074,"timber")]:
        points=[]
        for j in range(13):
            a=j*pi/12
            r=.68 if material=="rope" else .698
            for end in (0,1):
                points.append((x+end*width,r*cos(a),1.14+r*sin(a)))
        faces=[(i,i+2,i+3,i+1) for i in range(0,24,2)]
        body.append(points,faces,material)
        for y in (-.64,.64):
            body.board((x,y,1.06),(.051,.06,.34))
    return body


def make_wheel():
    wheel = Batch()
    wheel.disc([(-.060,.49),(.060,.49),(.060,.454),(-.060,.454),(-.060,.49)],"iron")
    wheel.disc([(-.055,.458),(.055,.458),(.055,.389),(-.055,.389),(-.055,.458)],"timber")
    for i in range(8):
        a = i*2*pi/8
        ca,sa = cos(a),sin(a)
        half = .189
        center = (.264*ca,0,.264*sa)
        corners = [
            (center[0]+u*ca-v*sa,w,center[2]+u*sa+v*ca)
            for w in (-.032,.038) for u,v in ((-half,-.029),(half,-.021),(half,.021),(-half,.029))
        ]
        faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        wheel.append(corners,faces,"timber")
    wheel.disc([(-.113,0),(-.113,.10),(-.062,.131),(.063,.131),(.109,.098),(.109,0)],"timber",12)
    wheel.disc([(-.114,.106),(-.069,.106),(-.069,.09),(-.114,.09),(-.114,.106)],"iron",12)
    return wheel


def roll(object):
    for frame,angle in ((1,0),(13,pi/2),(25,pi),(37,pi*1.5),(49,pi*2)):
        object.rotation_euler.y = angle
        object.keyframe_insert("rotation_euler",index=1,frame=frame)
    animation = object.animation_data
    action = animation.action
    for curve in action.layers[0].strips[0].channelbag(animation.action_slot).fcurves:
        for key in curve.keyframe_points:
            key.interpolation = 'LINEAR'
    track = animation.nla_tracks.new()
    track.name = "Roll"
    clip = track.strips.new("Roll",1,action)
    clip.action_slot = animation.action_slot
    animation.action = None


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_end = 49
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix="haycart-maps-") as temp:
        directory = Path(temp)
        atlas(directory)
        material = make_material(directory)
        root = cart_body().object("Haycart",material)
        near = make_wheel().object("Near wheel",material,(-.165,.718,.49))
        far = bpy.data.objects.new("Far wheel",near.data)
        bpy.context.collection.objects.link(far)
        far.location = (-.165,-.718,.49)
        for mesh in (near,far):
            mesh.parent = root
            roll(mesh)
        bpy.context.scene.frame_set(1)
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT),export_format="GLB",export_animation_mode="NLA_TRACKS",
                                  export_cameras=False,export_lights=False,export_extras=False)
    binary = OUTPUT.read_bytes()
    metadata = json.loads(binary[20:20+struct.unpack_from("<I",binary,12)[0]])
    primitives = [primitive for node in metadata["nodes"] if "mesh" in node
                  for primitive in metadata["meshes"][node["mesh"]]["primitives"]]
    assert len(binary) < 180_000 and len(primitives) == 3
    assert [animation["name"] for animation in metadata["animations"]] == ["Roll"]
    triangles = sum(metadata["accessors"][part["indices"]]["count"]//3 for part in primitives)
    print(f"{OUTPUT}: {len(binary):,} bytes, {len(primitives)} draws, {triangles:,} tris, Roll clip")


if __name__ == "__main__":
    main()
