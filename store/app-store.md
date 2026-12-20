# הגשה ל־App Store: "לוח עברי לועזי"

כל מה שצריך להעתיק ל־App Store Connect, לפי הסדר של המסכים שם.
כניסה: https://appstoreconnect.apple.com ← Apps ← לוח עברי לועזי (Apple ID 6835057431).

המצב: גרסה 1.0 (בנייה 6) בחנות מ־6 בדצמבר 2026. גרסה 1.1 (בנייה 10) הוגשה ב־19 בדצמבר 2026, עם השם החדש. גרסה 1.2 (בנייה 11): ימי צום בכרטיס הראשי, דצמבר 2026.

---

## 1. App Information (מידע על האפליקציה, בתפריט הצד)

| שדה | מה כותבים |
|---|---|
| Name | `לוח עברי לועזי` (בגרסה 1.0: "לוח עברי") |
| Subtitle | `לוח עברי ולועזי, זמני היום` (בגרסה 1.0: "לוח יהודי"; השם והכותרת משתנים רק עם גרסה חדשה) |
| Primary Language | Hebrew |
| Category › Primary | Reference |
| Category › Secondary | Lifestyle |
| Content Rights | "This app does not contain, show, or access third-party content" |

**Age Rating** ← Edit: עונים **None / No** על כל השאלות:
- אלימות, תוכן מיני, שפה גסה, סמים, הימורים, אימה: None.
- Unrestricted Web Access: No.
- User-Generated Content, Messaging and Chat: No.
- Advertising: No. In-App Purchases: No.
- Parental Controls, Age Assurance: No.
- Medical or wellness topics: No.

הדירוג שיוצא: 4+.

---

## 2. App Privacy (פרטיות האפליקציה)

מאז גרסת דצמבר 2026 האפליקציה שולחת סטטיסטיקת שימוש אנונימית (`src/lib/telemetry.ts`), ולכן התשובה כבר לא "Data Not Collected". אם כבר פורסם "No", לוחצים Edit ומשנים לפני הגשת הגרסה הזאת.

1. Privacy Policy URL: `https://pini236.github.io/hebrew-calendar/privacy.html`
2. Get Started (או Edit) ← "Do you or your third-party partners collect data from this app?" ← **Yes, we collect data from this app**.
3. מסמנים רק את סוגי המידע האלה:
   - **Usage Data › Product Interaction**
   - **Diagnostics › Other Diagnostic Data**
   - **Identifiers › Device ID** (המזהה האקראי של ההתקנה. הוא לא מזהה הפרסום של אפל ולא קשור לאדם, אבל עדיף להצהיר עליו)

   לא מסמנים: Contact Info, Health, Financial, Location, Sensitive Info, Contacts, User Content, Browsing History, Search History, Purchases, Crash Data, Other Data.
4. לכל אחד משלושת הסוגים, אותן תשובות:
   - Purposes: **Analytics** בלבד.
   - "Is this data linked to the user's identity?" ← **No** (Not Linked to You).
   - "Do you or your third-party partners use this data for tracking purposes?" ← **No** (Not used for Tracking).
5. Publish.

התוצאה בדף האפליקציה: **Data Not Linked to You**: Usage Data, Diagnostics, Identifiers. בלי "Data Used to Track You".

**למה כך:** המיקום, האירועים והיומן מעובדים רק במכשיר ולא נשלחים. נשלחים רק נתוני שימוש כלליים (פתיחות, מסכים, אפשרויות) והודעות שגיאה מנוקות, עם מזהה אקראי, ל־PostHog בשרתים באיחוד האירופי. אפשר לכבות בהגדרות ← פרטיות.

---

## 3. Pricing and Availability (מחיר וזמינות)

- Price: **Free** (0).
- Availability: All countries or regions, **בלי China mainland** (בסין נדרשים אישורי רגולציה מיוחדים, ובלעדיהם אי אפשר להגיש).

---

## 4. iOS App ← גרסה 1.2 (Prepare for Submission)

### What's New in This Version
```
• ביום צום: תחילת הצום וסיומו בכרטיס הראשי, עם ספירה לאחור
• יום הכיפורים מוצג כצום, עם התראה בסיום הצום
• בערב פסח: סוף זמן אכילת חמץ וביעורו בכרטיס הראשי
• תיקון: "על הניסים" בשושן פורים רק בירושלים, ולא בערב חנוכה
• השם מתחת לאייקון: לוח עברי לועזי
```

### צילומי מסך: iPhone with Dynamic Island (medium display)

גוררים את 6 הקבצים `store/screenshots/iphone-1…6-*.png` (1206×2622) לפי הסדר. App Store Connect מקבל בחלון הזה רק את הגדלים של 6.1" ו־6.3" (1179×2556 או 1206×2622); הקבצים `ios-*.png` (1320×2868) נדחו שם.

הגודל: 1320×2868. צילומים ל־6.5" לא חובה, כי אפל מקטינה לבד. אייפד: האפליקציה לאייפון בלבד, ולכן לא צריך.

### Promotional Text (עד 170 תווים)
```
תזכורת להנחת תפילין רק בימים שמניחים, זמני היום המדויקים לפי המיקום, שבת וחגים, ותאריך עברי לכל אירוע. בלי פרסומות ובלי הרשמה.
```

