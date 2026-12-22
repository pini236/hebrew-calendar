# "ירח למועדים": העיצוב של לוח עברי לועזי

**הרעיון.** שני שעונים בלוח אחד: הירח הוא התאריך, השמש היא השעה. כל מסך מצייר אחד מהם מנתונים אמיתיים.

- **היום:** הירח של אותו יום, ממפות הצילום והגובה של NASA (LRO, נחלת הכלל), מואר מהזווית הנכונה. במעבר יום קו האור זז למקומו.
- **לוח:** לוח קיר: שני התאריכים בכל תא, עמודת שבת, ורקע ארגמן לימי חג.
- **זמנים:** הזמנים על מסלול השמש, זהב ביום וכחול בלילה, עם קו אופק.
- **עומר:** 49 ירחים שמתמלאים בזהב כשסופרים.
- **חנוכה:** חנוכיית פליז עם כוסיות שמן על אדן אבן. האור על הקיר ועל המתכת גדל עם הלהבות.
- **סמל:** דף לוח בשני חצאים: א׳ בלבן ו־1 בזהב.

## צבע

תכלת לימי חול, ארגמן לשבת ולחג, גרפיט לצום, שני רק ל"עכשיו", זהב לנרות ולשמש. הכול ב־`themes/yareach/yareach.theme.ts`; ניגודיות גבוהה ב־`themes/yareach-contrast`. אחרי שינוי:

```
npx astryx experimental theme compile themes/yareach/yareach.theme.ts
npx astryx experimental theme compile themes/yareach-contrast/yareach-contrast.theme.ts
npx astryx experimental theme editor show yareach --png
```

## אות

Suez One לתאריכים ולכותרות, Miriam Libre לטקסט ולשעות.

## היכן כל דבר

| מה | קובץ |
| --- | --- |
| צורות בסיס | `src/components/ui.tsx` |
| הירח | `src/components/Moon.tsx`, `src/lib/moon.ts`, `scripts/moon/build.py` |
| מסלול השמש | `src/components/SunCurve.tsx`, `SunBand.tsx` |
| החנוכייה | `src/components/seasons/chanukahPaint.ts` |
| סמל ופתיח | `scripts/icon/build.mjs` |
| גופן הווידג׳ט | `scripts/build-widget-font.py` |
| עיצוב המסכים | `src/styles/*.css` |

הירח והשמש כאן הם ציור בלבד (SunCalc). התאריכים והזמנים מגיעים מ־Hebcal ומ־KosherJava.
