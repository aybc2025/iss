"""Renders the pictures in inside/ from NASA's model of the station interior, and from the rooms built in tools/rooms/.

Needs: pip install bpy pillow numpy scipy
Model: "International Space Station (ISS) (E) (Internal)" in github.com/nasa/NASA-3D-Resources
       (join the .7z parts, then unpack the .fbx)

  python3 tools/render_inside.py model.fbx work/                every stop (about two hours on four cores)
  python3 tools/render_inside.py model.fbx work/ cupola kibo    only these stops
  python3 tools/render_inside.py model.fbx work/ --rooms        only the simple shape used while moving

A stop can name single pictures: harmony:12 renders only pictures 1 and 2 of it.
Finished pictures are kept in work/, so a stopped run carries on where it was.
The model is in decimetres: +X forward, +Y port, +Z up. The app uses metres: -X forward, +Y up, +Z port.
"""
import math
import os
import sys

import bpy
import bmesh   # comes with bpy, so it has to be second
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image
from scipy import ndimage

from rooms import station

STOPS = {
    'unity-aft': (-18, 33.8, 0), 'unity': (0, 33.8, 0), 'quest': (0, 2, 0), 'crewlock': (0, -26, 1),
    'destiny-aft': (32, 33.8, 0), 'destiny': (58, 32, 0), 'destiny-fwd': (91, 33.8, 0),
    'harmony-aft': (122.5, 33.8, 0), 'harmony': (150.5, 33.8, 0),
    'columbus': (150.5, -4, 0), 'columbus-end': (150.5, -29, 0),
    'kibo': (150.5, 71, 0), 'kibo-mid': (150.5, 100, 0), 'kibo-end': (150.5, 131, 0), 'kibo-store': (150.5, 131.3, 36),
    'tranquility': (0, 98, 0), 'tranquility-gym': (-2, 73, 0), 'cupola': (-1, 98, -25.5),
    'bishop': (0, 124, 0), 'leonardo': (36, 98, 0), 'leonardo-end': (60, 98, 0), 'beam': (-36, 98, 0),
    **station.STOPS,
}
# Pictures where Earth shows through. Any other gap in the model is painted dark.
WINDOWS = {'cupola': [0, 1, 3, 4, 5], 'tranquility': [3], 'kibo': [4], 'kibo-mid': [4], 'dragon': [0, 1, 4, 5], 'soyuz': [0, 4]}
# Direction and up of each picture, in the app's axes and in the order inside.js reads them
FACES = [((-1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 1, 0)), ((0, 1, 0), (0, 0, -1)), ((0, -1, 0), (0, 0, 1)), ((0, 0, 1), (0, 1, 0)), ((0, 0, -1), (0, 1, 0))]
SHUT = ('JLP_Metal_Hatch_Nadir_Closed', 'JPM_Hatch_Nadir_Closed', 'Node3_Int_Metal_Hatch_Port_Closed', 'Node1_Int_Metal_Hatch_Aft_Closed',
        'Node1_Int_Metal_Hatch_Nadir_Closed', 'Node2_Int_Metal_Hatch_Zenith', 'Node2_Int_Metal_Hatch_Zenith_Closed')
COVERS = {'Node1_Int': (0, 33.8, -18.6), 'Node2_Int_Hub.NDR': (150.5, 33.8, 18.5)}   # plates behind the windows of two of those hatches
SIZE, MARGIN, SAMPLES = 2048, 32, 4   # few samples are enough, because the noise is removed with clean colour and shape guides
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'inside')


