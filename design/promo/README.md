# סרטון שיווקי: "את הלוח הזה כולם מכירים. עכשיו תכירו לוח חי."

סרטון אנכי (1080×1920, 45 שניות) לערוצי הוואטסאפ והטלגרם של "הפרגוד". שולחן אחד בירושלים, מהבוקר ועד הדלקת נרות: לוח קיר שתולשים ממנו דף, ולידו הטלפון. האור בחדר והשמיים במסך זזים יחד, לפי אותם צבעים (`src/lib/sky.ts`).

- `scene.py`: החדר והחפצים, נבנים ומרונדרים ב־Blender ‏(bpy 5.3, Cycles). `render.sh` מרנדר את כל השוטים.
- `textures.cjs`: דפי הלוח וכריכת הסידור.
- `record.cjs`: מקליט את האפליקציה האמיתית, פריים אחר פריים. נוסח ההתראות הוא זה שהאפליקציה שולחת.
- `titles.cjs`: הכותרות. המספר 391,562 הוא התוצאה של `npm run verify`.
- `sound.py`: המוזיקה והצלילים, מסונתזים מאפס (בלי דגימות ובלי זכויות יוצרים).
- `comp.py`: מרכיב הכול לסרטון.

```bash
python3 -m venv v && v/bin/pip install bpy scipy pillow opencv-python-headless fonttools brotli
export PROMO_WORK=/tmp/promo PY=$PWD/v/bin/python
npm run build && npx vite preview --port 4180 &
node design/promo/textures.cjs && node design/promo/record.cjs && node design/promo/titles.cjs
# ל־$PROMO_WORK/tex צריך גם frank-700.ttf ו־frank-900.ttf (מ־@fontsource, אחרי המרה ל־TTF)
sh design/promo/render.sh
$PY design/promo/sound.py && $PY design/promo/comp.py out.mp4
```

לא אומרים בסרטון דברים שמובנים מאליהם לקהל (התאריך מתחלף בשקיעה, אין תפילין בשבת).

כללים שנשמרו, בגלל הקהל: אין דמויות, שום דבר לא מונח על הסידור, והמסך נכבה לפני שהנרות דולקים.
