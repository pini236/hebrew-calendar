# טקסטים לחנויות

## שם האפליקציה

| | Google Play (אנדרואיד) | App Store (אייפון) |
|---|---|---|
| שם בחנות | **לוח עברי לועזי** (עד דצמבר 2026: "לוח יהודי") | **לוח עברי לועזי** (עד גרסה 1.1: "לוח עברי") |
| כותרת משנה | — (בגוגל אין כותרת משנה. "לוח עברי" מופיע בתחילת התיאור הקצר) | לוח עברי ולועזי, זמני היום |
| שם מתחת לאייקון | לוח עברי לועזי | לוח עברי לועזי (מגרסה 1.1 ואילך; אפל מבקשת שהשם בטלפון יתאים לשם בחנות) |

מזהה האפליקציה: `com.rooftopaistudio.luachyehudi` ב־Google Play, `com.luachyehudi.app` ב־App Store

## תיאור קצר (Google Play, עד 80 תווים)
לוח עברי ולועזי, זמני היום, שבת וחגים, חנוכה וספירת העומר. בלי פרסומות.

## תיאור מלא
לוח עברי לועזי הוא לוח שנה עברי ולועזי עם כל זמני היום, בלי פרסומות ובלי הרשמה.

• שמיים חיים: צבע השמיים, השמש והירח לפי המיקום והשעה האמיתיים
• תאריך עברי ולועזי לכל יום, בתצוגת חודש עברי או לועזי; התאריך העברי מתחלף בשקיעה
• זמני היום המלאים: עלות השחר, משיכיר, הנץ, סוף זמן קריאת שמע ותפילה (מגן אברהם והגר״א), חצות, מנחה גדולה וקטנה, פלג המנחה, שקיעה, צאת הכוכבים ורבנו תם
• הזמן הבא עם ספירה לאחור, והתראה לפני כל זמן שתבחרו
• כניסת השבת ויציאתה לפי מנהג העיר, והתראה בכל יום שישי בבוקר
• תזכורת להנחת תפילין, רק בימים שמניחים: לא בשבת ובחג, ובתשעה באב לפני מנחה
• חנוכה: חנוכייה חיה, שעת ההדלקה, הברכות ותזכורת
• ספירת העומר: 49 הימים במבט אחד, תזכורת בצאת הכוכבים, ונוסח אשכנז, ספרד ועדות המזרח
• חגים, צומות, ראשי חודשים ופרשת השבוע; "בתפילה היום": הלל, תחנון, יעלה ויבוא, טל ומטר
• לימוד יומי: דף יומי, משנה יומית, נ״ך יומי, רמב״ם, חפץ חיים ותהילים
• ימי הולדת ויארצייט לפי התאריך העברי, עם תזכורת
• יומן Google: האירועים שלכם נכנסים ליומן, ואירועי היומן מופיעים בלוח
• ווידג'טים למסך הבית: לוח היום וספירת העומר
• כל מקום בעולם, או מיקום לפי GPS; עברית ואנגלית
• מצב כהה, טקסט גדול וניגודיות גבוהה; עובד גם בלי אינטרנט

דיוק: זמני היום מחושבים בספריית KosherJava, וכל זמן נבדק מול ספריית Hebcal, בכל עיר ובכל יום בשנה.

פרטיות: בלי פרסומות, בלי הרשמה ובלי מידע אישי. האפליקציה שולחת סטטיסטיקת שימוש אנונימית בלבד, ואפשר לכבות אותה בהגדרות.

## תמונות
- Google Play: צילומי מסך `store/screenshots/android-1…6-*.png` (1080×1920), תמונת נושא `store/screenshots/play-feature-graphic.png` (1024×500), אייקון `store/play-icon-512.png`.
- App Store: צילומי מסך `store/screenshots/ios-1…6-*.png` (1320×2868, iPhone 6.9"). האייקון נלקח מהאפליקציה עצמה.
- יוצרים אותם מחדש בפקודה `npm run build && npm run screenshots`.

## מילות מפתח (App Store, עד 100 תווים)
לוח יהודי,זמני היום,לועזי,שבת,הדלקת נרות,חגים,תאריך עברי,תפילין,ספירת העומר,דף יומי,פרשת השבוע

## קטגוריה
Google Play: Lifestyle (סגנון חיים) או Productivity
App Store: Reference (עיון) או Lifestyle

## מדיניות פרטיות
https://pini236.github.io/hebrew-calendar/privacy.html
(עובד אחרי שהאתר מתפרסם ב־GitHub Pages)

## הצהרות בחנויות
- פרסומות: לא.
- דירוג תוכן: מתאים לכל הגילים.
- App Store › App Privacy: התשובות ב־`store/app-store.md`, סעיף 2.

### Google Play › App content › Data safety
מאז גרסת דצמבר 2026 האפליקציה שולחת סטטיסטיקת שימוש אנונימית (`src/lib/telemetry.ts`), ולכן כבר אי אפשר לענות "לא נאסף מידע". המיקום, האירועים והיומן עדיין לא יוצאים מהטלפון.

**Data collection and security:**

| שאלה | תשובה |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS) |
| Which of the following methods of account creation does your app support? | **My app does not allow users to create an account** |
| Do you provide a way for users to request that their data is deleted? | **No** (הנתונים אנונימיים ולא מקושרים לאדם. כיבוי המתג בהגדרות מוחק את המזהה מהטלפון ועוצר את השליחה) |

**Data types:** מסמנים רק את אלה:
- **App activity › App interactions**
- **App info and performance › Crash logs**
- **App info and performance › Diagnostics**
- **Device or other IDs** (המזהה האקראי של ההתקנה. הוא לא מזהה פרסום ולא מזהה מכשיר, אבל גוגל מונה מזהי התקנה של אפליקציה בקטגוריה הזאת, ולכן עדיף לסמן)

לא מסמנים: Location, Personal info, Calendar, Contacts, Messages, Photos, Files, Financial, Health, Web browsing, Audio.

**לכל אחד מארבעת הסוגים, אותן תשובות:**

| שאלה | תשובה |
|---|---|
| Is this data collected, shared, or both? | **Collected** (לא Shared) |
| Is this data processed ephemerally? | **No** |
| Is this data required for your app, or can users choose whether it's collected? | **Users can choose whether this data is collected** |
| Why is this user data collected? | **Analytics** בלבד |

הערה: "not linked to a user" אין לו שאלה נפרדת בטופס של גוגל. זה מתבטא בכך שלא מסמנים Personal info ושאין חשבון.
