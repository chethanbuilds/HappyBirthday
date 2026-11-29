import pygame, random, sys, os, math, json
import numpy as np

W, H = 1000, 750
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FONTS = [
    "GreatVibes-Regular.ttf",
    "PinyonScript-Regular.ttf",
    "HerrVonMuellerhoff-Regular.ttf",
    "MrsSaintDelafield-Regular.ttf",
    "MonsieurLaDoulaise-Regular.ttf",
    "MrDeHaviland-Regular.ttf"
]
SPEED = 20

pygame.init()
screen = pygame.display.set_mode((W, H))
clock = pygame.time.Clock()

available = [os.path.join(BASE_DIR, f) for f in FONTS if os.path.exists(os.path.join(BASE_DIR, f))]
if not available:
    for name in ("Apple Chancery", "Brush Script MT", "Segoe Script", "sans"):
        font_path = pygame.font.match_font(name)
        if font_path:
            available = [font_path]
            break
    if not available:
        available = [None]


def thin(a):  # Zhang-Suen morphological thinning
    a = a.copy()
    changed = True
    while changed:
        changed = False
        for step in (0, 1):
            P2, P3, P4, P5 = a[:-2, 1:-1], a[:-2, 2:], a[1:-1, 2:], a[2:, 2:]
            P6, P7, P8, P9 = a[2:, 1:-1], a[2:, :-2], a[1:-1, :-2], a[:-2, :-2]
            c = a[1:-1, 1:-1]
            nb = [P2, P3, P4, P5, P6, P7, P8, P9]
            B = sum(n.astype(np.int16) for n in nb)
            seq = nb + [P2]
            A = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.int16) for i in range(8))
            if step == 0:
                m = (P2 * P4 * P6 == 0) & (P4 * P6 * P8 == 0)
            else:
                m = (P2 * P4 * P8 == 0) & (P2 * P6 * P8 == 0)
            rm = (c == 1) & (B >= 2) & (B <= 6) & (A == 1) & m
            if rm.any():
                a[1:-1, 1:-1][rm] = 0
                changed = True
    return a


def build(font_path):
    fnt1 = (pygame.font.Font(font_path, 105) if font_path else pygame.font.SysFont(None, 105))
    fnt2 = (pygame.font.Font(font_path, 80) if font_path else pygame.font.SysFont(None, 80))

    surf1 = fnt1.render("Happy Birthday Suha", True, (255, 255, 255))
    if surf1.get_width() > W - 100:
        k = (W - 100) / surf1.get_width()
        surf1 = pygame.transform.smoothscale(surf1, (int(surf1.get_width() * k), int(surf1.get_height() * k)))

    surf2 = fnt2.render("Stay Happy", True, (255, 255, 255))

    canvas = pygame.Surface((W, 300), pygame.SRCALPHA)
    x1 = (W - surf1.get_width()) // 2
    y1 = 15
    x2 = (W - surf2.get_width()) // 2
    y2 = y1 + surf1.get_height() + 15

    canvas.blit(surf1, (x1, y1))
    canvas.blit(surf2, (x2, y2))

    alpha = pygame.surfarray.array_alpha(canvas).T > 75
    skel = thin(np.pad(alpha, 1).astype(np.uint8))[1:-1, 1:-1]
    ys, xs = np.nonzero(skel)
    pix = set(zip(xs.tolist(), ys.tolist()))

    def neighbors(p):
        x, y = p
        out = [(x + dx, y + dy) for dx in (1, 0, -1) for dy in (0, -1, 1) if (dx or dy)]
        return [q for q in out if q in pix]

    seen, comps = set(), []
    for p in sorted(pix):
        if p in seen:
            continue
        comp, stack = [], [p]
        seen.add(p)
        while stack:
            q = stack.pop()
            comp.append(q)
            for n in neighbors(q):
                if n not in seen:
                    seen.add(n)
                    stack.append(n)
        if len(comp) > 6:
            comps.append(comp)

    # Order top line first, then bottom line
    comp1 = [c for c in comps if min(y for _, y in c) < y2]
    comp2 = [c for c in comps if min(y for _, y in c) >= y2]
    comp1.sort(key=lambda c: min(x for x, _ in c))
    comp2.sort(key=lambda c: min(x for x, _ in c))

    def trace(comp):
        start = min(comp)
        visited, path = {start}, [start]
        stack = [(start, iter(sorted(neighbors(start), key=lambda n: -n[0])))]
        while stack:
            node, it = stack[-1]
            for nb in it:
                if nb not in visited:
                    visited.add(nb)
                    path.append(nb)
                    stack.append((nb, iter(sorted(neighbors(nb), key=lambda n: -n[0]))))
                    break
            else:
                stack.pop()
                if stack:
                    path.append(stack[-1][0])
        return path

    path = []
    for c in (comp1 + comp2):
        for i, (x, y) in enumerate(trace(c)):
            path.append((x, y, i == 0))

    return path, 0, 15


# Load ASCII Portrait Data
portrait_file = os.path.join(BASE_DIR, "portrait_data.json")
PORTRAIT = None
if os.path.exists(portrait_file):
    try:
        with open(portrait_file, "r") as pf:
            PORTRAIT = json.load(pf)
    except Exception:
        PORTRAIT = None

