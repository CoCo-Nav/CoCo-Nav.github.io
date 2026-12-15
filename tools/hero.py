"""Build the website's quadruped mesh or render a five-second skill sequence.
The geometry utilities reuse the CoCo paper's street_panorama.py routines.
"""

import os, sys, base64, struct
from pathlib import Path
from math import *
from functools import lru_cache
from contextlib import contextmanager
from math import sin, cos, sqrt, atan2, radians, pi, hypot
import json, random, math
import bpy, bmesh
from mathutils import Matrix, Vector, Euler, Quaternion


site = Path(__file__).resolve().parents[1]
VIS = Path(os.getenv("VISUAL_ROOT", site.parent / "assets/visual"))
dest = Path(os.getenv("HERO_DEST", site / "assets/hero"))
dest.mkdir(exist_ok=True, parents=True)
if len(sys.argv) != 2 or sys.argv[1] not in ("mesh", "0", "1", "2", "3"):
    raise SystemExit("Pass mesh or the scene index (0 to 3)")
compact = sys.argv[1] == "mesh"
shot = 0 if compact else int(sys.argv[1])
W = int(os.getenv("WIDE", 1600))
out = dest / ("h" + str(shot))
if not compact:
    out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
rng = random.Random(1772)
pick = rng.choice
rand = rng.uniform
tau = 2 * pi
ivory = "FFF5DD"
white = "FFFEF8"
iron = "263841"
black = "15212C"
brass = "D9A663"
teal = "00947F"
petrol = "0A555E"
ocean = "165C79"
red = "CF3929"
orange = "FB7834"
gold = "F9B62E"
concrete = "D0CBC0"
ochre = "E39E44"
wood = "97552F"
lightwood = "CB8450"
chrome = "BACBD1"
rubber = "18212A"
leaf = "528938"
roof = "BC573B"
ash = "657481"
glass = "345C6E"
cobalt = "366DB8"
pale = "C2D5D7"
blue = "235376"
metal = {iron, chrome, brass, ash}
world = Matrix.Identity(4)
materials = {}
parts = {}
piece = "Base"


def section(name):
    global piece
    piece = name


@contextmanager
def at(x, y, z=0, angle=0, scale=1, rotation=None):
    global world
    prev = world
    T = Matrix.Translation((x, y, z))
    R = (
        rotation.to_4x4()
        if rotation is not None
        else Matrix.Rotation(radians(angle), 4, "Z")
    )
    world = world @ T @ R @ Matrix.Scale(scale, 4)
    try:
        yield
    finally:
        world = prev


def rgb(c):
    def lin(q):
        return q / 12.92 if q < 0.04045 else ((q + 0.055) / 1.055) ** 2.4

    return [lin(int(c[i : i + 2], 16) / 255) for i in (0, 2, 4)] + [1.0]


def material(c):
    if c not in materials:
        m = bpy.data.materials.new(c)
        emit = c.startswith("!")
        color = c.lstrip("!")
        m.diffuse_color = rgb(color)
        m.use_nodes = True
        nodes = m.node_tree.nodes
        bs = nodes.get("Principled BSDF")
        bs.inputs["Base Color"].default_value = rgb(color)
        bs.inputs["Roughness"].default_value = (
            0.23 if color in metal or color == glass else 0.49
        )
        if color in metal:
            bs.inputs["Metallic"].default_value = 0.55
        if color in [glass, petrol, "233A4B", "239EAA", "EDF5F8", "FBBE2E"]:
            bs.inputs["Coat Weight"].default_value = 0.52
        if emit:
            bs.inputs["Emission Color"].default_value = rgb(color)
            bs.inputs["Emission Strength"].default_value = 2.2
        if color in ("505B64", "989C99", "DBC5A6", wood, lightwood):
            noise = nodes.new("ShaderNodeTexNoise")
            noise.inputs["Scale"].default_value = 75.0
            noise.inputs["Detail"].default_value = 3.0
            m.node_tree.links.new(
                nodes.new("ShaderNodeTexCoord").outputs["Object"],
                noise.inputs["Vector"],
            )
            bump = nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.33
            bump.inputs["Distance"].default_value = 0.028
            m.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
            m.node_tree.links.new(bump.outputs["Normal"], bs.inputs["Normal"])
        materials[c] = m
    return materials[c]


def prim(vertices, faces, c, smooth=False):
    V, F = parts.setdefault((piece, c, smooth), ([], []))
    k = len(V)
    V.extend([tuple(world @ Vector(v)) for v in vertices])
    F.extend([tuple(i + k for i in f) for f in faces])


def assemble():
    stores = {c.name: c for c in sc.collection.children}
    for (n, c, s), (V, F) in parts.items():
        if n not in stores:
            col = bpy.data.collections.new(n)
            sc.collection.children.link(col)
            stores[n] = col
        mesh = bpy.data.meshes.new(n)
        mesh.from_pydata(V, [], F)
        mesh.update()
        mesh.materials.append(material(c))
        if s:
            mesh.polygons.foreach_set("use_smooth", [True] * len(F))
        obj = bpy.data.objects.new(n + " " + c, mesh)
        stores[n].objects.link(obj)
    parts.clear()


@lru_cache(None)
def block(w, d, h, b):
    v = [
        (i * w / 2, j * d / 2, k * h / 2)
        for k in (-1, 1)
        for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    ]
    f = [(0, 3, 2, 1), (4, 5, 6, 7)] + [
        (i, (i + 1) % 4, 4 + (i + 1) % 4, i + 4) for i in range(4)
    ]
    if b > 0:
        bm = bmesh.new()
        a = [bm.verts.new(x) for x in v]
        for row in f:
            bm.faces.new([a[i] for i in row])
        bmesh.ops.bevel(
            bm,
            geom=list(bm.verts) + list(bm.edges),
            offset=min(b, 0.49 * min(w, h, d)),
            segments=((2 if compact else 4) if b < 0.012 else (5 if compact else 9)),
            profile=0.5,
            affect="EDGES",
        )
        bm.verts.index_update()
        v = [tuple(a.co) for a in bm.verts]
        f = [tuple(a.index for a in face.verts) for face in bm.faces]
        bm.free()
    return v, f


def box(x, y, z, w, d, h, c, b=0, angles=None):
    if min(w, d, h) <= 0:
        return
    v, f = block(w, d, h, b)
    if angles:
        with at(
            x,
            y,
            z,
            rotation=Euler(tuple(radians(a) for a in angles), "XYZ").to_matrix(),
        ):
            prim(v, f, c)
    else:
        prim(((x + u, y + v1, z + t) for u, v1, t in v), f, c)


@lru_cache(None)
def circ(n):
    return [(cos(i * tau / n), sin(i * tau / n)) for i in range(n)]


