#!/usr/bin/env python3
"""
✨ Living ASCII Face Portrait Generator for Sundrii (Suha)
Generates high-resolution facial ASCII portrait data from assets/sundrii_face.jpg
"""

from __future__ import annotations
import os, json, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_PATH = os.path.join(BASE_DIR, 'assets', 'sundrii_face.jpg')
OUT_JS = os.path.join(BASE_DIR, 'portrait-data.js')
PREV_PNG = os.path.join(BASE_DIR, 'assets', 'ascii_v2_preview.png')

COLS = 150
ROWS = 100

if not os.path.exists(IMG_PATH):
    raise FileNotFoundError(f"Source image not found: {IMG_PATH}")

img = Image.open(IMG_PATH).convert('RGB')
W, H = img.size # 500, 600
CW = W / COLS
CH = H / ROWS

gray = img.convert('L')
smooth = gray.filter(ImageFilter.GaussianBlur(radius=1.3))

raw_arr = np.array(gray, dtype=float)
sm_arr = np.array(smooth, dtype=float)
rgb_arr = np.array(img, dtype=float)

r_ch, g_ch, b_ch = rgb_arr[:,:,0], rgb_arr[:,:,1], rgb_arr[:,:,2]
lum = 0.299 * r_ch + 0.587 * g_ch + 0.114 * b_ch

R_HAIR  = 1
R_FACE  = 2
R_EYE_L = 3
R_EYE_R = 4
R_BINDI = 5
R_HAND  = 6
R_BODY  = 7

FACE_CX, FACE_CY = 265.0, 245.0
EYE_L = {'cx': 235.0, 'cy': 222.0, 'rx': 13.0, 'ry': 7.5, 'tilt': 0.02}
EYE_R = {'cx': 295.0, 'cy': 222.0, 'rx': 13.0, 'ry': 7.5, 'tilt': 0.02}

def eye_local_coords(x: float, y: float, eye: dict) -> tuple[float, float, float] | None:
    dx = x - eye['cx']
    dy = y - eye['cy']
    ct, st = math.cos(eye['tilt']), math.sin(eye['tilt'])
    rx_p = dx * ct + dy * st
    ry_p = -dx * st + dy * ct
    u = rx_p / eye['rx']
    v = ry_p / eye['ry']
    if abs(u) >= 1.0:
        return None
    max_v = (1.0 - u * u) ** 0.70
    if abs(v) <= max_v:
        return (u, v / (max_v + 1e-6), max_v)
    return None

RAMP = " .,:;-~=+*!?#%@08&$"
cells = []

prev = Image.new('RGB', (W * 2, H * 2), (0, 0, 0))
pdraw = ImageDraw.Draw(prev)
try:
    font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', int(H * 2 / ROWS * 1.05))
except Exception:
    font = ImageFont.load_default()

sx_p, sy_p = (W * 2) / COLS, (H * 2) / ROWS
region_counts = {1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0}

