"""python titles.py BUILD_DIR FRAMES_DIR STEP SOUND.wav OUT.mp4 [WIDTH]    Frames, lettering and sound into one file. STEP > 1: a motion check from every STEP-th frame."""
import sys, os, subprocess, numpy as np, cv2; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flight
B, F, step, snd, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5]; W = int(sys.argv[6]) if len(sys.argv) > 6 else None
WHEN = [('q_fast', 'fast', 2.0, 5.5), ('p_fast', 'fast', 13.2, 15.45), ('q_friday', 'friday', .8, 3.3), ('p_friday', 'friday', 10.95, 12.65), ('q_group', 'group', .8, 3.6), ('p_group', 'group', 11.5, 13.25), ('a_quiet', 'quiet', 4.5, 7.9), ('b_quiet', 'quiet', 8.2, 11.95), ('e_name', 'quiet', 13.9, 99), ('e_get', 'quiet', 14.7, 99), ('e_studio', 'quiet', 15.4, 99)]
ids = [i for i in range(0, flight.TOTAL, step) if os.path.exists(f'{F}/p{i:04d}.png')]; miss = len(range(0, flight.TOTAL, step)) - len(ids); print('frames', len(ids), 'missing', miss)
if miss and step == 1: sys.exit('not all frames are there')
h, w = cv2.imread(f'{F}/p{ids[0]:04d}.png').shape[:2]; w, h = (W, W * 16 // 9) if W else (w, h); T = {}
for n, *_ in WHEN: a = cv2.imread(f'{B}/titles/{n}.png', -1).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; T[n] = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', str(flight.FPS / step), '-i', '-', '-i', snd, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out], stdin=subprocess.PIPE)
for i in ids:
    x = cv2.imread(f'{F}/p{i:04d}.png'); x = x if x.shape[1] == w else cv2.resize(x, (w, h), interpolation=cv2.INTER_CUBIC); n, t = flight.where(i); x = x.astype(np.float32) / 255
    for k, c, a, b in WHEN:
        if c == n and a < t < b + .35: o = float(flight.ss(a, a + .4, t) * (1 - flight.ss(b, b + .35, t))); q = T[k]; x = x * (1 - q[..., 3:] * o) + q[..., :3] * o
    p.stdin.write((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8).tobytes())
p.stdin.close(); sys.exit(p.wait())