def profile(x, y, z, levels, c, n=14, smooth=True):
    # Each ring contains height, horizontal and depth radii and optional forward offset.
    vs = []
    for layer in levels:
        t, a, *rest = layer
        d = rest[0] if rest else a
        shift = rest[1] if len(rest) > 1 else 0
        vs.extend((x + shift + a * u, y + d * v, z + t) for u, v in circ(n))
    faces = [
        (i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
        for i in range(len(levels) - 1)
        for j in range(n)
    ]
    faces.extend([tuple(range(n - 1, -1, -1)), tuple(range(len(vs) - n, len(vs)))])
    prim(vs, faces, c, smooth)


def ell(x, y, z, w, d, h, c, n=14, form=1.0):
    def power(t):
        return (1 if t >= 0 else -1) * abs(t) ** form

    if compact:
        n = min(n, 16)
    levels = []
    for i in range(n // 2 + 1):
        a = (pi - 0.004) * (i / (n // 2) - 0.5)
        levels.append((power(sin(a)) * h, power(cos(a)) * w, power(cos(a)) * d))
    profile(x, y, z, levels, c, n)


def cyl(x, y, z, r, h, c, r2=None, n=16):
    if piece.startswith("CoCo ") or piece == "People / cyclist" or piece == "Crossing":
        n = (min(n, 28) if r > 0.02 else 14) if compact else max(n, 42)
    r2 = r if r2 is None else r2
    profile(x, y, z, [(-h / 2, r), (h / 2, r2)], c, n, False)


def rod(a, b, r, c, r2=None, n=12):
    u = Vector(a)
    v = Vector(b)
    if (v - u).length < 1.0e-5:
        return
    with at(*((u + v) / 2), rotation=(v - u).to_track_quat("Z", "Y").to_matrix()):
        cyl(0, 0, 0, r, (v - u).length, c, r2, n)


def hoop(x, y, z, r, s, c, axis="y", start=0, end=360, n=40, k=8):
    vs = []
    for i in range(n + 1):
        t = radians(start + (end - start) * i / n)
        for u, v in circ(k):
            a, b, h = (r + s * u) * cos(t), (r + s * u) * sin(t), s * v
            vs.append((x + a, y - h, z + b) if axis == "y" else (x + a, y + b, z + h))
    prim(
        vs,
        [
            (j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k)
            for j in range(n)
            for i in range(k)
        ],
        c,
        True,
    )


def word(x, y, z, s, size, c):
    font = bpy.data.curves.new("Lettering", "FONT")
    font.body = s
    font.align_x = "CENTER"
    font.align_y = "CENTER"
    font.size = size
    font.extrude = 0.014 if size > 0.1 else 0.0005
    font.bevel_depth = 0.002 if size > 0.1 else 0.0004
    ob = bpy.data.objects.new(s, font)
    col = bpy.data.collections.get(piece)
    if col is None:
        col = bpy.data.collections.new(piece)
        sc.collection.children.link(col)
    col.objects.link(ob)
    ob.matrix_world = (
        world @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(pi / 2, 4, "X")
    )
    font.materials.append(material(c))


def shader(c):
    mat = material(c)
    nt = mat.node_tree
    return nt.nodes["Principled BSDF"], nt.nodes.new, nt.links.new


def pbr(color, stem, span, wet=0.0, strength=0.8, tint=None):
    bs, new, link = shader(color)
    tex = new("ShaderNodeTexCoord").outputs["Object"]
    mapper = new("ShaderNodeMapping")

    def read(channel):
        n = new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(
            str(VIS / (stem + "_" + channel + ".jpg")), check_existing=True
        )
        if channel != "diff":
            n.image.colorspace_settings.name = "Non-Color"
        link(mapper.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    diffuse = read("diff")
    if tint:
        m = new("ShaderNodeMixRGB")
        m.blend_type = "MULTIPLY"
        m.inputs[0].default_value = 1
        m.inputs[2].default_value = (*tint, 1)
        link(diffuse, m.inputs[1])
        diffuse = m.outputs[0]
    link(diffuse, bs.inputs["Base Color"])
    # Map each face onto its two principal axes, so normal maps on a
    # sidewalk and its vertical curb both have a valid tangent basis.
    for obj in sc.objects:
        if (
            obj.type != "MESH"
            or not obj.data.materials
            or obj.data.materials[0] != material(color)
        ):
            continue
        mesh = obj.data
        uv = mesh.uv_layers.new(name="Metres")
        for face in mesh.polygons:
            normal = face.normal
            k = max(range(3), key=lambda i: abs(normal[i]))
            for idx in face.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[idx].vertex_index].co
                u, v = [(y, z), (x, z), (x, y)][k]
                uv.data[idx].uv = (u / span, v / span)
    link(new("ShaderNodeTexCoord").outputs["UV"], mapper.inputs["Vector"])
    rough = read("rough")
    norm = read("nor_gl")
    fine = new("ShaderNodeNormalMap")
    fine.inputs["Strength"].default_value = 0.911 * strength
    link(norm, fine.inputs["Color"])
    relief = new("ShaderNodeBump")
    relief.inputs["Strength"].default_value = 0.201 * strength
    relief.inputs["Distance"].default_value = 0.069
    link(diffuse, relief.inputs["Height"])
    link(fine.outputs[0], relief.inputs["Normal"])
    link(relief.outputs[0], bs.inputs["Normal"])
    if wet:
        grain = new("ShaderNodeTexNoise")
        grain.inputs["Scale"].default_value = 0.48
        grain.inputs["Detail"].default_value = 6
        grain.inputs["Roughness"].default_value = 0.67
        link(tex, grain.inputs[0])
        mask = new("ShaderNodeValToRGB")
        mask.color_ramp.elements[0].position = 0.406
        mask.color_ramp.elements[1].position = 0.655
        link(grain.outputs[0], mask.inputs[0])
        q = new("ShaderNodeMath")
        q.operation = "MULTIPLY"
        q.inputs[1].default_value = wet
        link(mask.outputs[0], q.inputs[0])
        link(q.outputs[0], bs.inputs["Coat Weight"])
        bs.inputs["Coat Roughness"].default_value = 0.115
        bs.inputs["Coat IOR"].default_value = 1.4
        blend = new("ShaderNodeMixRGB")
        link(q.outputs[0], blend.inputs[0])
        link(rough, blend.inputs[1])
        blend.inputs[2].default_value = (0.204, 0.204, 0.204, 1)
        rough = blend.outputs[0]
    link(rough, bs.inputs["Roughness"])


# CoCo quadruped. Layered housing, machined joints, distinct housings for the depth sensors.
shell = "D6DADA"
al = "959EA6"
armor = "363D44"
steel = "909CA2"
tire = "151719"
jet = "111417"
iron = "25282B"
chrome = "C5CACC"
ink = "121419"
gold = "F4590B"
laser = "!FF4108"
ruby = "!F72F04"
blue = "!C2E1FF"
metal = {steel, al, armor, chrome, iron, "636D76", "484D4F", "434C51"}
fnt = bpy.data.fonts.load(
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
)
mono = bpy.data.fonts.load(
    "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf"
)


def type_(x, y, z, txt, sz, c, ft=fnt, tilt=0):
    with at(x, y, z, 180):
        word(0, 0, 0, txt, sz, c)
    ob = list(bpy.data.collections[piece].objects)[-1]
    ob.data.font = ft
    ob.data.bevel_depth = 0.00004
    ob.data.extrude = 0.00006
    ob.rotation_euler.rotate_axis("Z", tilt)


def hose(points, r, c, d=1):
    cu = bpy.data.curves.new("routed wiring", "CURVE")
    cu.dimensions = "3D"
    cu.resolution_u = 8
    cu.bevel_depth = r
    cu.bevel_resolution = d
    cu.use_fill_caps = True
    spl = cu.splines.new("BEZIER")
    spl.bezier_points.add(len(points) - 1)
    for item, pt in zip(spl.bezier_points, points):
        item.co = world @ Vector(pt)
        item.handle_left_type = "AUTO"
        item.handle_right_type = "AUTO"
    ob = bpy.data.objects.new(piece, cu)
    cu.materials.append(material(c))
    sc.collection.objects.link(ob)


def thread(x, y, z, r, side=1):
    rod((x, y, z), (x, y + 0.002 * side, z), r, al, n=20)
    rod((x, y + 0.002 * side, z), (x, y + 0.0023 * side, z), r * 0.61, ink, n=6)


def arbor(x, y, z, s, r, accent=False, outer=False):
    # stepped motor face, recessed lip and bolt circle
    def slab(a, b, d, c, n=64):
        rod((x, y + a * s, z), (x, y + b * s, z), r * d, c, n=n)

    slab(-0.057, 0.019, 1, jet)
    slab(-0.012, 0.022, 0.975, iron)
    slab(0.022, 0.026, 0.952, armor)
    slab(0.026, 0.029, 0.912, "181C21")
    slab(0.029, 0.033, 0.78, ink)
    slab(0.033, 0.038, 0.725, "636D76")
    slab(0.038, 0.039, 0.684, "1F2327")
    slab(0.039, 0.040, 0.473, armor)
    slab(0.040, 0.041, 0.41, ink)
    slab(0.041, 0.042, 0.37, "3A3F46")
    hoop(x, y + s * 0.038, z, r * 0.703, 0.0014, gold if accent else steel, n=64)
    if outer:
        hoop(x, y + s * 0.039, z, r * 0.52, 0.0012, steel, n=64)
        for k in range(-1, 2):
            box(
                x + k * 0.009,
                y + s * 0.043,
                z,
                0.004,
                0.001,
                0.021,
                gold,
                0.0004,
                (0, 24, 0),
            )
    for j in range(8):
        t = j * pi / 4
        thread(
            x + cos(t) * r * 0.853, y + s * 0.029, z + sin(t) * r * 0.853, 0.048 * r, s
        )
    for j in range(36):
        if j % 3 == 0:
            continue
        t = j * pi / 18
        rod(
            (x + cos(t) * r * 0.985, y, z + sin(t) * r * 0.985),
            (x + cos(t) * r * 0.985, y + s * 0.018, z + sin(t) * r * 0.985),
            0.0018,
            "40484E",
        )


def limb(a, b, s, legid):
    v = Vector(b) - Vector(a)
    ln = v.length
    ang = atan2(-v.x, -v.z)
    with at(*a, rotation=Matrix.Rotation(ang, 3, "Y")):
        if legid == "thigh":
            box(0, 0, -ln * 0.48, 0.117, 0.074, ln * 0.92, jet, 0.026)
            box(0.013, s * 0.02, -ln * 0.46, 0.100, 0.06, ln * 0.84, "454D52", 0.025)
            box(0.022, s * 0.045, -ln * 0.432, 0.077, 0.029, ln * 0.79, shell, 0.012)
            box(-0.011, s * 0.06, -ln * 0.44, 0.007, 0.002, ln * 0.48, chrome, 0.001)
            box(0.025, s * 0.061, -ln * 0.38, 0.009, 0.001, ln * 0.27, ink)
            box(0.025, s * 0.062, -ln * 0.34, 0.004, 0.001, ln * 0.152, gold)
            box(-0.054, s * 0.017, -ln * 0.39, 0.013, 0.026, ln * 0.65, "2F3539", 0.005)
            for j in range(3):
                box(
                    0.019,
                    s * 0.061,
                    -ln * 0.59 - 0.01 * j,
                    0.034,
                    0.002,
                    0.005,
                    iron,
                    0.0008,
                    (0, -18, 0),
                )
            for z in [-ln * 0.25, -ln * 0.76]:
                thread(0.044, s * 0.059, z, 0.004, s)
            hose(
                [
                    (-0.038, 0, 0),
                    (-0.078, s * 0.001, -0.071),
                    (-0.073, s * 0.01, -ln + 0.055),
                    (-0.02, s * 0.02, -ln),
                ],
                0.007,
                tire,
            )
            rod((0.007, 0, -ln * 0.69), (0, 0, -ln), 0.054, iron, 0.036, n=32)
        else:
            rod((0, 0, 0), (-0.004, 0, -ln * 0.92), 0.035, "1A1F23", 0.018, n=40)
            rod(
                (0, 0, -ln * 0.12),
                (-0.002, 0, -ln * 0.58),
                0.034,
                "3C4449",
                0.023,
                n=42,
            )
            rod(
                (-0.002, 0, -ln * 0.58),
                (-0.002, 0, -ln * 0.66),
                0.024,
                iron,
                0.023,
                n=40,
            )
            box(0.004, s * 0.025, -0.109, 0.029, 0.014, 0.139, jet, 0.006)
            box(0.004, s * 0.0325, -0.086, 0.008, 0.001, 0.056, al, 0.0005)
            rod((-0.037, 0, -0.031), (-0.041, 0, -ln * 0.43), 0.012, ink, n=24)
            rod((-0.041, 0, -ln * 0.42), (-0.040, 0, -ln * 0.50), 0.013, steel, n=24)
            rod((-0.040, 0, -ln * 0.50), (-0.019, 0, -ln * 0.84), 0.008, al, n=24)
            for i in range(3):
                box(0.005, s * 0.033, -0.138 + i * 0.009, 0.02, 0.001, 0.0035, gold)
            rod((-0.004, 0, -ln * 0.82), (0, 0, -ln), 0.023, "333639", 0.03, n=28)
            for j in range(5):
                cyl(-0.003, 0, -ln * 0.85 - j * 0.007, 0.026, 0.003, jet, n=48)


root = {}


def dog():
    section("CoCo / body")
    # Dark chassis with a warm silver service shell
    box(-0.025, 0, 0.528, 0.88, 0.30, 0.218, iron, 0.066)
    box(-0.015, 0, 0.456, 0.66, 0.288, 0.137, ink, 0.057)
    box(0.004, 0, 0.567, 0.888, 0.312, 0.162, jet, 0.05)
    box(-0.017, 0, 0.591, 0.89, 0.329, 0.161, shell, 0.057)
    box(0.012, 0, 0.669, 0.665, 0.221, 0.011, armor, 0.005)
    box(0.042, 0, 0.675, 0.597, 0.205, 0.01, shell, 0.005)
    box(0.078, 0, 0.679, 0.33, 0.18, 0.007, al, 0.003)
    # Heat sink array and circuit access
    box(-0.222, 0, 0.68, 0.187, 0.19, 0.018, jet, 0.008)
    for i in range(12):
        box(-0.301 + i * 0.014, 0, 0.69, 0.006, 0.163, 0.008, "626D76", 0.002)
    for s in (-1, 1):
        box(-0.155, s * 0.162, 0.539, 0.094, 0.012, 0.112, iron, 0.005)
        for j in range(7):
            box(
                -0.191 + 0.012 * j,
                s * 0.168,
                0.544,
                0.006,
                0.007,
                0.079,
                ink,
                0.002,
                (0, -12, 0),
            )
        for j in range(12):
            box(
                -0.086 + 0.016 * j,
                s * 0.154,
                0.477,
                0.009,
                0.022,
                0.047,
                armor,
                0.003,
                (0, -18, 0),
            )
        box(0.053, s * 0.164, 0.532, 0.291, 0.005, 0.005, al, 0.001)
        box(-0.061, s * 0.165, 0.586, 0.058, 0.006, 0.012, jet, 0.003)
        for j in range(3):
            box(
                -0.081 + j * 0.02,
                s * 0.1685,
                0.587,
                0.012,
                0.0018,
                0.005,
                laser if j < 2 else armor,
            )
        for i in range(4):
            thread(0.011 + i * 0.097, s * 0.161, 0.611, 0.0042, s)
        for i in range(3):
            box(
                0.262 + 0.019 * i,
                s * 0.165,
                0.582,
                0.0105,
                0.003,
                0.053,
                gold,
                0.0005,
                (0, 30, 0),
            )
        # Shoulder. Equal diagonal pairs in mid-step
        for j in (1, -1):
            a = (0.293 * j, 0.208 * s, 0.492)
            step = s * j
            fx = (
                j * 0.293
                - 0.018
                - (0.098 if s > 0 and j < 0 else 0)
                + float(os.getenv("STEP", 0.095)) * step
            )
            takeoff = 0.068 if step > 0 else 0
            foot = (fx, 0.244 * s, 0.04 + takeoff)
            shin = Vector((fx - a[0], 0, foot[2] - a[2]))
            d = shin.length
            h = (0.258**2 - 0.290**2 + d * d) / (2 * d)
            k = sqrt(0.258**2 - h * h)
            u = shin.normalized()
            offset = Vector((-u.z, 0, u.x))
            knee = Vector((a[0], 0.208 * s, a[2])) + u * h + offset * k
            rod((a[0], 0.10 * s, 0.492), a, 0.098, jet, n=64)
            rod((a[0], 0.146 * s, 0.492), a, 0.093, al, n=64)
            for n in range(5):
                rod(
                    (a[0], s * (0.15 + n * 0.011), 0.492),
                    (a[0], s * (0.154 + n * 0.011), 0.492),
                    0.094,
                    iron,
                    n=64,
                )
            if not compact:
                section("thigh" + str(s) + "/" + str(j))
            limb(a, knee, s, "thigh")
            b = (knee.x, 0.244 * s, knee.z)
            if not compact:
                section("shin" + str(s) + "/" + str(j))
            limb(b, foot, s, "shin")
            if not compact:
                section("CoCo / body")
            arbor(a[0], s * 0.246, a[2], s, 0.086, True, True)
            if not compact:
                section("knee" + str(s) + "/" + str(j))
            arbor(b[0], s * 0.254, b[2], s, 0.045)
            if not compact:
                section("foot" + str(s) + "/" + str(j))
            ell(*foot, 0.052, 0.036, 0.04, tire, 32, 0.74)
            cyl(foot[0], foot[1], foot[2] + 0.023, 0.033, 0.032, iron, 0.026, n=36)
            for r in range(4):
                ell(
                    foot[0] - 0.033 + 0.022 * r,
                    foot[1],
                    foot[2] - 0.026,
                    0.014,
                    0.029,
                    0.013,
                    jet,
                    18,
                    0.62,
                )
            root[str(s) + "/" + str(j)] = (Vector(a), Vector(b), Vector(foot), s, j)
            if not compact:
                section("CoCo / body")
    type_(0.107, 0.1652, 0.577, "CoCo", 0.088, ink)
    type_(0.115, 0.165, 0.544, "C I T Y    /    N A V    0 1", 0.008, ink, mono)
    # Front camera array
    box(0.419, 0, 0.553, 0.186, 0.294, 0.205, armor, 0.06)
    box(0.438, 0, 0.566, 0.186, 0.312, 0.196, shell, 0.057)
    box(0.51, 0, 0.539, 0.076, 0.295, 0.163, jet, 0.037)
    box(0.539, 0, 0.535, 0.031, 0.269, 0.135, "282F34", 0.014)
    box(0.546, 0, 0.546, 0.023, 0.263, 0.097, "0C1016", 0.011)

    def disk(x0, y, z, r, d, c):
        rod((x0, y, z), (x0 + d, y, z), r, c, n=64)

    for s in [-1, 1]:
        y = s * 0.077
        z = 0.549
        for t, r, c in [
            (0, 0.036, "3F484F"),
            (0.003, 0.032, jet),
            (0.005, 0.03, "10191F"),
            (0.008, 0.024, "27343E"),
            (0.009, 0.021, ink),
            (0.010, 0.018, "10191F"),
        ]:
            disk(0.556 + t, y, z, r, 0.003, c)
        ell(0.57, y, z, 0.006, 0.014, 0.014, "071420", 32)
        ell(0.575, y + 0.004, z + 0.005, 0.002, 0.004, 0.003, "7297AB", 22)
        box(0.555, s * 0.075, 0.492, 0.006, 0.069, 0.005, laser, 0.002)
        box(0.556, s * 0.115, 0.492, 0.006, 0.006, 0.005, laser, 0.001)
        box(0.427, s * 0.156, 0.553, 0.119, 0.006, 0.024, ink, 0.003)
        box(0.434, s * 0.16, 0.553, 0.083, 0.002, 0.006, laser, 0.001)
        for j in range(6):
            box(
                0.382 + j * 0.012,
                s * 0.15,
                0.508,
                0.006,
                0.016,
                0.023,
                iron,
                0.002,
                (0, 23, 0),
            )
        for j in range(5):
            box(
                0.26 + j * 0.021,
                s * 0.102,
                0.653,
                0.009,
                0.076,
                0.008,
                jet,
                0.002,
                (20 * s, 0, 0),
            )
    disk(0.558, 0, 0.551, 0.017, 0.004, al)
    disk(0.562, 0, 0.551, 0.014, 0.005, jet)
    disk(0.568, 0, 0.551, 0.008, 0.003, "23415B")
    # rotary LiDAR
    for level, r, h, c in [
        (0.68, 0.087, 0.027, jet),
        (0.694, 0.080, 0.008, al),
        (0.70, 0.08, 0.007, ink),
        (0.712, 0.077, 0.022, "4B555D"),
        (0.73, 0.079, 0.016, jet),
        (0.748, 0.075, 0.028, "10191F"),
        (0.764, 0.076, 0.006, laser),
        (0.77, 0.079, 0.008, iron),
        (0.777, 0.077, 0.007, al),
        (0.781, 0.072, 0.006, chrome),
        (0.785, 0.04, 0.003, armor),
    ]:
        cyl(0.225, 0, level, r, h, c, n=96)
    for i in range(48):
        t = i * pi / 24
        rod(
            (0.225 + 0.079 * cos(t), 0.079 * sin(t), 0.703),
            (0.225 + 0.079 * cos(t), 0.079 * sin(t), 0.724),
            0.002,
            iron,
        )
    # rear end
    box(-0.472, 0, 0.546, 0.035, 0.263, 0.118, jet, 0.017)
    for s in [-1, 1]:
        box(-0.462, s * 0.131, 0.57, 0.052, 0.011, 0.023, ruby, 0.004)
    assemble()
    for c, mat in materials.items():
        bs = mat.node_tree.nodes.get("Principled BSDF")
        bs.inputs["Roughness"].default_value = (
            0.22 if c in ["10191F", "071420"] else (0.27 if c in metal else 0.31)
        )
        if c == shell:
            bs.inputs["Coat Weight"].default_value = 0.48
            bs.inputs["Metallic"].default_value = 0.31
        if c == "10191F" or c == "071420":
            bs.inputs["Coat Weight"].default_value = 1
            bs.inputs["Metallic"].default_value = 0.55
        if c.startswith("!"):
            bs.inputs["Emission Strength"].default_value = 8.0
        if c == "151719":
            bs.inputs["Roughness"].default_value = 0.58


dog()
bpy.context.view_layer.update()
if compact:
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    xyz = bytearray()
    tri = bytearray()
    colors = []
    for ob in sorted(sc.objects, key=lambda x: x.name):
        if ob.type not in ("MESH", "FONT", "CURVE"):
            continue
        obj = ob.evaluated_get(dg)
        mesh = obj.to_mesh()
        if not mesh.materials:
            continue
        color = mesh.materials[0].name
        if color not in colors:
            colors.append(color)
        mesh.calc_loop_triangles()
        off = len(xyz) // 8
        for v in mesh.vertices:
            x, y, z = obj.matrix_world @ v.co
            xyz.extend(
                struct.pack(
                    "<hhhH",
                    round(x * 24576),
                    round(y * 24576),
                    round(z * 24576),
                    colors.index(color),
                )
            )
        for t in mesh.loop_triangles:
            tri.extend(struct.pack("<HHH", *[off + i for i in t.vertices]))
        obj.to_mesh_clear()
    print(len(xyz) // 8, len(tri) // 6, colors)
    assert len(xyz) // 8 < 65536
    mesh = {
        "materials": colors,
        "positions": base64.b64encode(xyz).decode(),
        "indices": base64.b64encode(tri).decode(),
    }
    (dest / "quadruped.js").write_text(
        "window.COCO_MESH = " + json.dumps(mesh, separators=(",", ":")) + ";\n"
    )
    sys.exit(0)

dogSet = list(sc.objects)
sc.world = bpy.data.worlds.new("Night")
sc.world.use_nodes = True
sc.world.node_tree.nodes.get("Background").inputs[0].default_value = (
    0.028,
    0.04,
    0.059,
    1,
)
sc.world.node_tree.nodes.get("Background").inputs[1].default_value = 0.63


def light(pos, energy, c, size, point=(0, 0, 0.35), height=None):
    lamp = bpy.data.lights.new("Studio", "AREA" if point else "POINT")
    ob = bpy.data.objects.new("Light", lamp)
    sc.collection.objects.link(ob)
    ob.location = pos
    lamp.color = c
    if point:
        ob.rotation_euler = (
            (Vector(point) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        )
        lamp.shape = "RECTANGLE" if height else "DISK"
        lamp.size = size
        if height:
            lamp.size_y = height
    else:
        lamp.shadow_soft_size = size
    lamp.energy = energy


library = {}


def meshset(file, pose=None):
    key = (file, pose)
    if key in library:
        return library[key]
    path = VIS / file
    previous = set(sc.objects)
    if file.endswith(".glb"):
        bpy.ops.import_scene.gltf(filepath=str(path))
    else:
        bpy.ops.wm.usd_import(
            filepath=str(path), relative_path=False, apply_unit_conversion_scale=False
        )
    bpy.context.view_layer.update()
    loaded = set(sc.objects) - previous
    rows = []
    for obj in sorted(loaded, key=lambda o: o.name):
        if obj.type != "MESH":
            continue
        if pose is not None and obj.parent.name.split(".")[0] != "P" + str(pose):
            continue
        rows.append((obj.data, obj.matrix_world.copy()))
    bpy.data.batch_remove(ids=loaded)
    assert rows, file
    library[key] = rows
    return rows


def place(meshes, T, label):
    collection = bpy.data.collections.get(label)
    if collection is None:
        collection = bpy.data.collections.new(label)
        sc.collection.children.link(collection)
    for mesh, local in meshes:
        obj = bpy.data.objects.new(label + " / " + mesh.name, mesh)
        collection.objects.link(obj)
        obj.matrix_world = world @ T @ local
    return obj


def transform(x, y, z, a, s):
    if isinstance(s, (int, float)):
        s = (s,) * 3
    return (
        Matrix.Translation((x, y, z))
        @ Matrix.Rotation(radians(a), 4, "Z")
        @ Matrix.Diagonal((*s, 1))
    )


def prop(name, x, y, z=0, a=0, s=1, dim=None):
    kit = (
        "urban-kit/"
        if name
        in [
            "tree-island",
            "tree-island-2",
            "fern",
            "ac-unit",
            "hydrant",
            "bike_rack",
            "streetlamp",
            "market_stall",
        ]
        else "street-kit/"
    )
    if dim is None:
        registry = json.loads((VIS / "street-kit/manifest.json").read_text())
        dim = registry[
            {
                "tree-island": "tree",
                "tree-island-2": "tree2",
                "ac-unit": "ac_unit",
                "streetlamp": "lamp",
            }.get(name, name)
        ]["dimensions"]
    return place(
        meshset(kit + name + ".usdc"),
        transform(x, y, z, a, tuple(i * s for i in dim))
        @ Matrix.Translation((-0.5, -0.5, 0)),
        "City / " + name,
    )


def actor(who, pose, x, y, a, size=1.23, z=0.006, gesture=0):
    obj = place(
        meshset("people/" + who + "-walker.usdc", pose),
        transform(x, y, z, a - 90, size),
        "People / " + who,
    )
    if gesture:
        # Bend the near forearm from the neutral stance around its elbow.
        obj.data = obj.data.copy()
        # Below shoulder height the arm is one connected component. Find it
        # topologically to keep every finger rigid during wrist displacement.
        mesh = obj.data
        adj = {v.index: set() for v in mesh.vertices if v.co.z < 1.2}
        for edge in mesh.edges:
            i, j = edge.vertices
            if i in adj and j in adj:
                adj[i].add(j)
                adj[j].add(i)
        arm = set()
        stack = [max(adj, key=lambda k: gesture * mesh.vertices[k].co.x)]
        while stack:
            idx = stack.pop()
            if idx in arm:
                continue
            arm.add(idx)
            stack.extend(adj[idx] - arm)
        assert len(arm) > 300
        for i in arm:
            point = mesh.vertices[i]
            X, Y, Z = point.co
            weight = min(1.0, max(0.0, (1.194 - Z) / 0.139))
            t = 1.121 if gesture < 0 else 1.139
            angle = weight * (0.83 if gesture < 0 else 0.967)
            dy = Y + 0.052
            dz = Z - t
            point.co.y = dy * cos(angle) + dz * sin(angle) - 0.052
            point.co.z = dz * cos(angle) - dy * sin(angle) + t
        obj.data.update()
    return obj


def vehicle(x, y, a, size=1, van=False):
    model = "delivery-van.glb" if van else "sedan-e30.glb"
    return place(
        meshset(model),
        transform(x, y, 0.013, a, size),
        "Traffic / " + model.split(".")[0],
    )


def rider():
    # Road bike. Pose the cyclist in the bike's local frame. Shoes, pedals and
    # brake levers share anchor coordinates, including the lifted left knee.
    shade = "20252A"
    skin = "DF9C69"
    jersey = "DC441E"
    dark = "681D16"
    for s in [-1, 1]:
        hip = (-0.001, 0.09 * s, 0.967)
        knee = (0.351 + 0.053 * s, s * 0.124, 0.72 + 0.13 * s)
        ankle = (0.02 + s * 0.099, s * 0.127, 0.389 + 0.147 * s)
        rod(hip, knee, 0.104, shade, 0.072, n=24)
        ell(*knee, 0.071, 0.073, 0.077, skin)
        rod(knee, ankle, 0.068, skin, 0.032, n=20)
        a, b, c = ankle
        ell(a + 0.026, b, c - 0.042, 0.127, 0.057, 0.051, white)
        box(a + 0.029, b, c - 0.078, 0.218, 0.104, 0.023, shade, 0.011)
        ell((a + knee[0]) * 0.5, b, (c + knee[2]) * 0.5, 0.067, 0.056, 0.082, skin)
        rod(ankle, Vector(ankle) * 0.61 + Vector(knee) * 0.39, 0.046, white, 0.051)
        rod((a + 0.114, b * 0.3, c - 0.095), (a + 0.114, b, c - 0.095), 0.009, ash)
    ell(0.024, 0, 0.987, 0.146, 0.163, 0.122, shade)
    with at(0.025, 0, 0.99, rotation=Euler((0, radians(37), 0)).to_matrix()):
        profile(
            0,
            0,
            0,
            [
                (0, 0.124, 0.155),
                (0.082, 0.139, 0.177),
                (0.159, 0.119, 0.160),
                (0.31, 0.126, 0.168),
                (0.411, 0.133, 0.193),
                (0.487, 0.106, 0.18),
                (0.511, 0.079, 0.091),
            ],
            jersey,
            28,
        )
        cyl(0, 0, 0.076, 0.162, 0.043, dark)
        box(-0.137, 0, 0.283, 0.154, 0.286, 0.364, "1F2D30", 0.063)
        box(-0.213, 0, 0.277, 0.018, 0.19, 0.035, "A7B3AD", 0.007)
        cyl(0, 0, 0.515, 0.067, 0.179, skin)
    for s in [-1, 1]:
        A = (0.281, 0.185 * s, 1.35)
        B = (0.426, 0.23 * s, 1.143)
        C = (0.637, 0.25 * s, 1.025)
        ell(*A, 0.085, 0.073, 0.08, jersey)
        rod(A, B, 0.078, jersey, 0.056)
        rod(Vector(A) * 0.25 + Vector(B) * 0.75, B, 0.057, dark, 0.054)
        ell(*B, 0.056, 0.054, 0.055, skin)
        rod(B, C, 0.053, skin, 0.034)
        ell(*C, 0.069, 0.045, 0.04, shade)
        rod(C, (0.7, s * 0.237, 0.974), 0.012, iron)
    # Reuse a Rocketbox head and its authored UVs under a vented helmet.
    mesh, _ = meshset("people/m-walker.usdc", 0)[0]
    head = mesh.copy()
    bm = bmesh.new()
    bm.from_mesh(head)
    bmesh.ops.delete(bm, geom=[p for p in bm.verts if p.co.z < 1.449], context="VERTS")
    bm.to_mesh(head)
    bm.free()
    head.update()
    with at(0.395, 0, 1.506):
        place(
            [(head, Matrix.Translation((0, 0, -1.642)))],
            transform(0, 0, 0, 90, 1.0),
            "People / face",
        )
        ell(0.085, 0, 0.031, 0.053, 0.105, 0.033, "193D4D", 28)
        ell(-0.017, 0, 0.126, 0.162, 0.141, 0.091, white, 36)
        for j in range(-3, 4):
            ell(
                -0.006,
                j * 0.035,
                0.211 - j * j * 0.0046,
                0.092,
                0.008,
                0.011,
                shade,
                16,
            )
        for s in [-1, 1]:
            rod((-0.059, 0.111 * s, 0.099), (0.046, 0.068 * s, -0.091), 0.008, shade)
    for u in [-0.439, 0.608]:
        hoop(u, 0, 0.343, 0.295, 0.006, white)
        hoop(u, 0, 0.343, 0.083, 0.009, chrome)
    for z in [0.183, 0.378]:
        rod((-0.443, -0.058, 0.342), (0.061, -0.058, z), 0.007, shade)


def cycle(x, y, angle):
    with at(x, y, 0, angle, 1.02):
        for u in (-0.439, 0.608):
            hoop(u, 0, 0.343, 0.316, 0.033, rubber)
            hoop(u, 0, 0.343, 0.284, 0.013, chrome)
            for i in range(12):
                a = i * tau / 12
                rod(
                    (u, 0, 0.343),
                    (u + 0.286 * cos(a), 0.0, 0.343 + 0.286 * sin(a)),
                    0.0056,
                    chrome,
                    n=6,
                )
            rod((u, -0.08, 0.343), (u, 0.08, 0.343), 0.047, iron)
        frame = "F9801C"
        A = (-0.439, 0, 0.343)
        B = (0.053, 0, 0.278)
        C = (-0.026, 0, 0.848)
        D = (0.543, 0, 0.764)
        E = (0.608, 0, 0.343)
        for a, b in [(A, B), (B, C), (C, A), (B, D), (C, D), (D, E)]:
            rod(a, b, 0.03, frame)
        rod(C, (0, 0, 0.915), 0.02, chrome)
        rod(D, (0.621, 0, 1.018), 0.022, iron)
        rod((0.621, -0.27, 1.018), (0.621, 0.27, 1.018), 0.025, iron)
        ell(0, 0, 0.919, 0.145, 0.067, 0.035, rubber)
        hoop(*B, 0.113, 0.016, black)
        for s in (-1, 1):
            pt = (0.02 + s * 0.099, s * 0.127, 0.389 + 0.147 * s - 0.096)
            rod(B, pt, 0.017, iron)
            box(*pt, 0.141, 0.077, 0.024, black)
        rider()


def traffic(x, y):
    with at(x, y, 0, -24):
        cyl(0, 0, 1.802, 0.074, 3.6, iron)
        cyl(0, 0, 0.181, 0.14, 0.357, ash)
        box(0, 0, 3.112, 0.587, 0.376, 1.507, iron, 0.075)
        box(0, -0.199, 3.112, 0.64, 0.084, 1.548, "F0AC0F", 0.035)
        box(0, -0.253, 3.112, 0.57, 0.082, 1.471, black, 0.036)
        for j in range(3):
            z = 3.59 - 0.478 * j
            rod(
                (0, -0.256, z),
                (0, -0.33, z),
                0.19,
                ("!F91516", "493A22", "!04FF83")[j],
                n=32,
            )
            box(0, -0.358, z + 0.195, 0.436, 0.259, 0.042, iron, 0.017)
        box(0, -0.07, 1.22, 0.161, 0.136, 0.306, gold, 0.041)


bind = {}
for o in dogSet:
    k = o.name.split(".")[0].split(" ")[0]
    bind.setdefault(k if "/" in k else "body", []).append((o, o.matrix_world.copy()))


def trotting(distance, w):
    phase = (distance / 0.474) % 1
    rise = 0.011 * w * (-cos(4 * pi * phase))
    body = Matrix.Translation((0, 0, rise))
    pose = {"body": body}
    for ident, (a, k, f, s, j) in root.items():
        u = (phase + (0.5 if s * j > 0 else 0)) % 1
        toe = Vector((j * 0.293 - 0.02, 0.244 * s, 0.04))
        toe.x += w * (0.1185 - 0.474 * u if u < 0.5 else -0.1185 * cos((u - 0.5) * tau))
        if u > 0.5:
            toe.z += w * 0.082 * sin((u - 0.5) * tau) ** 1.5
        h = body @ a
        delta = Vector((toe.x - h.x, 0, toe.z - h.z))
        d = delta.length
        inner = (0.258**2 - 0.290**2 + d * d) / (2 * d)
        up = delta.normalized()
        joint = h + up * inner + Vector((-up.z, 0, up.x)) * sqrt(0.258**2 - inner**2)
        joint.y = k.y

        def arm(src, p0, q0, dest):
            x = q0 - src
            y = dest - p0
            rot = Matrix.Rotation(atan2(-y.x, -y.z) - atan2(-x.x, -x.z), 4, "Y")
            return Matrix.Translation(p0) @ rot @ Matrix.Translation(-src)

        pose["thigh" + ident] = arm(a, h, k, joint)
        pose["shin" + ident] = arm(k, joint, f, toe)
        pose["knee" + ident] = Matrix.Translation(joint - k)
        pose["foot" + ident] = Matrix.Translation(toe - f)
    return pose


ice = (0.54, 0.72, 1.0)
white = "E6E9EA"
heat = (1, 0.17, 0.03)
section("road")
box(0, 0, -0.04, 160, 160, 0.08, "24272A")
assemble()
section("crosswalk")
for i in range(0, 14):
    box(3.45 + i * 0.76, 0, -0.003, 0.37, 14, 0.0064, "666A6B")
box(-0.05, -2, -0.002, 32, 0.05, 0.005, "666A6B")
assemble()
for c, t in [("24272A", (0.13, 0.20, 0.31)), ("666A6B", (0.86, 1.18, 1.69))]:
    pbr(c, "street-kit/surfaces/worn_asphalt", 3.7, 0.98, 0.51, t)
    bs, new, link = shader(c)
    bs.inputs["Coat Roughness"].default_value = 0.084
    bs.inputs["Coat IOR"].default_value = 1.51
    bs.inputs["Metallic"].default_value = 0.19
# Streetside buildings
section("architecture")
world = Matrix.Rotation(pi, 4, "Z")
windows = ["!ACDBFF", "!B5D0EC", "!9EB1CA", "!4C627A", "!658AA9", "!FFAE55", "!FF7C36"]


def watts(c, p):
    bs = material(c).node_tree.nodes.get("Principled BSDF")
    bs.inputs["Emission Strength"].default_value = p


for col in windows:
    watts(col, rand(0.5, 5))
for col in [
    "!FF5217",
    "!FF8225",
    "!E4F6FF",
    "!FFD9A0",
    "!A8D9FF",
    "!DD2007",
    "!FFC772",
    "!DEEDF3",
]:
    watts(col, rand(5, 23))
for x0, y0, xrange in [(-7, -16, 7), (-6, -29, 8), (-7, -44, 10), (0, -63, 11)]:
    for i in range(-xrange, xrange + 1):
        x = x0 + i * 6
        y = y0 + rand(-1, 1)
        z = rand(9, 34)
        box(x, y - 2, z / 2, 5.9, 4, z, "17202A")
        for j in range(6):
            for l in range(4):
                if rand(0, 1) < 0.48:
                    box(
                        x - 2.2 + l * 1.32,
                        y,
                        1.95 + j * 2.8,
                        0.9,
                        0.1,
                        rand(0.4, 1.9),
                        pick(windows),
                    )
        if rand(0, 1) < 0.2:
            box(x - 2.2, y, 4, 0.04, 0.2, 8, pick(windows))
section("cityscape")
for x0, y0, ang in [(-9.5, -6.8, 0), (-10, -1.85, -90), (5, -7, 0)]:
    with at(x0, y0, 0, ang):
        box(0, 0, 3.6, 10, 4, 7.2, "17202A")
        box(0, 2, 0.08, 10, 3, 0.16, "2B3137")
        for i in range(12):
            x = -4.81 + i * 0.82
            box(x, 2.01, 1.73, 0.76, 0.16, 3, "101C22")
            box(x + 0.4, 2.09, 1.68, 0.062, 0.16, 3, "364047")
            box(
                x,
                2.15,
                rand(0.35, 2.48),
                rand(0.11, 0.6),
                0.08,
                rand(0.2, 1.65),
                pick(windows + ["17202A"] * 3),
            )
            for k in range(4):
                box(
                    x + rand(-0.2, 0.22),
                    2.07,
                    rand(0.55, 2.62),
                    0.056,
                    0.12,
                    rand(0.2, 1.12),
                    pick(windows + ["17202A"] * 3),
                )
            if i % 2 == 0:
                box(x, 2.42, 0.65, 0.032, 0.032, 0.032, "!FF8225")
        for a in [0.3, 2.78, 3.14, 4.62]:
            box(0, 2.1, a, 9.85, 0.2, 0.069, iron)
        for i in range(10):
            box(0.0, 2.09, 2.91 + 0.036 * i, 9.85, 0.23, 0.017, "3A4145")
        for i in range(3):
            box(
                -3.48 + i * 3.7,
                2.3,
                2.8,
                2.44,
                0.24,
                0.046,
                pick(["!A8D9FF", "!E4F6FF", "!FFD9A0"]),
            )
        for k in range(4):
            x = -4.9 + k * 3.33
            box(x, 2.24, 2, 0.39, 0.65, 4, "17212C")
            if k % 2 == 0:
                box(
                    x,
                    2.58,
                    1.74,
                    0.09,
                    0.1,
                    2.74,
                    pick(["!4C627A", "!FF8225", "!E4F6FF"]),
                )
for ix in range(3):
    x = -2.89 - ix * 2.72
    for k in range(6):
        xx = x + rand(-0.2, 0.2)
        yy = -5.2 - k * 3 - 1.83 * ix
        cyl(xx, yy, 1.95, 0.035, 3.9, "35414C")
        cyl(xx, yy, 0.25, 0.097, 0.5, iron)
        col = pick(["!FF8225", "!FFC772", "!A8D9FF", "!E4F6FF"])
        cyl(xx, yy, 3.84, 0.165, 0.13, col)
        if k < 3:
            light(
                (-xx, -yy, 3.6),
                rand(32, 84),
                (1, 0.35, 0.14) if "F" in col[:3] else ice,
                0.4,
                None,
            )
for i in range(11):
    x = -6.68 + i * 0.89
    cyl(x, -3.81, 0.24, 0.031, 0.48, "40464E")
    cyl(x, -3.81, 0.396, 0.032, 0.031, "!FF8225")
# Traffic and distant signal
for a, b in [(-2, -5.62), (-2.7, -14), (1.12, -12.8), (-10, -4.42), (-4.12, -7.71)]:
    with at(a, b, 0, 0):
        box(0, 0, 0.386, 1.5, 3.41, 0.55, "31363B", 0.19)
        box(0, -0.22, 0.783, 1.28, 1.67, 0.63, "12161B", 0.27)
        for s in (-1, 1):
            box(s * 0.493, 1.715, 0.53, 0.264, 0.054, 0.047, "!E4F6FF", 0.018)
            box(s * 0.496, 1.71, 0.594, 0.352, 0.071, 0.025, "!FFD9A0", 0.012)
            ell(s * 0.533, 1.732, 0.535, 0.057, 0.035, 0.057, "!E4F6FF")
            light((-a - s * 0.49, -b - 1.79, 0.57), 5, ice, 0.11, None)
for x, y in [(-3.9, -3.1), (-6.9, -2.9), (-1.8, -8.7), (-5.37, -9.37)]:
    cyl(x, y, 1.55, 0.037, 3.1, iron)
    box(x, y, 2.15, 0.275, 0.24, 0.8, "1C242C", 0.05)
    for i in range(3):
        rod(
            (x, y, 2.39 - i * 0.233),
            (x, y + 0.136, 2.39 - i * 0.233),
            0.085,
            "!DD2007" if i == 0 else "343F4A",
        )
    light((-x, -y - 0.21, 2.4), 9, (1, 0.046, 0.001), 0.15, None)
assemble()

world = Matrix.Identity(4)
lane = "!FE4C06"
guard = "!2BF8E7"
watts(lane, 6)
watts(guard, 3.1)
section("curb")
for j in range(-11, 14):
    x = j * 0.93
    if shot in (1, 2) and abs(x) < 2.3:
        continue
    box(x, 2.55, 0.07, 0.919, 0.21, 0.147, "68747B", 0.021)
    if j % 2:
        cyl(x, 2.54, 0.58, 0.047, 0.9, "25303B")
        cyl(x, 2.54, 0.899, 0.052, 0.055, "!FFD9A0")
        cyl(x, 2.54, 1.033, 0.053, 0.033, iron)
    for k in range(3):
        box(x + (k - 1) * 0.31, 2.227, 0.008, 0.24, 0.067, 0.008, "AE8348")
for i in range(12):
    box(-3.5 + i * 0.80, 4.63, 0.005, 0.46, 5, 0.005, "666A6B")
assemble()


def pathY(x):
    if shot in [0, 3]:
        return -1.30 * math.exp(-(((x - 0.085) / 1.5) ** 2))
    return -0.86


def rail(x):
    return (x, pathY(x), 0.014)


stop = 0.02 if shot == 1 else -0.1 if shot == 2 else 6.5
start = -7.5
section("Guidance")
hose([rail(start + (stop - start) * j / 120) for j in range(121)], 0.015, lane, 3)
for i in range(round((stop - start) / 0.118)):
    x = start + i * 0.118
    for s in [-1, 1]:
        cyl(x, pathY(x) + s * 0.19, 0.012, 0.009, 0.008, lane, n=12)
for x in [-3.6, -1.83, stop if stop < 0.1 else 1.98]:
    u, y, z = rail(x)
    hose(
        [
            (x + 0.121 * cos(j * pi / 20), y + 0.121 * sin(j * pi / 20), 0.018)
            for j in range(41)
        ],
        0.01,
        lane,
    )
if shot in [1, 2]:
    beforeBars = set(sc.objects)
    hose([(stop, -1.50, 0.016), (stop, -0.26, 0.016)], 0.022, "!FF4108")
    redBars = set(sc.objects) - beforeBars
    for i in range(18):
        box(0.12 + i * 0.47, -0.84, 0.011, 0.224, 1.62, 0.01, "666A6B")
if shot == 0:
    for radius, w in [(1.14, 0.012), (1.20, 0.004)]:
        hose(
            [
                (
                    0.24 + radius * cos(t * pi / 36),
                    0.59 + radius * sin(t * pi / 36),
                    0.016,
                )
                for t in range(73)
            ],
            w,
            guard,
        )
    for j in range(52):
        a = j * pi / 26
        cyl(0.24 + 1.245 * cos(a), 0.59 + 1.245 * sin(a), 0.008, 0.012, 0.006, guard)
assemble()
crowd = []
if shot == 0:
    for a in [
        ("f", 0, -0.28, 0.426, 20, 1.035),
        ("m4", 0, 0.31, 1.089, -100, 1.052, 0.006, 1),
        ("f2", 0, 0.95, 0.33, 151, 1.043, 0.006, -1),
    ]:
        person = actor(*a)
        crowd.append((person, person.matrix_world.copy()))
cyclist = []
if shot == 1:
    before = set(sc.objects)
    section("rider")
    cycle(0, 0, 0)
    assemble()
    bpy.context.view_layer.update()
    cyclist = [(ob, ob.matrix_world.copy()) for ob in set(sc.objects) - before]
if shot == 2:
    section("signal")
    with at(1.06, 0.42, 0, -8, 0.564):
        traffic(0, 0)
    watts("!F91516", 13)
    watts("!04FF83", 0.01)
    for i in range(10):
        box(0.385, 0.79 * i - 4, 0.009, 0.11, 0.42, 0.007, "BE8F54")
    assemble()
if shot == 3:
    section("works")
    for x, y, s in [
        (-0.57, -0.04, 1),
        (0.9, 0.12, 0.87),
        (0.3, -0.37, 1),
        (0.62, 1.12, 0.80),
    ]:
        with at(x, y, 0, 21, scale=s):
            box(0, 0, 0.031, 0.37, 0.37, 0.059, iron, 0.024)
            for c, z, r, u, h in [
                (gold, 0.164, 0.16, 0.115, 0.226),
                ("DDDDD9", 0.326, 0.115, 0.09, 0.107),
                (gold, 0.464, 0.090, 0.053, 0.177),
            ]:
                cyl(0, 0, z, r, h, c, u, n=26)
    for x in [-0.6, 0.95]:
        box(x, 0.85, 0.51, 0.077, 0.077, 1, iron)
        box(x, 0.85, 0.049, 0.17, 0.51, 0.086, iron)
        cyl(x, 0.85, 1.04, 0.056, 0.11, "!FF8225")
    for z in [0.475, 0.845]:
        box(0.18, 0.85, z, 1.91, 0.135, 0.234, white, 0.013)
        for i in range(7):
            box(
                -0.62 + i * 0.264,
                0.778,
                z,
                0.126,
                0.017,
                0.251,
                gold,
                0.004,
                (0, 26, 0),
            )
    assemble()
for pos, energy, tint, size, target in [
    ((0.4, -1, 4.1), 200, (0.8, 0.91, 1), 2.4, (0, -0.5, 0.3)),
    ((-1.7, 0.94, 2.42), 147, (1, 0.31, 0.09), 1.55, (-0.2, 0, 0.6)),
    ((3.1, -3.46, 2.6), 130, (0.74, 0.88, 1.0), 2.4, (0, -0.5, 1)),
    ((0.69, 2.8, 1.33), 132, (0.17, 0.56, 1.0), 1.45, (0, -0.76, 1)),
    ((-3, -2, 1.55), 42, (0.92, 0.95, 1), 2.8, (-1, -0.7, 0.6)),
    ((0.46, 4.2, 3.6), 208, (0.67, 0.77, 1), 2.48, (0, 3, 0)),
]:
    light(pos, energy, tint, size, target)
bpy.ops.object.camera_add()
cam = sc.camera = bpy.context.object
cam.data.dof.use_dof = True
cam.data.dof.aperture_fstop = 1.65
cam.data.dof.aperture_blades = 8
sc.render.engine = "CYCLES"
sc.cycles.samples = int(os.getenv("SAMPLES", 12))
sc.cycles.preview_samples = 4
sc.cycles.max_bounces = 6
sc.cycles.sample_clamp_indirect = 4.0
sc.cycles.use_denoising = True
sc.cycles.device = "GPU"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for i, d in enumerate([d for d in prefs.devices if d.type == "OPTIX"]):
    d.use = i == int(os.getenv("GPU", 0))
sc.render.resolution_x = W
sc.render.resolution_y = int(W * 9 / 16)
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = -0.6
sc.use_nodes = True
ct = sc.node_tree
ct.nodes.clear()
l = ct.nodes.new("CompositorNodeRLayers")
gl = ct.nodes.new("CompositorNodeGlare")
gl.glare_type = "FOG_GLOW"
gl.quality = "HIGH"
gl.threshold = 1.4
gl.size = 7
gl.mix = -0.25
comp = ct.nodes.new("CompositorNodeComposite")
ct.links.new(l.outputs["Image"], gl.inputs["Image"])
ct.links.new(gl.outputs["Image"], comp.inputs["Image"])
bpy.context.view_layer.update()
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = "JPEG"
sc.render.image_settings.quality = 95
sc.cycles.max_bounces = 4
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 3
sc.cycles.use_denoising = True
sc.cycles.denoiser = "OPTIX"
sc.view_settings.exposure = -0.81
T = 120


def animate(i):
    v = i / (T - 1)
    if shot in [0, 3]:
        x = -1.61 + 3.27 * v
        speed = 1
    else:
        d = max(0, 1 - 2.5 * v)
        start = max(0, v - 0.71)
        x = (
            -0.68
            - 1.02 * d * d
            + max(0, start - 0.045) * 4.6
            + min(0.045, start) ** 2 * 51.11
        )
        speed = min(1, d * 2 + start * 11.0)
        if shot == 2:
            watts("!F91516", 12 if v < 0.69 else 0.01)
            watts("!04FF83", 0.01 if v < 0.69 else 14.0)
            for bar in redBars:
                bar.hide_render = v >= 0.69
    y = pathY(x)
    heading = atan((pathY(x + 0.1) - pathY(x - 0.1)) / 0.2)
    gait = trotting(x + 0.92, speed)
    robot = transform(x, y, 0.01, degrees(heading), 0.93)
    for key, objects in bind.items():
        for ob, m in objects:
            ob.matrix_world = robot @ gait[key] @ m
    for j, (ob, m) in enumerate(crowd):
        ob.matrix_world = m @ Matrix.Rotation(0.022 * sin(7 * v + 3 * j), 4, "X")
    if cyclist:
        bike = transform(1.006, 4.65 - 9.3 * v, 0.012, -105, 1.055)
        for ob, m in cyclist:
            ob.matrix_world = bike @ m
    center = Vector((0.135 + x * 0.43, -0.35, 0.832))
    eye = Vector((2.12 - 2.42 * v, -4.83, 1.58 + 0.95 * v))
    if shot == 1:
        eye = Vector((-0.15 - 1.57 * v, -5.11, 2.86 - 1.35 * v))
    if shot == 2:
        eye = Vector((-0.46 - 2.78 * v, -4.65, 2.59 - 0.91 * v))
        center.z = 0.98
    if shot == 3:
        eye = Vector((-0.1 + 2.34 * v, -3.85, 3.55 - 2.11 * v))
    cam.data.lens = eye.length * 36 / [6.66, 6.53, 6.45, 6.25][shot]
    cam.data.shift_x = -0.16
    cam.data.shift_y = [-0.021, -0.01, -0.008, -0.03][shot]
    cam.location = eye + center
    cam.rotation_euler = (-eye).to_track_quat("-Z", "Y").to_euler()
    cam.data.dof.focus_distance = eye.length - 0.57
    sc.render.filepath = str((Path(out) / ("%04d.jpg" % i)).resolve())
    bpy.ops.render.render(write_still=True)


if os.getenv("TEST"):
    for i in map(int, os.getenv("TEST").split(",")):
        animate(i)
else:
    for i in range(T):
        animate(i)
