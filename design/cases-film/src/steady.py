"""python steady.py BUILD_DIR IN_DIR OUT_DIR FIRST LAST    While she sits, few samples make the unfocused background shimmer. Each soft area becomes the median of five frames laid over each other; what is sharp (the phone, its text, leaves) is left alone. A neighbour that does not match (a new screen, something passing) has no say there, and nothing is done in fast movement."""
import sys, os, numpy as np, cv2; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flight; cv2.setNumThreads(1)
B, I, O, a, b = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); os.makedirs(O, exist_ok=True); close = np.load(f'{B}/track.npz')['close'][:, 1]; mem = {}
def get(i):
    if i not in mem: mem[i] = cv2.imread(f'{I}/p{i:04d}.png'); [mem.pop(k) for k in list(mem) if k < i - 6]
    return mem[i]
small = lambda x: cv2.GaussianBlur(cv2.resize(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), (0, 0), 1.5)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
for i in range(a, b + 1):
    x = get(i); h, w = x.shape[:2]; k = float(np.clip(close[i], 0, 1)); n = flight.where(i)[0]
    if k > .02:
        Y, X = np.mgrid[0:h, 0:w].astype(np.float32); g = small(x); S = [x]; V = [0.]
        for j in (i - 2, i - 1, i + 1, i + 2):
            if not (0 <= j < flight.TOTAL and flight.where(j)[0] == n and close[j] > .02 and os.path.exists(f'{I}/p{j:04d}.png')): continue
            y = get(j); f = cv2.GaussianBlur(dis.calc(g, small(y), None), (0, 0), 14); f = cv2.resize(f, (w, h)) * 2; V.append(float(np.percentile(np.hypot(f[..., 0], f[..., 1]), 90)) / abs(j - i))
            y = cv2.remap(y, X + f[..., 0], Y + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); d = np.abs(cv2.GaussianBlur(y - x, (0, 0), 8)).max(2)
            d = cv2.GaussianBlur(cv2.dilate(d, np.ones((9, 9))), (0, 0), 4); S.append(x + (y - x) * (1 - flight.ss(10., 22., d))[..., None])
        if len(S) >= 3:
            q = np.sort(np.stack(S).astype(np.float32), 0); m = q[1:-1].mean(0) if len(S) > 3 else q[1]
            y = cv2.GaussianBlur(cv2.cvtColor(x, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.2); e = np.abs(y - cv2.GaussianBlur(y, (0, 0), 3)); e = cv2.GaussianBlur(cv2.dilate(e, np.ones((9, 9))), (0, 0), 5)
            soft = (1 - flight.ss(3., 7., e))[..., None] * k * (1 - flight.ss(8., 18., float(np.median(V[1:] or V)))); grain = np.random.default_rng(i).normal(size=(h, w, 1)) * 1.1
            x = np.clip(x * (1 - soft) + (m + cv2.GaussianBlur(grain.astype(np.float32), (0, 0), .6)[..., None] * 2) * soft + .5, 0, 255).astype(np.uint8)
    cv2.imwrite(f'{O}/p{i:04d}.png', x)