### Description (תיאור)
```
לוח עברי לועזי הוא לוח שנה עברי ולועזי עם כל זמני היום, בלי פרסומות ובלי הרשמה.

• שמיים חיים: צבע השמיים, השמש והירח לפי המיקום והשעה האמיתיים
• תאריך עברי ולועזי לכל יום, בתצוגת חודש עברי או לועזי; התאריך העברי מתחלף בשקיעה
• זמני היום המלאים: עלות השחר, משיכיר, הנץ, סוף זמן קריאת שמע ותפילה (מגן אברהם והגר״א), חצות, מנחה גדולה וקטנה, פלג המנחה, שקיעה, צאת הכוכבים ורבנו תם
• הזמן הבא עם ספירה לאחור, והתראה לפני כל זמן שתבחרו
• כניסת השבת ויציאתה לפי מנהג העיר, והתראה בכל יום שישי בבוקר
• תזכורת להנחת תפילין, רק בימים שמניחים: לא בשבת ובחג, ובתשעה באב לפני מנחה
• חנוכה: חנוכייה חיה בחלון, שעת ההדלקה, הברכות ותזכורת
• ספירת העומר: 49 הימים במבט אחד, תזכורת בצאת הכוכבים, ונוסח אשכנז, ספרד ועדות המזרח
• חגים, צומות, ראשי חודשים ופרשת השבוע; "בתפילה היום": הלל, תחנון, יעלה ויבוא, טל ומטר
• לימוד יומי: דף יומי, משנה יומית, נ״ך יומי, רמב״ם, חפץ חיים ותהילים
• ימי הולדת ויארצייט לפי התאריך העברי, עם תזכורת
• יומן Google: האירועים שלכם נכנסים ליומן, ואירועי היומן מופיעים בלוח
• כל מקום בעולם, או מיקום לפי GPS; עברית ואנגלית
• מצב כהה, טקסט גדול וניגודיות גבוהה; עובד גם בלי אינטרנט

דיוק: זמני היום מחושבים בספריית KosherJava, וכל זמן נבדק מול ספריית Hebcal, בכל עיר ובכל יום בשנה.

פרטיות: בלי פרסומות, בלי הרשמה ובלי מידע אישי. האפליקציה שולחת סטטיסטיקת שימוש אנונימית בלבד, ואפשר לכבות אותה בהגדרות.
```
(בלי שורת הווידג'טים: באייפון עוד אין ווידג'ט, ואפל דוחה תיאור שמבטיח משהו שלא קיים.)

### Keywords (עד 100 תווים, בלי רווחים אחרי פסיקים)
```
לוח יהודי,זמני היום,לועזי,שבת,הדלקת נרות,חגים,תאריך עברי,תפילין,ספירת העומר,דף יומי,פרשת השבוע
```
(המילים שבשם האפליקציה, "לוח עברי לועזי", כבר נספרות בחיפוש. "לועזי" חוזר ברשימה, כפי שהוגש בגרסה 1.1.)

### שדות נוספים

| שדה | מה כותבים |
|---|---|
| Support URL | `https://pini236.github.io/hebrew-calendar/support.html` |
| Marketing URL | ריק (לא חובה) |
| Version | 1.2 |
| Copyright | `2026 ` ואחריו השם שלך באנגלית, כמו בחשבון המפתח של אפל |

### Build
לוחצים **Add Build** ובוחרים את הבנייה של הגרסה: בגרסה 1.2 זו בנייה **11** (בגרסה 1.1: בנייה 10; בגרסה 1.0: בנייה 6).

אם נשאלים על הצפנה (Export Compliance), עונים **None of the algorithms mentioned above**.

### App Review Information (מידע לבודק)
- Sign-in required: **לא** (מורידים את הסימון).
- Contact Information: השם, הטלפון והמייל שלך.
- Notes, להעתיק כמו שזה:
```
Hebrew/Jewish calendar with halachic times (zmanim). No account, no ads, no in-app purchases.
New in 1.2: fast days show the fast's start and end on the main screen, and Yom Kippur is treated as a fast. Since 1.1: an optional tefillin reminder (Settings › Alerts › Tefillin). It is a local notification on weekdays only (not on Shabbat or Yom Tov) with a "Done" button that cancels that day's second reminder.
Anonymous usage statistics (app opens, screens and features used, scrubbed error messages, with a random install ID; no personal data, no location, no calendar or event content) are sent to PostHog (EU servers). They can be turned off in Settings › Privacy. No tracking, no advertising ID. The App Privacy section declares this.
Location (optional): used only on the device to compute the day's times; the user can instead pick a city from the list.
Notifications (optional): local notifications only, for times the user chooses.
Calendar (optional, Settings › Google Calendar): the user's own events are written into the iOS calendar they pick, and that calendar's events are shown in the app, read-only. Nothing is sent to us.
The interface follows the phone's language (Hebrew or English).
```

### Version Release
מומלץ **Automatically release this version**, כדי שהאפליקציה תעלה לחנות מיד כשהיא מאושרת.

---

## 5. שליחה
למעלה בצד: **Add for Review** ← **Submit to App Review**.

הבדיקה לוקחת בדרך כלל 24–48 שעות. מייל יגיע כשהסטטוס ישתנה ל־"In Review" ואחר כך ל־"Ready for Distribution".

---
