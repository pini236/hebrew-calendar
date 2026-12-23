"""Makes the skin maps for man.py: skin.py <folder of MakeHuman skins>
Colour: two photographic skins mixed. Height: the older skin's wrinkles, high-passed.
Skins (CC0): makehuman_system_assets and skins02 from static.makehumancommunity.org/assets/assetpacks"""
import os, sys, numpy as np, cv2
R = sys.argv[1] + '/'; O = os.environ['PROMO_WORK'] + '/skin/'; os.makedirs(O, exist_ok=True)
rd = lambda p: cv2.imread(R + p)[:, :, :3].astype(np.float32); low = lambda x, s: cv2.GaussianBlur(x, (0, 0), s); big = lambda x: cv2.resize(x, (4096, 4096), interpolation=cv2.INTER_CUBIC)
a = rd('middleage_caucasian_male/middleage_lightskinned_male_diffuse.png'); b = rd('old_caucasian_male/old_lightskinned_male_diffuse.png'); c = rd('jartur69_middleage_slavic_male_with_genitals_and_beard/Jartur_mid_old_Slavic_Male_with_Genitals_and_Beard_lsdif_lighter.png')
cv2.imwrite(O + 'col.png', big(np.clip(.75 * a + .25 * c + .85 * (b - low(b, 14)) + .25 * (a - low(a, 10)), 0, 255)).clip(0, 255).astype(np.uint8))
g = b.mean(2); cv2.imwrite(O + 'h.png', (big(np.clip((g - low(g, 10)) / 48 + .5, 0, 1)).clip(0, 1) * 65535).astype(np.uint16))
