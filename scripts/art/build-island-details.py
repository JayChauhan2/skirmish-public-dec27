"""Bake regional vegetation and basalt for the island's instanced scenery in Blender."""
import json
import random
from math import cos, sin, tau
from pathlib import Path
import bpy

rng = random.Random(572)
output, vertices, faces, colors = {}, [], [], []


def face(indices, color):
    faces.append(indices)
    colors.append(int(color, 16))


def rings(x, y, profile, n, palette, rough=.09):
    start = len(vertices)
    phase = rng.random() * tau
    for j, (z, r, dx) in enumerate(profile):
        for i in range(n):
            a = phase + i * tau / n
            radius = r * rng.uniform(1 - rough, 1 + rough)
            k = len(vertices)
            vertices.append((x + dx + radius*cos(a), y + radius*sin(a), z + radius*rng.uniform(-rough, rough)))
            if j:
                p = k-1 if i else k+n-1
                face((p-n, k-n, k, p), palette[(j-1) % len(palette)])
    face(tuple(range(start, start+n))[::-1], palette[0])
    face(tuple(range(len(vertices)-n, len(vertices))), palette[-1])


def bake(name):
    mesh = bpy.data.meshes.new(name)
    try:
        mesh.from_pydata(vertices, [], faces)
        assert not mesh.validate()
        mesh.calc_loop_triangles()
        assert 0 < len(mesh.loop_triangles) < 1100
        output[name] = {
            "points": [round(a, 3) for x,y,z in vertices for a in (x,z,-y)],
            "faces": [a for t in mesh.loop_triangles for a in (*t.vertices, colors[t.polygon_index])],
        }
        print(name, len(mesh.loop_triangles))
    finally:
        bpy.data.meshes.remove(mesh)
    vertices.clear()
    faces.clear()
    colors.clear()


for j in range(2):
    dx = -0.46 if j else .48
    h = 2.55 if j else 3.75
    rings(dx, 0, [(h*i/10-.18, .163-.006*i, dx*(i/10)**2) for i in range(11)], 6, ['71462f','a07543'])
    for i in range(15):
        a = i*2.4+j
        length = h*(.46-.013*i)
        for k in range(5):
            t = k/4
            z = h-.25+length*(t*(1.03+i*.057)-1.42*t*t)
            for side in (-1,0,1):
                w = side*(.025+.135*sin(t*3.14))
                vertices.append((2*dx+length*t*cos(a)-w*sin(a), length*t*sin(a)+w*cos(a), z-abs(w)*.65))
            if k:
                for m in (-3,-2):
                    b = len(vertices)+m
                    face((b-3,b,b+1,b-2), ['486734','779039','8fa948'][i//5])
bake('desert')

rings(0,0,[(-.45,.24,0),(4.5,.07,0)],7,['51392b'])
for i in range(6):
    z, r = .68+.58*i, 1.36-.157*i
    rings(0,0,[(z,.45*r,0),(z+.06,r,0),(z+.32,r*.91,0),(z+.41,r*.93,0),(z+1.46,.06,0)],
          13,['183835','235349','accaD5','effaff'],.18)
bake('alpine')

for i in range(8):
    a, d = i*2.4, .48*i**.5
    h = 3.18-.36*i+rng.random()*.66
    rings(d*cos(a),d*sin(a),[(-.78,.76,0),(h*.38,.63,.13),(h*.49,.53,.19),(h-.19,.41,.28),(h,.26,.38)],
          6,['392f35','764239','463d44','735d56'],.24)
bake('volcanic')

for name, palette in [('orchard',['742a28','b73226','e05d32','ff9a47']),('meadow',['365138','588040','89a741','b7c855'])]:
    rings(0,0,[(-.4,.33,0),(1.12,.19,-.16),(2.3,.12,.16)],7,['503424','775039'])
    for i in range(10):
        d = .88 if i < 7 else .37
        x,y,z = d*cos(i*2.4),d*sin(i*2.4),rng.uniform(1.45,2.19)+(i>=7)*.72
        rings(x,y,[(z,.24,0),(z+.43,.77,0),(z+.95,.61,.1),(z+1.28,.23,.1)],8,palette,.21)
    bake(name)

path = Path(__file__).resolve().parents[2]/'src/assets/island-details.json'
path.write_text(json.dumps(output, separators=(',',':'))+'\n')
