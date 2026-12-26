"""Author a small chestnut road horse for the isolated river look-dev scene."""

import json
import math
import struct
from pathlib import Path

import bpy
from mathutils import Vector


OUTPUT = Path(__file__).resolve().parents[2] / "output/river-lookdev/assets/horse.glb"
LOOP_FRAMES = 36
COAT = (.55, .32, .20)
DARK = (.22, .15, .12)
MANE = (.17, .108, .082)
BLACK = (.12, .095, .085)
MUZZLE = (.34, .27, .24)
STOCKING = (.66, .59, .47)
ROOT = None
SURFACE = None


class Form:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.colors = []

    def sweep(self, sections, sides, color):
        """Loft elliptical sections against the bent silhouette in the X/Z plane."""
        offset = len(self.vertices)
        for index, center in enumerate(sections):
            before = sections[max(0, index - 1)]
            after = sections[min(len(sections) - 1, index + 1)]
            tangent = Vector((after[0] - before[0], 0, after[2] - before[2])).normalized()
            up = Vector((-tangent.z, 0, tangent.x))
            x, y, z, wide, deep = center
            for side in range(sides):
                angle = math.tau * side / sides
                around, sideways = deep * math.cos(angle), wide * math.sin(angle)
                vertex = (x + up.x * around, y + sideways, z + up.z * around)
                self.vertices.append(vertex)
                tint = color(*vertex) if callable(color) else color
                self.colors.append((*tint, 1))
        for ring in range(len(sections) - 1):
            for side in range(sides):
                a = offset + ring * sides + side
                b = offset + ring * sides + (side + 1) % sides
                self.faces.append((a, a + sides, b + sides, b))
        self.faces.extend((
            tuple(offset + i for i in range(sides)),
            tuple(offset + sides * (len(sections) - 1) + i for i in range(sides - 1, -1, -1)),
        ))

    def finish(self, name, group, pivot=(0, 0, 0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v - p for v, p in zip(point, pivot)) for point in self.vertices], [], self.faces)
        mesh.update()
        colors = mesh.color_attributes.new(name="Coat markings", type='BYTE_COLOR', domain='POINT')
        for item, color in zip(colors.data, self.colors):
            item.color_srgb = color
        for face in mesh.polygons:
            face.use_smooth = True
        object = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(object)
        object.parent = group
        object.data.materials.append(SURFACE)
        return object


def pivot(name, parent=None, location=(0, 0, 0)):
    object = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(object)
    object.parent = parent
    object.location = location
    return object


def torso_markings(x, y, z):
    dorsal = max(0, min(1, (z - 1.06) / .45))
    chest = max(0, min(1, (x + .7) / 1.8)) * .04
    return tuple(base * (1.06 - .23 * dorsal + chest) for base in COAT)


def torso(group):
    form = Form()
    form.sweep([
        (-1.02, 0, 1.19, .055, .068),
        (-.94, 0, 1.12, .191, .204),
        (-.79, 0, 1.10, .284, .279),
        (-.62, 0, 1.063, .320, .294),
        (-.36, 0, 1.024, .319, .284),
        (-.10, 0, 1.026, .328, .310),
        (.16, 0, 1.072, .311, .319),
        (.39, 0, 1.111, .276, .317),
        (.56, 0, 1.159, .216, .237),
        (.66, 0, 1.18, .119, .129),
    ], 14, torso_markings)
    # Saddle blanket, contrasting piping, cinch and rolled leather seat.
    form.sweep([(-.58,0,1.128,.327,.24),(-.53,0,1.116,.353,.27),
                (-.14,0,1.11,.362,.284),(.135,0,1.15,.348,.282)],12,
               lambda x,y,z: (.79,.53,.22) if x<-.57 or x>.12 else (.26,.39,.43))
    form.sweep([(-.52,0,1.39,.211,.104),(-.39,0,1.374,.244,.076),
                (-.09,0,1.386,.231,.068),(.066,0,1.425,.187,.105)],10,DARK)
    form.sweep([(-.11,0,1.065,.372,.37),(-.036,0,1.067,.372,.37)],14,DARK)
    for side in (-1,1):
        form.sweep([(-.13,.374*side,1.08,.018,.05),(-.036,.374*side,1.08,.018,.05)],8,(.91,.68,.32))
    form.finish("Barrel, shoulder and rump", group)