for r in range(ROWS):
    y0 = int(r * CH)
    y1 = max(y0 + 1, int((r + 1) * CH))
    cy = (r + 0.5) * CH

    for c in range(COLS):
        x0 = int(c * CW)
        x1 = max(x0 + 1, int((c + 1) * CW))
        cx = (c + 0.5) * CW

        val_sm = sm_arr[y0:y1, x0:x1].mean()
        val_raw = raw_arr[y0:y1, x0:x1].mean()
        val_p90 = np.percentile(raw_arr[y0:y1, x0:x1], 90)
        raw_v = 0.50 * val_sm + 0.35 * val_raw + 0.15 * val_p90

        dist_from_subject = 0.0
        if cx < 110: dist_from_subject += (110 - cx) / 100.0
        if cx > 430: dist_from_subject += (cx - 430) / 100.0
        if cy < 70:  dist_from_subject += (70 - cy) / 70.0

        if dist_from_subject > 0.45:
            continue

        el = eye_local_coords(cx, cy, EYE_L)
        er = eye_local_coords(cx, cy, EYE_R)

        in_hair = (cx >= 120 and cx <= 400 and cy >= 70 and cy <= 420 and val_sm < 65) or \
                  (cx >= 140 and cx <= 220 and cy >= 180 and cy <= 450 and val_sm < 60)

        in_face = (cx >= 200 and cx <= 325 and cy >= 180 and cy <= 340 and not in_hair)

        region = R_BODY
        extra = {}

        if el is not None:
            region = R_EYE_L
            extra = {'u': round(el[0], 3), 'v': round(el[1], 3), 'mv': round(el[2], 3)}
        elif er is not None:
            region = R_EYE_R
            extra = {'u': round(er[0], 3), 'v': round(er[1], 3), 'mv': round(er[2], 3)}
        elif in_hair:
            region = R_HAIR
        elif in_face:
            region = R_FACE
        else:
            region = R_BODY

        if region == R_HAIR:
            v = min(255.0, 48.0 + (raw_v / 65.0) * 92.0)
            threshold = 12.0
        elif region in (R_EYE_L, R_EYE_R):
            v = min(255.0, max(0.0, raw_v * 1.35))
            threshold = -1.0
        elif region == R_FACE:
            v = min(255.0, max(30.0, (raw_v - 15.0) * 1.45))
            threshold = 15.0
        else:
            v = min(245.0, raw_v * 1.15)
            threshold = 15.0

        if v < threshold:
            continue

        hw = 0.0
        hs = 0
        hz = 0
        if region == R_HAIR:
            dist_down = max(0.0, (cy - 70.0) / 320.0)
            dist_sides = max(0.0, abs(cx - 265.0) / 135.0)
            hw = max(0.12, min(0.95, 0.45 * dist_down + 0.55 * dist_sides))

            if cy < 130:
                hz = 0
                hs = int((cx - 120) / 25) % 6
            elif cx < 265:
                hz = 1
                wave_shift = math.sin(cy * 0.02) * 18.0
                hs = int(((cx + wave_shift) - 120) / 20.0) % 8
            else:
                hz = 2
                hs = int((cy - 180) / 20) % 6

            is_edge = 1 if (cx < 145 or cx > 380 or cy > 400) and raw_v < 55 else 0
            extra['edge'] = is_edge

        idx = 0 if v < 12 else min(len(RAMP) - 1, max(1, int((v / 255.0) ** 0.86 * (len(RAMP) - 1))))
        lum_val = int(min(255, 0 if v < 12 else (45 + v * 0.82)))

        if region in (R_EYE_L, R_EYE_R):
            u_int = int(round(extra['u'] * 100))
            v_int = int(round(extra['v'] * 100))
        else:
            u_int = extra.get('edge', 0)
            v_int = 0

        cells.append([c, r, idx, lum_val, region, int(round(hw * 100)), hs, hz, u_int, v_int])
        region_counts[region] += 1

        if idx > 0:
            pdraw.text((c * sx_p, r * sy_p), RAMP[idx], fill=(lum_val, lum_val, lum_val), font=font)

prev.save(PREV_PNG)

payload = {
    'cols': COLS,
    'rows': ROWS,
    'srcW': W,
    'srcH': H,
    'ramp': RAMP,
    'faceCenter': [FACE_CX / W, FACE_CY / H],
    'eyes': {
        'left': {'cx': EYE_L['cx'] / W, 'cy': EYE_L['cy'] / H, 'rx': EYE_L['rx'] / W, 'ry': EYE_L['ry'] / H},
        'right': {'cx': EYE_R['cx'] / W, 'cy': EYE_R['cy'] / H, 'rx': EYE_R['rx'] / W, 'ry': EYE_R['ry'] / H},
    },
    'cells': cells
}

with open(OUT_JS, 'w') as f:
    f.write('// Auto-generated Living ASCII Portrait for Sundrii (New Photo)\n')
    f.write('window.PORTRAIT_DATA = ')
    json.dump(payload, f, separators=(',', ':'))
    f.write(';\n')

print(f"Generated {len(cells)} cells into {OUT_JS}")
print(f"Region counts: {region_counts}")
print(f"Preview saved to {PREV_PNG}")