def shader(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def picture(mat, image, socket):
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = bpy.data.images[image]
    mat.node_tree.links.new(node.outputs[0], shader(mat).inputs[socket])


def panels(mat, colour, seams):
    """Plain fabric-covered panels for Unity, whose wall pictures are missing from the file."""
    nodes, links, bsdf = mat.node_tree.nodes, mat.node_tree.links, shader(mat)

    def calc(op, a, b=None):
        n = nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            elif v is not None:
                links.new(v, n.inputs[i])
        return n.outputs[0]

    def mix(factor, a, b):
        n = nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        links.new(factor, n.inputs[0])
        for i, v in ((6, a), (7, b)):
            if isinstance(v, tuple):
                n.inputs[i].default_value = v
            else:
                links.new(v, n.inputs[i])
        return n.outputs[2]

    place = nodes.new('ShaderNodeTexCoord').outputs['Object']
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = .22, 5
    links.new(place, noise.inputs['Vector'])
    out = mix(noise.outputs[0], (*[c * .86 for c in colour], 1), (*[min(1, c * 1.12) for c in colour], 1))
    if seams:
        split = nodes.new('ShaderNodeSeparateXYZ')
        links.new(place, split.inputs[0])
        line = None
        for axis, step in (('X', 5.2), ('Y', 6.4), ('Z', 6.4)):
            f = calc('ABSOLUTE', calc('SUBTRACT', calc('FRACT', calc('DIVIDE', calc('ADD', split.outputs[axis], 500.37), step)), .5))
            s = calc('LESS_THAN', f, .0065)
            line = s if line is None else calc('MAXIMUM', line, s)
        out = mix(line, out, (.16, .16, .15, 1))
    links.new(out, bsdf.inputs['Base Color'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .25, .3
    links.new(noise.outputs[0], bump.inputs['Height'])
    for link in list(bsdf.inputs['Normal'].links):
        links.remove(link)
    links.new(bump.outputs[0], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = .75


def lamp(scene, at, size, power, turn=(0, 0, 0)):
    light = bpy.data.lights.new('lamp', 'AREA')
    light.size, light.energy, light.color = size, power, (1, .97, .93)
    ob = bpy.data.objects.new('lamp', light)
    ob.location, ob.rotation_euler = at, turn
    ob.visible_camera = ob.visible_glossy = False
    scene.collection.objects.link(ob)


def load(model, work):
    saved = os.path.join(work, 'model.blend')
    if os.path.exists(saved):
        bpy.ops.wm.open_mainfile(filepath=os.path.abspath(saved))
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=os.path.abspath(model))
        for image in bpy.data.images:   # smaller helper maps halve the memory needed
            if image.size[0] >= 2048 and image.colorspace_settings.name == 'Non-Color':
                image.scale(*((1024, 1024) if 'Metallic' in image.name else (2048, 2048)))
                image.pack()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(saved))
    data, scene = bpy.data, bpy.context.scene
    for name, maps in (('Generic_Misc_Details', 'Generic_Misc_Details'), ('Generic_Hub', 'Generic_HubAndMetals')):   # links lost in the file
        picture(data.materials[name], maps + '_Diffuse.png', 'Base Color')
        picture(data.materials[name], maps + '_Metallic.png', 'Metallic')
    panels(data.materials['Node1_Int_Rack'], (.76, .76, .73), True)
    panels(data.materials['Node1_Int_Bulkhead'], (.8, .81, .8), False)
    glass = data.materials['Cupola_Glass'].node_tree
    glass.links.new(glass.nodes.new('ShaderNodeBsdfTransparent').outputs[0], next(n for n in glass.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
    for ob in list(data.objects):   # open the shutters and the hatches people pass through
        if ob.type == 'MESH' and (ob.name.startswith('Cupola_WC_') or ob.name in SHUT):
            data.objects.remove(ob)
    for name, spot in COVERS.items():
        ob = data.objects[name]
        shape, near = bmesh.new(), ob.matrix_world.inverted()
        shape.from_mesh(ob.data)
        size = 4 / ob.matrix_world.median_scale
        bmesh.ops.delete(shape, geom=[f for f in shape.faces if (f.calc_center_median() - near @ Vector(spot)).length < size], context='FACES')
        shape.to_mesh(ob.data)
        shape.free()
    lamp(scene, (150.5, 131.3, 47), 14, 9000)   # rooms whose own lamps are missing or off
    lamp(scene, (0, 117.3, 0), 7, 7000, (math.pi / 2, 0, 0))
    lamp(scene, (-22, 98, 0), 7, 2600, (0, math.pi / 2, 0))
    lamp(scene, (-52, 98, 0), 7, 1600, (0, -math.pi / 2, 0))
    return data, scene


def earthshine(scene):
    """Blue light from below, as from a sunlit Earth."""
    world = scene.world = bpy.data.worlds.new('sky')
    nodes, links = world.node_tree.nodes, world.node_tree.links
    back = nodes.get('Background') or nodes.new('ShaderNodeBackground')
    back.inputs['Color'].default_value = (.62, .78, 1, 1)
    split, ramp = nodes.new('ShaderNodeSeparateXYZ'), nodes.new('ShaderNodeMapRange')
    for i, v in ((1, -.45), (2, -.3), (4, .02)):
        ramp.inputs[i].default_value = v
    links.new(nodes.new('ShaderNodeTexCoord').outputs['Generated'], split.inputs[0])
    links.new(split.outputs[2], ramp.inputs[0])
    links.new(ramp.outputs[0], back.inputs['Strength'])
    if not any(n.type == 'OUTPUT_WORLD' for n in nodes):
        links.new(back.outputs[0], nodes.new('ShaderNodeOutputWorld').inputs[0])
    return ramp.inputs[3]


def render(data, scene, work, names):
    scene.render.engine = 'CYCLES'
    c, r = scene.cycles, scene.render
    c.samples, c.use_adaptive_sampling, c.use_light_tree, c.caustics_reflective, c.caustics_refractive = SAMPLES, False, False, False, False
    c.glossy_bounces, c.transmission_bounces, c.sample_clamp_indirect = 2, 2, 6
    c.use_denoising, c.denoiser, c.denoising_input_passes, c.denoising_prefilter = True, 'OPENIMAGEDENOISE', 'RGB_ALBEDO_NORMAL', 'ACCURATE'
    r.use_persistent_data = r.film_transparent = True
    r.resolution_x = r.resolution_y = SIZE + 2 * MARGIN
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .3
    lens = data.cameras.new('camera')
    lens.clip_start, lens.clip_end, lens.angle = .1, 1e6, 2 * math.atan((SIZE / 2 + MARGIN) / (SIZE / 2))
    camera = scene.camera = data.objects.new('camera', lens)
    scene.collection.objects.link(camera)
    shine = earthshine(scene)
    for name in names:
        name, _, only = name.partition(':')
        shine.default_value = 14 if name == 'cupola' else 2.6
        fast = name in station.STOPS   # these pale rooms need fewer bounces
        c.max_bounces, c.diffuse_bounces, c.denoising_quality = (4, 3, 'BALANCED') if fast else (5, 4, 'HIGH')
        os.makedirs(os.path.join(work, name), exist_ok=True)
        for i, face in enumerate(FACES):
            path = os.path.join(work, name, f'{i}.png')
            if os.path.exists(path) or (only and str(i) not in only):
                continue
            ahead, up = (Vector((-v[0], v[2], v[1])) for v in face)
            pose = Matrix((ahead.cross(up), up, -ahead)).transposed().to_4x4()
            pose.translation = STOPS[name]
            camera.matrix_world = pose
            r.filepath = os.path.abspath(os.path.join(work, name, 'part.png'))
            bpy.ops.render.render(write_still=True)
            Image.open(r.filepath).crop((MARGIN, MARGIN, MARGIN + SIZE, MARGIN + SIZE)).save(path)
            os.remove(r.filepath)
        if all(os.path.exists(os.path.join(work, name, f'{i}.png')) for i in range(6)):
            pack(work, name)


def clean(image, window):
    a = np.array(image.convert('RGBA'))
    alpha = a[..., 3].astype(np.float32) / 255
    solid = a[..., :3] * alpha[..., None] + np.array([9, 10, 12]) * (1 - alpha[..., None])
    if not window:
        return Image.fromarray(solid.astype(np.uint8))
    label, _ = ndimage.label(alpha < .6)
    large = np.bincount(label.ravel()) > 900
    large[0] = False
    glass = ndimage.binary_dilation(large[label], iterations=5)
    alpha = np.clip((np.where(glass, alpha, 1) - .04) / .92, 0, 1)
    colour = np.where(glass[..., None], a[..., :3], solid)
    colour = np.where(alpha[..., None] < .03, np.array([40, 46, 54]), colour)
    return Image.fromarray(np.dstack([colour, alpha * 255]).astype(np.uint8), 'RGBA')


def pack(work, name):
    folder = os.path.join(OUT, name)
    os.makedirs(folder, exist_ok=True)
    strip = Image.new('RGBA', (512 * 6, 512))
    for i in range(6):
        image = clean(Image.open(os.path.join(work, name, f'{i}.png')), i in WINDOWS.get(name, []))
        image.save(os.path.join(folder, f'{i}.webp'), quality=82, method=5)
        strip.paste(image.convert('RGBA').resize((512, 512), Image.LANCZOS), (i * 512, 0))
    strip.save(os.path.join(folder, 'all.webp'), quality=78, method=5)


def simple(data, scene, points, faces, triangles):
    """One mesh with about this many triangles: corners in the app's axes, in steps of 2 mm, and triangles."""
    mesh = data.meshes.new('simple')
    mesh.from_pydata(points.tolist(), [], faces)
    ob = data.objects.new('simple', mesh)
    scene.collection.objects.link(ob)
    ob.modifiers.new('weld', 'WELD').merge_threshold = .12
    ob.modifiers.new('fewer', 'DECIMATE').ratio = min(1, triangles / sum(len(f) - 2 for f in faces))
    mesh = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    mesh.calc_loop_triangles()
    return np.array([(-p.co.x, p.co.z, p.co.y) for p in mesh.vertices]) * 50, np.array([t.vertices for t in mesh.loop_triangles], '<u4')


def rooms(data, scene, shapes):
    """The rooms as one small mesh. File: corner count, index count, positions in steps of 2 mm, indices."""
    shapes, added = shapes
    graph = bpy.context.evaluated_depsgraph_get()
    points, faces, n = [], [], 0
    for ob in data.objects:
        if ob.type != 'MESH' or ob.name in added or 'Patches' in ob.name or 'Wires' in ob.name:
            continue
        mesh = ob.evaluated_get(graph).to_mesh()
        mesh.calc_loop_triangles()
        world = np.array(ob.matrix_world)
        points.append(np.array([v.co for v in mesh.vertices]) @ world[:3, :3].T + world[:3, 3])
        faces.append(np.array([t.vertices for t in mesh.loop_triangles]) + n)
        n += len(mesh.vertices)
    made = [simple(data, scene, np.concatenate(points), np.concatenate(faces).tolist(), 52000)]
    made += [simple(data, scene, *shape, 3200) for shape in shapes]
    starts = np.cumsum([0] + [len(v) for v, _ in made])
    v = np.concatenate([m[0] for m in made])
    t = np.concatenate([m[1] + start for m, start in zip(made, starts)]).astype('<u4')
    head = np.array([len(v), t.size], '<u4').tobytes() + np.round(v).clip(-32767, 32767).astype('<i2').tobytes()
    with open(os.path.join(OUT, 'rooms.bin'), 'wb') as f:
        f.write(head + b'\0' * (-len(head) % 4) + t.tobytes())


if __name__ == '__main__':
    model, work, *names = sys.argv[1:]
    os.makedirs(work, exist_ok=True)
    data, scene = load(model, work)
    own = set(data.objects.keys())
    shapes = station.build(scene)
    built = shapes, set(data.objects.keys()) - own
    if names != ['--rooms']:
        render(data, scene, work, names or STOPS)
    if not names or names == ['--rooms']:
        rooms(data, scene, built)