def neck_and_mane(group):
    form = Form()
    form.sweep([
        (.315, 0, 1.11, .152, .222),
        (.44, 0, 1.19, .215, .284),
        (.585, 0, 1.32, .182, .243),
        (.74, 0, 1.445, .149, .207),
        (.885, 0, 1.58, .119, .156),
        (1.005, 0, 1.649, .104, .113),
        (1.055, 0, 1.62, .09, .083),
    ], 12, torso_markings)
    form.sweep([
        (.47, .02, 1.42, .012, .024),
        (.555, .026, 1.514, .067, .043),
        (.678, .032, 1.608, .081, .046),
        (.788, .038, 1.678, .074, .043),
        (.896, .036, 1.735, .068, .044),
        (1.023, .033, 1.714, .044, .032),
    ], 8, MANE)
    for i in range(6):
        x = .546 + i * .065
        z = 1.494 + i * .044
        form.sweep([
            (x, .040, z, .029, .042),
            (x+.018, .096, z-.061, .032, .065),
            (x-.012, .148, z-.125, .025, .041),
            (x-.063, .158, z-.183-(i%2)*.022, .003, .009),
        ], 5, MANE)
    form.finish("Neck and draped mane", group)


def head(group, point):
    form = Form()
    form.sweep([
        (.899, 0, 1.633, .055, .063),
        (1.009, 0, 1.602, .121, .123),
        (1.108, 0, 1.546, .109, .112),
        (1.203, 0, 1.456, .085, .092),
        (1.297, 0, 1.375, .073, .075),
        (1.376, 0, 1.335, .089, .074),
        (1.426, 0, 1.329, .063, .055),
    ], 12, lambda x, y, z: MUZZLE if x > 1.31 else torso_markings(x, y, z))
    for side in (-1, 1):
        s = float(side)
        form.sweep([
            (.985, s*.070, 1.682, .041, .042),
            (.977, s*.093, 1.747, .037, .033),
            (.968, s*.116, 1.801, .024, .021),
            (.948, s*.114, 1.837, .008, .008),
        ], 6, DARK)
        form.sweep([
            (1.079, s*.100, 1.594, .011, .011),
            (1.088, s*.114, 1.589, .018, .016),
            (1.108, s*.108, 1.579, .011, .011),
        ], 6, BLACK)
        form.sweep([
            (1.358, s*.075, 1.366, .006, .009),
            (1.384, s*.084, 1.351, .006, .012),
            (1.406, s*.069, 1.344, .004, .007),
        ], 5, BLACK)
    form.sweep([
        (1.010, .003, 1.704, .034, .025),
        (1.106, .027, 1.655, .035, .024),
        (1.154, .020, 1.618, .010, .009),
    ], 6, MANE)
    form.sweep([(1.232,0,1.44,.101,.097),(1.265,0,1.41,.099,.097)],10,DARK)
    for side in (-1,1):
        form.sweep([(1.006,.104*side,1.68,.016,.014),(1.133,.111*side,1.51,.013,.014),
                    (1.265,.091*side,1.414,.016,.015)],6,DARK)
    form.finish("Head, ears and forelock", group, point)


def tail(group, origin):
    form = Form()
    form.sweep([
        (-.897, 0, 1.249, .070, .058),
        (-1.039, -.018, 1.180, .083, .069),
        (-1.139, -.023, .993, .078, .072),
        (-1.201, -.027, .793, .072, .059),
        (-1.259, -.042, .586, .054, .046),
        (-1.340, -.069, .412, .030, .038),
        (-1.398, -.086, .349, .009, .014),
    ], 9, MANE)
    form.finish("Tail", group, origin)


def leg(group, side, rear):
    y = side * (.174 if rear else .157)
    if rear:
        hip = (-.717, y, 1.13)
        joint = (-.807, y, .503)
        upper = [
            (-.727, y, 1.207, .136, .151),
            (-.705, y, 1.034, .151, .168),
            (-.606, y, .860, .114, .131),
            (-.662, y, .703, .082, .100),
            (-.807, y, .503, .060, .075),
        ]
        lower = [
            (-.803, y, .553, .063, .073),
            (-.809, y, .479, .053, .058),
            (-.775, y, .331, .039, .043),
            (-.747, y, .192, .037, .044),
            (-.718, y, .111, .053, .056),
        ]
        foot_x = -.719
    else:
        hip = (.425, y, 1.155)
        joint = (.403, y, .599)
        upper = [
            (.451, y, 1.257, .117, .142),
            (.432, y, 1.071, .124, .134),
            (.376, y, .878, .092, .095),
            (.386, y, .721, .066, .072),
            (.403, y, .599, .058, .058),
        ]
        lower = [
            (.402, y, .634, .058, .060),
            (.401, y, .562, .054, .057),
            (.408, y, .351, .040, .042),
            (.420, y, .176, .036, .042),
            (.464, y, .107, .052, .063),
        ]
        foot_x = .465
    side_name = "Near" if side > 0 else "Far"
    location = "hind" if rear else "fore"
    upper_node = pivot(f"{side_name} {location} upper pivot", group, hip)
    lower_node = pivot(f"{side_name} {location} fetlock pivot", upper_node, tuple(b - a for a, b in zip(hip, joint)))
    upper_part = Form()
    upper_part.sweep(upper, 9, torso_markings)
    upper_part.finish(f"{side_name} {location} upper", upper_node, hip)
    lower_part = Form()
    lower_part.sweep(lower, 9, lambda x, y, z: STOCKING if rear and side > 0 and z < .20 else DARK)
    lower_part.sweep([
        (foot_x-.014, y, .144, .043, .050),
        (foot_x+.002, y, .089, .055, .067),
        (foot_x+.022, y, .025, .060, .072),
        (foot_x+.024, y, .012, .056, .068),
    ], 9, BLACK)
    lower_part.finish(f"{side_name} {location} lower", lower_node, joint)
    return upper_node, lower_node


