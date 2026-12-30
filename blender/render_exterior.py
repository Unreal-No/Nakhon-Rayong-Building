"""เรนเดอร์ภายนอกด้วย Cycles จากโมเดลเดียวกับเว็บ
ใช้: python render_exterior.py <dump> <ภาพออก.png> <เลขจุดชม> [samples]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector

dump, out, st = sys.argv[1], sys.argv[2], int(sys.argv[3]); spp = int(sys.argv[4]) if len(sys.argv) > 4 else 96
S = reset(spp)

def surface(name, color, rough, metal=0.0, joint=None, grime=0.0, coat=0.0, tone=0.06, bump=0.0, pleat=False):
    k = Nodes(name); g = k.n('NewGeometry'); P = k.n('SeparateXYZ', Vector=g.outputs['Position']).outputs; Nn = k.n('SeparateXYZ', Vector=g.outputs['True Normal']).outputs
    side = k.math('GREATER_THAN', k.math('ABSOLUTE', Nn[0]), 0.7); up = k.math('GREATER_THAN', k.math('ABSOLUTE', Nn[2]), 0.7)
    flat = k.math('SUBTRACT', 1.0, side)
    u = k.math('ADD', k.math('MULTIPLY', P[0], flat), k.math('MULTIPLY', P[1], side)); v = k.math('ADD', k.math('MULTIPLY', P[2], k.math('SUBTRACT', 1.0, up)), k.math('MULTIPLY', P[1], up))
    c = color; height = None
    if joint:
        line = None; cell = []
        for q, w in ((u, joint[0]), (v, joint[1])):
            f = k.math('ABSOLUTE', k.math('SUBTRACT', k.math('FRACT', k.math('SUBTRACT', k.math('DIVIDE', q, w), 0.5)), 0.5)); l = k.math('LESS_THAN', k.math('MULTIPLY', f, w), 0.009)
            line = l if line is None else k.math('MAXIMUM', line, l); cell.append(k.math('FLOOR', k.math('ADD', k.math('DIVIDE', q, w), 0.5)))
        r = k.n('TexWhiteNoise', noise_dimensions='2D', Vector=k.n('CombineXYZ', X=cell[0], Y=cell[1]).outputs[0]).outputs['Value']
        c = k.mix(1.0, c, k.n('CombineColor', Red=(q := k.math('ADD', 1 - tone, k.math('MULTIPLY', r, 2 * tone))), Green=q, Blue=q).outputs[0], 'MULTIPLY')
        c = k.mix(k.math('MULTIPLY', line, 0.72), c, (0.02, 0.02, 0.022, 1)); height = k.math('SUBTRACT', 1.0, line)
    if grime:
        n = k.n('TexNoise', Vector=k.n('CombineXYZ', X=k.math('MULTIPLY', u, 1.6), Y=k.math('MULTIPLY', v, 0.35)).outputs[0], Scale=1.0, Detail=6.0).outputs[0]
        c = k.mix(k.math('MULTIPLY', k.math('MAXIMUM', k.math('SUBTRACT', n, 0.42), 0.0), grime * 3), c, (0.16, 0.14, 0.11, 1))
    if pleat:
        w = k.math('SINE', k.math('ADD', k.math('MULTIPLY', u, 17.0), k.math('MULTIPLY', k.math('SINE', k.math('MULTIPLY', u, 2.3)), 2.0))); height = w; bump = 0.5
        c = k.mix(k.math('MULTIPLY', k.math('ADD', w, 1.0), 0.18), c, (0.02, 0.10, 0.085, 1))
    if bump == 0 and height is None: height = k.n('TexNoise', Vector=g.outputs['Position'], Scale=38.0, Detail=5.0).outputs[0]; bump = 0.05
    b = k.bsdf(c, rough, metal)
    k.set(b, 'Normal', k.n('Bump', Strength=bump or 0.35, Distance=0.02, Height=height).outputs[0])
    if coat: k.set(b, 'Coat Weight', coat); k.set(b, 'Coat Roughness', 0.015); k.set(b, 'Coat IOR', 1.7)
    return k.finish(b)

M = {
    'silver': surface('silver', srgb('#b9bdc2'), 0.34, 0.75, (1.5, 1.0)), 'grey': surface('grey', srgb('#4a5058'), 0.36, 0.55, (1.5, 1.0)),
    'orange': surface('orange', srgb('#c4744c'), 0.38, 0.35, (1.6, 1.1)), 'band': surface('band', srgb('#bcc3ce'), 0.5, 0.3, (2.4, 9)),
    'white': surface('white', srgb('#e6e3da'), 0.8, grime=0.12), 'cream': surface('cream', srgb('#e2dccb'), 0.85, grime=0.3),
    'teal': surface('teal', srgb('#2f8f7d'), 0.75, coat=1.0, pleat=True), 'glass': surface('glass', srgb('#0f1a1c'), 0.3, coat=1.0),
    'frame': surface('frame', srgb('#17191b'), 0.4, 0.5), 'steel': surface('steel', srgb('#b5b9bd'), 0.22, 1.0), 'dark': surface('dark', srgb('#0c0c0d'), 0.9),
    'granite': surface('granite', srgb('#4b4f54'), 0.35, 0, (1.2, 0.36), grime=0.2), 'floor': surface('floor', srgb('#cfcabd'), 0.3), 'roof': surface('roof', srgb('#93958f'), 0.95, grime=0.4),
    'lamp': surface('lamp', srgb('#f4efe2'), 0.5), 'brick': surface('brick', srgb('#a8502f'), 0.85, 0, (0.24, 0.08), grime=0.3), 'picket': surface('picket', srgb('#dcdcd6'), 0.5, 0.1),
    'drapeW': surface('drapeW', srgb('#ececef'), 0.8), 'drapeV': surface('drapeV', srgb('#8f88bd'), 0.8), 'paving': surface('paving', srgb('#a8a398'), 0.85, 0, (4, 4), grime=0.35, tone=0.03),
    'asphalt': surface('asphalt', srgb('#434446'), 0.85, grime=0.3), 'grass': surface('grass', srgb('#5c6b2f'), 1.0, grime=0.5), 'paint': surface('paint', srgb('#dcdcd6'), 0.7), 'concrete': surface('concrete', srgb('#9d9a93'), 0.9, grime=0.35),
    'bark': surface('bark', srgb('#5d4b3a'), 1.0, grime=0.6), 'cable': surface('cable', srgb('#141414'), 0.6), 'hazard': surface('hazard', srgb('#e8591c'), 0.45),
}
def generic(m):
    k = Nodes('g%d' % m['i'])
    if m['png']:
        t = k.n('TexImage', image=bpy.data.images.load(os.path.abspath(m['png'])), Vector=k.n('UVMap').outputs[0])
        if m['i'] == 16: return k.finish(k.bsdf(t.outputs[0], 0.5, Alpha=t.outputs[1]))
        if len(m['pos']) > 5000:  # ใบไม้: โปร่งแสงบางส่วน
            c = k.mix(1.0, k.n('VertexColor', layer_name='col').outputs[0], t.outputs[0], 'MULTIPLY')
            leaf = k.n('MixShader', Fac=0.35); k.t.links.new(k.bsdf(c, 0.55).outputs[0], leaf.inputs[1]); k.t.links.new(k.n('BsdfTranslucent', Color=k.mix(0.4, c, (0.25, 0.42, 0.03, 1))).outputs[0], leaf.inputs[2])
            cut = k.n('MixShader', Fac=k.math('GREATER_THAN', t.outputs[1], 0.45)); k.t.links.new(k.n('BsdfTransparent').outputs[0], cut.inputs[1]); k.t.links.new(leaf.outputs[0], cut.inputs[2]); return k.finish(cut)
        return k.finish(k.bsdf(t.outputs[0], 0.8))
    return k.finish(k.bsdf(k.n('VertexColor', layer_name='col').outputs[0], m['rough']))

meta = load_dump(dump)
for m in meta['meshes']:
    named = m['name'] in M
    mesh_object(m['name'], m['pos'], m['idx'], M[m['name']] if named else generic(m), uv=m['uvs'], col=None if named else m['col'], weld=0.0005 if named else 0)

# แดดและฟ้า ทิศเดียวกับเว็บ
sun = np.array([-46, 74 - 4, 72 + 8], float); az = math.atan2(sun[0], -sun[2]); el = math.atan2(sun[1], math.hypot(sun[0], sun[2]))
w = S.world; w.use_nodes = True; t = w.node_tree; sky = t.nodes.new('ShaderNodeTexSky')
types = [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items]; sky.sky_type = next(x for x in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING') if x in types)
sky.sun_elevation = el; sky.sun_rotation = az; sky.sun_size = math.radians(1.2); sky.sun_intensity = 0.55
t.links.new(sky.outputs[0], t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value = 0.13
s = meta['stations'][st]; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
p, q = Vector(to_bl(s['p'])[0]), Vector(to_bl(s['t'])[0]); cam.location = p; cam.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(42); cam.data.clip_end = 3000
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 0.0
S.render.image_settings.file_format = 'PNG'; S.render.filepath = os.path.abspath(out)
if len(sys.argv) > 5: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[5]), compress=True)
bpy.ops.render.render(write_still=True)
