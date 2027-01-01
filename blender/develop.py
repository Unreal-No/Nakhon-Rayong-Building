"""ล้างภาพ EXR จาก exterior.py ให้ได้โทนเดียวกับ three.js (หมอกตามระยะ + tone mapping + ค่ารับแสง)
ใช้: python develop.py <เข้า.exr> <ออก.webp|png|jpg> [dusk] [--q 88]"""
import sys, os; sys.path[:0] = [os.environ['PYLIB']] if os.environ.get('PYLIB') else []
import numpy as np, OpenEXR
from PIL import Image
src, out = sys.argv[1:3]; dusk = 'dusk' in sys.argv; q = int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 88
ch = {k: v.pixels for p in OpenEXR.File(src).parts for k, v in p.channels.items()}
c = next(v for k, v in ch.items() if k.endswith('Combined'))[..., :3].astype(np.float32); z = next(v for k, v in ch.items() if k.endswith('Depth.Z')).astype(np.float32)
fog = np.array((.20, .145, .19) if dusk else (.43, .52, .60), np.float32); t = np.clip((z - 70) / 1030, 0, 1); t = t * t * (3 - 2 * t); t[z > 2500] = 0; c = c * (1 - t[..., None]) + fog * t[..., None]
M = lambda *r: np.array(r, np.float32).reshape(3, 3).T  # AgX + คอนทราสต์ สูตรเดียวกับ js/sky.js
c = np.maximum(c * (3.6 if dusk else 2.2), 0) @ M(.6274, .3293, .0433, .0691, .9195, .0113, .0164, .0880, .8956) @ M(.856627153, .095121241, .048251606, .137318973, .761241991, .101439036, .111898213, .076799419, .811302368)
x = np.clip((np.log2(np.maximum(c, 1e-10)) + 12.47393) / 16.5, 0, 1); c = np.maximum(15.5 * x ** 6 - 40.14 * x ** 5 + 31.96 * x ** 4 - 6.868 * x ** 3 + .4298 * x * x + .1191 * x - .00232, 0) ** 1.34; l = (c @ np.array((.2126, .7152, .0722), np.float32))[..., None]; c = l + (c - l) * 1.32
c = np.maximum(c @ M(1.127100582, -.110606643, -.016493939, -.141329763, 1.157823702, -.016493939, -.141329763, -.110606643, 1.251936407), 0) ** 2.2; c = np.clip(c @ M(1.6605, -.5876, -.0728, -.1246, 1.1329, -.0083, -.0182, -.1006, 1.1187), 0, 1)
c = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - .055); Image.fromarray((c * 255 + .5).astype(np.uint8)).save(out, **({} if out.endswith('png') else dict(quality=q, method=6) if out.endswith('webp') else dict(quality=q)))