def archive_track(object):
    animation = object.animation_data
    action = animation.action
    slot = animation.action_slot
    track = animation.nla_tracks.new()
    track.name = "Walk"
    clip = track.strips.new("Walk", 1, action)
    clip.action_slot = slot
    animation.action = None


def walk_cycle(body, head_node, tail_node, legs):
    animated = [body, head_node, tail_node]
    for _, _, upper, lower in legs:
        animated.extend((upper, lower))
    for i in range(LOOP_FRAMES + 1):
        frame = i + 1
        t = i / LOOP_FRAMES
        body.location.z = .021 * (1 - math.cos(t * math.tau * 2))
        body.keyframe_insert("location", index=2, frame=frame)
        head_node.rotation_euler.y = .038 * math.sin(math.tau * 2 * t + .6)
        head_node.keyframe_insert("rotation_euler", index=1, frame=frame)
        tail_node.rotation_euler.x = .095 * math.sin(math.tau * t)
        tail_node.keyframe_insert("rotation_euler", index=0, frame=frame)
        for side, rear, upper, lower in legs:
            # Four beats: near hind, near fore, far hind, far fore.
            offset = (0 if side > 0 else .5) + (0 if rear else .25)
            p = (t - offset) % 1.0
            if p < .63:
                bend = 0
                swing = -.245 + .49 * (p / .63)
            else:
                airborne = (p - .63) / .37
                bend = math.sin(airborne * math.pi)
                swing = .245 * math.cos(airborne * math.pi)
            upper.rotation_euler.y = swing * (.85 if rear else 1)
            lower.rotation_euler.y = (.51 if rear else .64) * bend
            upper.keyframe_insert("rotation_euler", index=1, frame=frame)
            lower.keyframe_insert("rotation_euler", index=1, frame=frame)
    for object in animated:
        archive_track(object)


def validate_file():
    glb = OUTPUT.read_bytes()
    assert glb[:4] == b"glTF"
    size = struct.unpack_from("<I", glb, 12)[0]
    data = json.loads(glb[20:20+size])
    meshes = [primitive for mesh in data["meshes"] for primitive in mesh["primitives"]]
    triangles = sum(data["accessors"][mesh["indices"]]["count"] for mesh in meshes)//3
    assert len(glb) <= 150_000
    assert triangles <= 3000
    assert all("COLOR_0" in mesh["attributes"] for mesh in meshes)
    assert [clip["name"] for clip in data["animations"]] == ["Walk"]
    print(f"{OUTPUT}: {len(glb):,} bytes, {triangles:,} triangles, {len(meshes)} drawables, Walk")


def main():
    global ROOT, SURFACE
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_end = LOOP_FRAMES + 1
    SURFACE = bpy.data.materials.new("Horse coat and markings")
    surface = SURFACE.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Roughness"].default_value = .88
    surface.inputs["Specular IOR Level"].default_value = .27
    ROOT = pivot("Horse")
    body = pivot("Body", ROOT)
    torso(body)
    neck_and_mane(body)
    head_point = (.985, 0, 1.61)
    head_node = pivot("Poll", body, head_point)
    head(head_node, head_point)
    tail_point = (-.92, 0, 1.235)
    tail_node = pivot("Tail root", body, tail_point)
    tail(tail_node, tail_point)
    legs = [(side, rear, *leg(body, side, rear)) for side in (-1, 1) for rear in (True, False)]
    walk_cycle(body, head_node, tail_node, legs)
    bpy.context.scene.frame_set(1)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT), export_format="GLB", export_cameras=False, export_lights=False,
        export_extras=False, export_animation_mode="NLA_TRACKS", export_vertex_color="ACTIVE",
    )
    validate_file()


if __name__ == "__main__":
    main()