trail = pygame.Surface((W, H))
glow = pygame.Surface((W, H))
portrait_surf = pygame.Surface((W, H), pygame.SRCALPHA)
ascii_font = pygame.font.SysFont("courier", 8, bold=True)
sparks = []
font_i = 0
PATH, TX, TY = [], 0, 0
idx, prev = 0, None
text_stopped_time = None
portrait_revealed = False
reveal_start = 0.0


def load(i):
    global PATH, TX, TY, idx, prev, text_stopped_time, portrait_revealed, reveal_start
    PATH, TX, TY = build(available[i])
    idx, prev = 0, None
    text_stopped_time = None
    portrait_revealed = False
    reveal_start = 0.0
    trail.fill((0, 0, 0))
    glow.fill((0, 0, 0))
    portrait_surf.fill((0, 0, 0, 0))
    sparks.clear()
    fname = os.path.basename(available[i]) if available[i] else "System"
    pygame.display.set_caption(f"Happy Birthday Suha | {fname} | SPACE: restart | N: next font | ESC: quit")


load(font_i)
running = True

while running:
    dt = clock.tick(60) / 1000.0
    now = pygame.time.get_ticks() / 1000.0

    for e in pygame.event.get():
        if e.type == pygame.QUIT:
            running = False
        elif e.type == pygame.KEYDOWN:
            if e.key == pygame.K_ESCAPE:
                running = False
            elif e.key == pygame.K_SPACE:
                load(font_i)
            elif e.key == pygame.K_n:
                font_i = (font_i + 1) % len(available)
                load(font_i)

    # 1. Advance handwriting with clear, readable, crisp strokes
    for _ in range(SPEED):
        if idx >= len(PATH):
            if text_stopped_time is None:
                text_stopped_time = now
            break
        x, y, new = PATH[idx]
        cur = (TX + x, TY + y)
        if prev is not None and not new:
            pygame.draw.line(glow, (45, 70, 130), prev, cur, 5)
            pygame.draw.line(trail, (235, 240, 255), prev, cur, 2)
        prev = cur
        idx += 1
        if random.random() < 0.70:
            sparks.append([cur[0], cur[1], random.uniform(-0.8, 0.8), random.uniform(-1.2, 0.4), random.randint(20, 45), 45])

    # 2. Check if text finished writing, then smoothly reveal ASCII face portrait directly below
    if text_stopped_time is not None and not portrait_revealed:
        if now - text_stopped_time >= 0.45:
            portrait_revealed = True
            reveal_start = now

    # 3. Update sparks
    for s in sparks:
        s[0] += s[2]
        s[1] += s[3]
        s[3] += 0.04
        s[4] -= 1
    sparks[:] = [s for s in sparks if s[4] > 0]

    # Clear screen
    screen.fill((0, 0, 0))

    # 4. Render ASCII Face Portrait directly BELOW the text when revealed
    if portrait_revealed and PORTRAIT:
        elapsed = now - reveal_start
        rows = PORTRAIT["rows"]
        cols = PORTRAIT["cols"]
        cells = PORTRAIT["cells"]
        ramp = PORTRAIT["ramp"]
        src_w = PORTRAIT["srcW"]
        src_h = PORTRAIT["srcH"]
        
        # Fit portrait nicely centered directly below the text
        scale = min((W * 0.90) / src_w, 440 / src_h)
        ox = (W - src_w * scale) / 2
        oy = 275

        # Progressive top-to-bottom materialization
        frontier_y = min(1.0, elapsed / 3.2) * rows

        for c in cells:
            r = c["r"]
            if r > frontier_y:
                continue
            col_idx = c["c"]
            ch_idx = c["i"]
            lum = c["lum"]
            cx = ox + (col_idx / cols) * src_w * scale
            cy = oy + (r / rows) * src_h * scale
            
            # Crisp luminous shading color
            v = min(255, int(lum * 1.05 + 25))
            txt = ascii_font.render(ramp[ch_idx], True, (v, int(v * 0.96), int(v * 0.92)))
            screen.blit(txt, (int(cx), int(cy)))

    # 5. Composite calligraphy glow and trail (additive blending)
    screen.blit(glow, (0, 0), special_flags=pygame.BLEND_RGB_ADD)
    screen.blit(trail, (0, 0), special_flags=pygame.BLEND_RGB_ADD)

    # 6. Render falling sparkler sparks
    for sx, sy, _, _, life, maxl in sparks:
        v = int(255 * life / maxl) if life < maxl else 255
        pygame.draw.circle(screen, (v, int(v * 0.88), int(v * 0.75)), (int(sx), int(sy)), 1)

    # 7. Render glowing pen tip
    if prev:
        is_at_end = (idx >= len(PATH))
        pulse = (1.0 + 0.22 * math.sin(now * 8.0)) if is_at_end else 1.0
        halo_r = int(7 * pulse)
        core_r = int(3 * pulse)
        halo_col = (130, 110, 60) if is_at_end else (110, 110, 120)
        pygame.draw.circle(screen, halo_col, prev, halo_r)
        pygame.draw.circle(screen, (255, 255, 255), prev, core_r)

        if is_at_end and random.random() < 0.20:
            sparks.append([prev[0], prev[1], random.uniform(-0.6, 0.6), random.uniform(-1.0, 0.2), random.randint(20, 40), 40])

    pygame.display.flip()

pygame.quit()
sys.exit()
