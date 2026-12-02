/**
 * ימי הילולא: the yahrzeits of tzaddikim and great rabbis, our own list.
 *
 * Every Hebrew date was checked against at least two independent sources (`src`, codes below).
 * Hamichlol and the yeshiva.org.il wiki both grew out of Hebrew Wikipedia, so together they count as
 * one source; an entry needs a second, independent one. Where the sources disagree on the day, the
 * entry either says so (`note`) or is left out. The names and dates are facts; the one-line
 * descriptions are our own words.
 *
 * `month` is the month of death. 'adar' is Adar of a common year (or a year we don't know); 'adar1' and
 * 'adar2' are the months of a leap year. How each one falls in later years is in src/lib/hillulot.ts.
 * `year` is the Hebrew year of death, given only where the sources agree on it. The day is never
 * moved by it, except where the halachic anniversary depends on the year (Adar I/II, the 30th).
 *
 * `place` only where people go to the grave on the day.
 */
export type HebMonth =
  | 'tishrei'
  | 'cheshvan'
  | 'kislev'
  | 'tevet'
  | 'shevat'
  | 'adar'
  | 'adar1'
  | 'adar2'
  | 'nisan'
  | 'iyar'
  | 'sivan'
  | 'tammuz'
  | 'av'
  | 'elul';

/** general: the whole of Israel (the Torah's figures, Tannaim, the great Rishonim); the others by community */
export type Community = 'general' | 'sephardi' | 'ashkenazi' | 'chassidut';

export interface Hillula {
  id: string;
  /** the name as it is said: "הרמב״ם" */
  he: string;
  en: string;
  day: number;
  month: HebMonth;
  year?: number;
  /** one line, our own */
  desc: string;
  descEn: string;
  place?: string;
  placeEn?: string;
  community: Community;
  /** where the sources disagree */
  note?: string;
  noteEn?: string;
  /** where the date was checked (codes in SOURCES) */
  src: string[];
}

/** The sources behind `src`. Checked in December 2026 through web search results. */
export const SOURCES: Record<string, string> = {
  Y: 'yeshiva.org.il/events/memorial (ימי זכרון של צדיקים וגדולי ישראל)',
  YW: 'yeshiva.org.il/wiki (ויקי ישיבה)',
  M: 'hamichlol.org.il (המכלול)',
  C: 'chabad.org / he.chabad.org',
  W: 'en.wikipedia.org (Gregorian date, converted with Hebcal)',
  S: 'sefaria.org',
  K: 'kipa.co.il',
  KK: 'kikar.co.il',
  J: 'jdn.co.il',
  H: 'hidabroot.org',
  B: 'bhol.co.il',
  INN: 'inn.co.il',
  YN: 'ynet.co.il',
  SR: 'srugim.co.il',
  MK: 'mako.co.il',
  MA: 'maariv.co.il',
  ED: 'education.gov.il',
  TL: 'toraland.org.il',
  ET: 'etzion.org.il',
  NZ: 'nertzaddik.com',
  DZ: 'dailyzohar.com',
  EC: 'encyclopedia.com',
  CH: 'chareidi.org',
  IDI: 'idi.org.il',
  SAH: 'shulchanaruchharav.com',
  SA: 'שולחן ערוך אורח חיים תק״פ',
  TOR: 'התורה ודברי חז״ל (במדבר לג; קידושין לח ע״א; ירושלמי חגיגה ב)',
};

export const HILLULOT: readonly Hillula[] = [
  /* ---------------- תשרי ---------------- */
  { id: 'brisker-rav', he: 'הרב מבריסק', en: 'Brisker Rav', day: 9, month: 'tishrei', year: 5720, community: 'ashkenazi', desc: 'רבי יצחק זאב סולובייצ׳יק, הגרי״ז', descEn: 'Rabbi Yitzchak Zev Soloveitchik', src: ['M', 'W'] },
  { id: 'ashlag', he: 'בעל הסולם', en: 'Baal HaSulam', day: 10, month: 'tishrei', year: 5715, community: 'ashkenazi', desc: 'רבי יהודה לייב אשלג, מפרש הזוהר', descEn: 'Rabbi Yehuda Leib Ashlag, commentator on the Zohar', src: ['M', 'KK'] },
  { id: 'akiva-eiger', he: 'רבי עקיבא איגר', en: 'Rabbi Akiva Eiger', day: 13, month: 'tishrei', year: 5598, community: 'ashkenazi', desc: 'גאון התלמוד, רבה של פוזנא', descEn: 'Talmudic genius, rabbi of Posen', src: ['M', 'C', 'TL'] },
  { id: 'maharash', he: 'אדמו״ר המהר״ש', en: 'Rebbe Maharash', day: 13, month: 'tishrei', year: 5643, community: 'chassidut', desc: 'רבי שמואל, האדמו״ר הרביעי בחב״ד', descEn: 'Rabbi Shmuel, fourth Rebbe of Chabad', src: ['Y', 'C'] },
  { id: 'kozhnitz', he: 'המגיד מקוז׳ניץ', en: 'Maggid of Kozhnitz', day: 14, month: 'tishrei', year: 5575, community: 'chassidut', desc: 'רבי ישראל הופשטיין, בעל ׳עבודת ישראל׳', descEn: 'Rabbi Yisrael Hopstein, author of Avodat Yisrael', src: ['M', 'Y'] },
  { id: 'avraham-shapira', he: 'הרב אברהם שפירא', en: 'Rav Avraham Shapira', day: 15, month: 'tishrei', year: 5768, community: 'ashkenazi', desc: 'ראש ישיבת מרכז הרב והרב הראשי לישראל', descEn: 'Head of Mercaz HaRav and Chief Rabbi of Israel', src: ['YW', 'K'] },
  { id: 'nachman', he: 'רבי נחמן מברסלב', en: 'Rebbe Nachman of Breslov', day: 18, month: 'tishrei', year: 5571, community: 'chassidut', place: 'אומן', placeEn: 'Uman', desc: 'נינו של הבעש״ט, מייסד חסידות ברסלב', descEn: 'Great-grandson of the Baal Shem Tov, founder of Breslov', src: ['Y', 'M', 'SR'] },
  { id: 'gra', he: 'הגאון מווילנא', en: 'Vilna Gaon', day: 19, month: 'tishrei', year: 5558, community: 'ashkenazi', desc: 'רבי אליהו מווילנא, הגר״א', descEn: 'Rabbi Eliyahu of Vilna, the Gra', src: ['YW', 'M', 'KK'] },
  { id: 'yehudi', he: 'היהודי הקדוש', en: 'Yehudi HaKadosh', day: 19, month: 'tishrei', year: 5574, community: 'chassidut', desc: 'רבי יעקב יצחק, מייסד חסידות פשיסחא', descEn: 'Rabbi Yaakov Yitzchak, founder of Peshischa', src: ['Y', 'M', 'W'] },
  { id: 'berditchev', he: 'רבי לוי יצחק מברדיטשוב', en: 'Rabbi Levi Yitzchak of Berditchev', day: 25, month: 'tishrei', year: 5570, community: 'chassidut', place: 'ברדיטשוב', placeEn: 'Berditchev', desc: 'סנגורם של ישראל, בעל ׳קדושת לוי׳', descEn: 'Defender of Israel, author of Kedushat Levi', src: ['M', 'C'] },
  { id: 'chatam-sofer', he: 'החתם סופר', en: 'Chatam Sofer', day: 25, month: 'tishrei', year: 5600, community: 'ashkenazi', desc: 'רבי משה סופר, רבה של פרשבורג', descEn: 'Rabbi Moshe Sofer, rabbi of Pressburg', src: ['M', 'TL'] },

  /* ---------------- חשוון ---------------- */
  { id: 'ruzhin', he: 'רבי ישראל מרוז׳ין', en: 'Rabbi Yisrael of Ruzhin', day: 3, month: 'cheshvan', year: 5611, community: 'chassidut', desc: 'אבי שושלות רוז׳ין וסדיגורה', descEn: 'Founder of the Ruzhin and Sadigura dynasties', src: ['Y', 'M', 'W'] },
  { id: 'ovadia', he: 'הרב עובדיה יוסף', en: 'Rav Ovadia Yosef', day: 3, month: 'cheshvan', year: 5774, community: 'sephardi', place: 'סנהדריה, ירושלים', placeEn: 'Sanhedria, Jerusalem', desc: 'הראשון לציון, בעל ׳יביע אומר׳', descEn: 'Sephardi Chief Rabbi, author of Yabia Omer', src: ['YW', 'M', 'KK'] },
  { id: 'rachel', he: 'רחל אמנו', en: 'Rachel Imeinu', day: 11, month: 'cheshvan', community: 'general', place: 'קבר רחל', placeEn: 'Rachel’s Tomb', desc: 'האם המבכה על בניה', descEn: 'The matriarch who weeps for her children', src: ['ED', 'YN', 'IDI'] },
  { id: 'meor-einayim', he: 'רבי מנחם נחום מטשרנוביל', en: 'Rabbi Menachem Nachum of Chernobyl', day: 11, month: 'cheshvan', year: 5558, community: 'chassidut', desc: 'בעל ׳מאור עיניים׳, אבי שושלת טשרנוביל', descEn: 'Author of Meor Einayim, founder of the Chernobyl dynasty', src: ['M', 'W'] },
  { id: 'nosson-tzvi-finkel', he: 'רבי נתן צבי פינקל', en: 'Rabbi Nosson Tzvi Finkel', day: 11, month: 'cheshvan', year: 5772, community: 'ashkenazi', desc: 'ראש ישיבת מיר בירושלים', descEn: 'Rosh yeshiva of Mir in Jerusalem', src: ['H', 'YN'] },
  { id: 'tzadka', he: 'הרב יהודה צדקה', en: 'Rav Yehuda Tzadka', day: 12, month: 'cheshvan', year: 5752, community: 'sephardi', desc: 'ראש ישיבת פורת יוסף', descEn: 'Rosh yeshiva of Porat Yosef', src: ['M', 'J'] },
  { id: 'chazon-ish', he: 'החזון איש', en: 'Chazon Ish', day: 15, month: 'cheshvan', year: 5714, community: 'ashkenazi', place: 'בני ברק', placeEn: 'Bnei Brak', desc: 'רבי אברהם ישעיהו קרליץ, מבוני עולם התורה בארץ', descEn: 'Rabbi Avraham Yeshaya Karelitz, builder of Torah life in Israel', src: ['J', 'YW', 'KK'] },
  { id: 'shach', he: 'הרב שך', en: 'Rav Shach', day: 16, month: 'cheshvan', year: 5762, community: 'ashkenazi', desc: 'רבי אלעזר מנחם מן שך, ראש ישיבת פוניבז׳', descEn: 'Rabbi Elazar Menachem Man Shach, rosh yeshiva of Ponevezh', src: ['M', 'Y'] },
  { id: 'sharabi', he: 'הרב מרדכי שרעבי', en: 'Rav Mordechai Sharabi', day: 20, month: 'cheshvan', year: 5744, community: 'sephardi', desc: 'מקובל, מייסד ישיבת ׳נהר שלום׳', descEn: 'Kabbalist, founder of the Nahar Shalom yeshiva', src: ['M', 'Y'] },
  { id: 'goren', he: 'הרב שלמה גורן', en: 'Rav Shlomo Goren', day: 24, month: 'cheshvan', year: 5755, community: 'ashkenazi', desc: 'הרב הראשי הראשון לצה״ל והרב הראשי לישראל', descEn: 'First chief rabbi of the IDF, Chief Rabbi of Israel', src: ['YW', 'INN'] },

  /* ---------------- כסלו ---------------- */
  { id: 'kotler', he: 'רבי אהרן קוטלר', en: 'Rabbi Aharon Kotler', day: 2, month: 'kislev', year: 5723, community: 'ashkenazi', desc: 'מייסד ישיבת לייקווד', descEn: 'Founder of the Lakewood yeshiva', src: ['M', 'H'] },
  { id: 'maharsha', he: 'המהרש״א', en: 'Maharsha', day: 5, month: 'kislev', year: 5392, community: 'ashkenazi', desc: 'רבי שמואל אליעזר איידלש, מפרש התלמוד', descEn: 'Rabbi Shmuel Eidels, commentator on the Talmud', src: ['M', 'Y', 'W'] },
  { id: 'charlap', he: 'הרב יעקב משה חרל״פ', en: 'Rav Yaakov Moshe Charlap', day: 7, month: 'kislev', year: 5712, community: 'ashkenazi', desc: 'ראש ישיבת מרכז הרב, תלמיד הרב קוק', descEn: 'Head of Mercaz HaRav, disciple of Rav Kook', src: ['KK', 'YW', 'SR'] },
  { id: 'mittler-rebbe', he: 'אדמו״ר האמצעי', en: 'Mitteler Rebbe', day: 9, month: 'kislev', year: 5588, community: 'chassidut', desc: 'רבי דובער, האדמו״ר השני בחב״ד', descEn: 'Rabbi Dovber, second Rebbe of Chabad', src: ['Y', 'M', 'J'] },
  { id: 'meltzer', he: 'רבי איסר זלמן מלצר', en: 'Rabbi Isser Zalman Meltzer', day: 10, month: 'kislev', year: 5714, community: 'ashkenazi', desc: 'בעל ׳אבן האזל׳, ראש ישיבת עץ חיים', descEn: 'Author of Even HaEzel, head of Etz Chaim yeshiva', src: ['W', 'CH'] },
  { id: 'david-abuchatzeira', he: 'רבי דוד אבוחצירא', en: 'Rabbi David Abuchatzeira', day: 14, month: 'kislev', year: 5680, community: 'sephardi', desc: 'צדיק ממרוקו שנהרג על קידוש השם', descEn: 'Moroccan tzaddik, killed sanctifying God’s name', src: ['M', 'H', 'J'] },
  { id: 'rabbi-yehuda-hanasi', he: 'רבי יהודה הנשיא', en: 'Rabbi Yehuda HaNasi', day: 15, month: 'kislev', community: 'general', place: 'בית שערים', placeEn: 'Beit She’arim', desc: 'רבנו הקדוש, עורך המשנה', descEn: 'Rabbeinu HaKadosh, editor of the Mishnah', src: ['H', 'KK', 'INN'] },
  { id: 'maggid', he: 'המגיד ממזריטש', en: 'Maggid of Mezritch', day: 19, month: 'kislev', year: 5533, community: 'chassidut', desc: 'רבי דב בער, ממשיך דרכו של הבעש״ט', descEn: 'Rabbi Dov Ber, successor of the Baal Shem Tov', src: ['Y', 'M'] },
  { id: 'hutner', he: 'רבי יצחק הוטנר', en: 'Rabbi Yitzchak Hutner', day: 20, month: 'kislev', year: 5741, community: 'ashkenazi', desc: 'בעל ׳פחד יצחק׳', descEn: 'Author of Pachad Yitzchak', src: ['M', 'KK', 'W'] },
  { id: 'steinman', he: 'הרב שטיינמן', en: 'Rav Steinman', day: 24, month: 'kislev', year: 5778, community: 'ashkenazi', desc: 'רבי אהרן יהודה לייב שטיינמן, מנהיג הציבור הליטאי', descEn: 'Rabbi Aharon Yehuda Leib Steinman, Litvish leader', src: ['YW', 'H', 'Y'] },

  /* ---------------- טבת ---------------- */
  { id: 'shmulevitz', he: 'רבי חיים שמואלביץ', en: 'Rabbi Chaim Shmulevitz', day: 3, month: 'tevet', year: 5739, community: 'ashkenazi', desc: 'ראש ישיבת מיר', descEn: 'Rosh yeshiva of Mir', src: ['H', 'J'] },
  { id: 'natan-breslov', he: 'רבי נתן מברסלב', en: 'Rabbi Natan of Breslov', day: 10, month: 'tevet', year: 5605, community: 'chassidut', desc: 'תלמידו של רבי נחמן, שכתב את תורתו', descEn: 'Rebbe Nachman’s disciple, who wrote down his teachings', src: ['Y', 'H', 'KK'] },
  { id: 'salman-mutzafi', he: 'רבי סלמאן מוצפי', en: 'Rabbi Salman Mutzafi', day: 17, month: 'tevet', year: 5735, community: 'sephardi', desc: 'מקובל, ראש ישיבת בני ציון', descEn: 'Kabbalist, head of the Bnei Tzion yeshiva', src: ['M', 'H'] },
  { id: 'bnei-yissaschar', he: 'הבני יששכר', en: 'Bnei Yissaschar', day: 18, month: 'tevet', year: 5601, community: 'chassidut', desc: 'רבי צבי אלימלך שפירא מדינוב', descEn: 'Rabbi Tzvi Elimelech Spira of Dinov', src: ['M', 'W'] },
  { id: 'rambam', he: 'הרמב״ם', en: 'Rambam (Maimonides)', day: 20, month: 'tevet', year: 4965, community: 'general', place: 'טבריה', placeEn: 'Tiberias', desc: 'רבי משה בן מימון, בעל ׳משנה תורה׳ ו׳מורה נבוכים׳', descEn: 'Author of the Mishneh Torah and the Guide for the Perplexed', src: ['M', 'SR', 'C'] },
  { id: 'abir-yaakov', he: 'רבי יעקב אבוחצירא', en: 'Rabbi Yaakov Abuchatzeira', day: 20, month: 'tevet', year: 5640, community: 'sephardi', place: 'דמנהור', placeEn: 'Damanhur', desc: '׳האביר יעקב׳, צדיק ומקובל ממרוקו', descEn: 'The Abir Yaakov, Moroccan tzaddik and kabbalist', src: ['Y', 'YN'] },
  { id: 'alter-rebbe', he: 'בעל התניא', en: 'Alter Rebbe', day: 24, month: 'tevet', year: 5573, community: 'chassidut', desc: 'רבי שניאור זלמן מלאדי, מייסד חסידות חב״ד', descEn: 'Rabbi Schneur Zalman of Liadi, founder of Chabad', src: ['C', 'INN'] },
  { id: 'shem-mishmuel', he: 'השם משמואל', en: 'Shem MiShmuel', day: 24, month: 'tevet', year: 5686, community: 'chassidut', desc: 'רבי שמואל בורנשטיין מסוכטשוב', descEn: 'Rabbi Shmuel Bornsztain of Sochatchov', src: ['M', 'W'] },
  { id: 'dessler', he: 'הרב אליהו דסלר', en: 'Rabbi Eliyahu Dessler', day: 24, month: 'tevet', year: 5714, community: 'ashkenazi', desc: 'בעל ׳מכתב מאליהו׳', descEn: 'Author of Michtav MeEliyahu', src: ['Y', 'B'] },
  { id: 'hirsch', he: 'הרב שמשון רפאל הירש', en: 'Rabbi Samson Raphael Hirsch', day: 27, month: 'tevet', year: 5649, community: 'ashkenazi', desc: 'רבה של פרנקפורט, מחנך ופרשן', descEn: 'Rabbi of Frankfurt, educator and commentator', src: ['M', 'Y'] },
  { id: 'kaduri', he: 'הרב יצחק כדורי', en: 'Rav Yitzchak Kaduri', day: 29, month: 'tevet', year: 5766, community: 'sephardi', desc: 'זקן המקובלים', descEn: 'Elder of the kabbalists', src: ['YW', 'M', 'K'] },

  /* ---------------- שבט ---------------- */
  { id: 'zusha', he: 'רבי זושא מאניפולי', en: 'Rabbi Zusha of Anipoli', day: 2, month: 'shevat', year: 5560, community: 'chassidut', desc: 'אחיו של רבי אלימלך, איש הענווה', descEn: 'Brother of Rabbi Elimelech, known for his humility', src: ['Y', 'K'] },
  { id: 'baba-sali', he: 'הבבא סאלי', en: 'Baba Sali', day: 4, month: 'shevat', year: 5744, community: 'sephardi', place: 'נתיבות', placeEn: 'Netivot', desc: 'רבי ישראל אבוחצירא', descEn: 'Rabbi Yisrael Abuchatzeira', src: ['M', 'KK', 'J'] },
  { id: 'sfat-emet', he: 'השפת אמת', en: 'Sfat Emet', day: 5, month: 'shevat', year: 5665, community: 'chassidut', desc: 'רבי יהודה אריה לייב אלתר מגור', descEn: 'Rabbi Yehuda Aryeh Leib Alter of Ger', src: ['YW', 'B'] },
  { id: 'rashash', he: 'הרש״ש', en: 'Rashash', day: 10, month: 'shevat', year: 5537, community: 'sephardi', desc: 'רבי שלום שרעבי, ראש מקובלי בית אל', descEn: 'Rabbi Shalom Sharabi, head of the Beit El kabbalists', src: ['YW', 'Y'] },
  { id: 'rayatz', he: 'אדמו״ר הריי״צ', en: 'Rebbe Rayatz', day: 10, month: 'shevat', year: 5710, community: 'chassidut', desc: 'רבי יוסף יצחק, האדמו״ר השישי בחב״ד', descEn: 'Rabbi Yosef Yitzchak, sixth Rebbe of Chabad', src: ['C', 'Y'] },
  { id: 'pnei-yehoshua', he: 'הפני יהושע', en: 'Pnei Yehoshua', day: 14, month: 'shevat', year: 5516, community: 'ashkenazi', desc: 'רבי יעקב יהושע פלק, מפרש התלמוד', descEn: 'Rabbi Yaakov Yehoshua Falk, commentator on the Talmud', src: ['M', 'W'] },
  { id: 'chaim-palagi', he: 'רבי חיים פלאג׳י', en: 'Rabbi Chaim Palagi', day: 17, month: 'shevat', year: 5628, community: 'sephardi', desc: 'רבה של איזמיר, מחבר ספרים רבים', descEn: 'Chief rabbi of Izmir, author of many books', src: ['TL', 'M', 'KK'] },
  { id: 'kotzk', he: 'הרבי מקוצק', en: 'Kotzker Rebbe', day: 22, month: 'shevat', year: 5619, community: 'chassidut', desc: 'רבי מנחם מנדל מורגנשטרן, איש האמת', descEn: 'Rabbi Menachem Mendel Morgenstern, seeker of truth', src: ['INN', 'W'] },
  { id: 'salanter', he: 'רבי ישראל סלנטר', en: 'Rabbi Yisrael Salanter', day: 25, month: 'shevat', year: 5643, community: 'ashkenazi', desc: 'אבי תנועת המוסר', descEn: 'Father of the Mussar movement', src: ['Y', 'M'] },
  { id: 'taz', he: 'הט״ז', en: 'Taz', day: 26, month: 'shevat', year: 5427, community: 'ashkenazi', desc: 'רבי דוד הלוי סגל, בעל ׳טורי זהב׳', descEn: 'Rabbi David HaLevi Segal, author of Turei Zahav', src: ['YW', 'KK'] },

  /* ---------------- אדר ---------------- */
  { id: 'beit-yisrael', he: 'הבית ישראל מגור', en: 'Beit Yisrael of Ger', day: 2, month: 'adar', year: 5737, community: 'chassidut', desc: 'רבי ישראל אלתר', descEn: 'Rabbi Yisrael Alter', src: ['YW', 'KK'] },
  { id: 'moshe', he: 'משה רבנו', en: 'Moshe Rabbeinu', day: 7, month: 'adar', community: 'general', desc: 'אדון הנביאים, שהוריד לנו את התורה', descEn: 'Master of the prophets, who brought down the Torah', src: ['TOR', 'K', 'C'] },
  { id: 'chida', he: 'החיד״א', en: 'Chida', day: 11, month: 'adar', year: 5566, community: 'sephardi', desc: 'רבי חיים יוסף דוד אזולאי, מגדולי חכמי ספרד', descEn: 'Rabbi Chaim Yosef David Azulai, great Sephardi sage', src: ['Y', 'KK'] },
  { id: 'moshe-feinstein', he: 'רבי משה פיינשטיין', en: 'Rabbi Moshe Feinstein', day: 13, month: 'adar2', year: 5746, community: 'ashkenazi', desc: 'פוסק הדור, בעל ׳אגרות משה׳', descEn: 'Leading posek, author of Igrot Moshe', src: ['Y', 'ET'] },
  { id: 'tzvi-yehuda-kook', he: 'הרב צבי יהודה קוק', en: 'Rav Tzvi Yehuda Kook', day: 14, month: 'adar', year: 5742, community: 'general', place: 'הר הזיתים', placeEn: 'Mount of Olives', desc: 'ראש ישיבת מרכז הרב, בנו של הרב קוק', descEn: 'Head of Mercaz HaRav, son of Rav Kook', src: ['YW', 'KK'] },
  { id: 'chaim-kanievsky', he: 'רבי חיים קניבסקי', en: 'Rabbi Chaim Kanievsky', day: 15, month: 'adar2', year: 5782, community: 'ashkenazi', desc: 'שר התורה', descEn: 'Sar HaTorah, prince of Torah', src: ['M', 'J', 'K'] },
  { id: 'sonnenfeld', he: 'רבי יוסף חיים זוננפלד', en: 'Rabbi Yosef Chaim Sonnenfeld', day: 19, month: 'adar2', year: 5692, community: 'ashkenazi', desc: 'רבה של העדה החרדית בירושלים', descEn: 'Rabbi of the Edah HaChareidit in Jerusalem', src: ['M', 'Y'] },
  { id: 'shlomo-zalman-auerbach', he: 'רבי שלמה זלמן אויערבך', en: 'Rabbi Shlomo Zalman Auerbach', day: 20, month: 'adar1', year: 5755, community: 'ashkenazi', desc: 'פוסק ירושלים, בעל ׳מנחת שלמה׳', descEn: 'Posek of Jerusalem, author of Minchat Shlomo', src: ['Y', 'H'] },
  { id: 'bach', he: 'הב״ח', en: 'Bach', day: 20, month: 'adar', year: 5400, community: 'ashkenazi', desc: 'רבי יואל סירקיש, בעל ׳בית חדש׳ על הטור', descEn: 'Rabbi Yoel Sirkes, author of Bayit Chadash on the Tur', src: ['M', 'Y'] },
  { id: 'elimelech', he: 'רבי אלימלך מליז׳נסק', en: 'Rabbi Elimelech of Lizhensk', day: 21, month: 'adar', year: 5547, community: 'chassidut', place: 'ליז׳נסק', placeEn: 'Lizhensk', desc: 'בעל ׳נועם אלימלך׳', descEn: 'Author of Noam Elimelech', src: ['Y', 'M'] },
  { id: 'aruch-hashulchan', he: 'הערוך השולחן', en: 'Aruch HaShulchan', day: 22, month: 'adar2', year: 5668, community: 'ashkenazi', desc: 'רבי יחיאל מיכל אפשטיין, רבה של נובהרדוק', descEn: 'Rabbi Yechiel Michel Epstein, rabbi of Novhorodok', src: ['YW', 'W'] },
  { id: 'chiddushei-harim', he: 'החידושי הרי״ם', en: 'Chiddushei HaRim', day: 23, month: 'adar', year: 5626, community: 'chassidut', desc: 'רבי יצחק מאיר אלתר, מייסד חסידות גור', descEn: 'Rabbi Yitzchak Meir Alter, founder of Ger', src: ['Y', 'KK', 'B'] },

  /* ---------------- ניסן ---------------- */
  { id: 'rashab', he: 'אדמו״ר הרש״ב', en: 'Rebbe Rashab', day: 2, month: 'nisan', year: 5680, community: 'chassidut', desc: 'רבי שלום דובער, האדמו״ר החמישי בחב״ד', descEn: 'Rabbi Shalom Dovber, fifth Rebbe of Chabad', src: ['Y', 'C'] },
  { id: 'ohev-yisrael', he: 'האוהב ישראל מאפטא', en: 'Ohev Yisrael of Apta', day: 5, month: 'nisan', year: 5585, community: 'chassidut', desc: 'רבי אברהם יהושע השל', descEn: 'Rabbi Avraham Yehoshua Heschel', src: ['M', 'KK'] },
  { id: 'aryeh-levin', he: 'רבי אריה לוין', en: 'Rabbi Aryeh Levin', day: 9, month: 'nisan', year: 5729, community: 'ashkenazi', desc: 'צדיק ירושלים, אבי האסירים', descEn: 'The tzaddik of Jerusalem, father of the prisoners', src: ['M', 'W', 'INN'] },
  { id: 'amrei-chaim', he: 'האמרי חיים מוויז׳ניץ', en: 'Imrei Chaim of Vizhnitz', day: 9, month: 'nisan', year: 5732, community: 'chassidut', desc: 'רבי חיים מאיר הגר', descEn: 'Rabbi Chaim Meir Hager', src: ['M', 'B'] },
  { id: 'miriam', he: 'מרים הנביאה', en: 'Miriam the Prophetess', day: 10, month: 'nisan', community: 'general', desc: 'אחות משה ואהרן, שבזכותה הייתה הבאר', descEn: 'Sister of Moshe and Aharon, in whose merit the well flowed', src: ['C', 'YW'] },
  { id: 'shalom-messas', he: 'הרב שלום משאש', en: 'Rav Shalom Messas', day: 10, month: 'nisan', year: 5763, community: 'sephardi', desc: 'הרב הראשי לירושלים, מגדולי חכמי מרוקו', descEn: 'Chief Rabbi of Jerusalem, great Moroccan sage', src: ['M', 'KK'] },
  { id: 'shelah', he: 'השל״ה הקדוש', en: 'Shelah HaKadosh', day: 11, month: 'nisan', year: 5390, community: 'ashkenazi', place: 'טבריה', placeEn: 'Tiberias', desc: 'רבי ישעיה הורוביץ, בעל ׳שני לוחות הברית׳', descEn: 'Rabbi Yeshaya Horowitz, author of Shnei Luchot HaBrit', src: ['Y', 'J'] },
  { id: 'beit-yosef', he: 'מרן רבי יוסף קארו', en: 'Rabbi Yosef Karo', day: 13, month: 'nisan', year: 5335, community: 'sephardi', place: 'צפת', placeEn: 'Safed', desc: 'מחבר השולחן ערוך והבית יוסף', descEn: 'Author of the Shulchan Aruch and Beit Yosef', src: ['J', 'Y'] },
  { id: 'tzemach-tzedek', he: 'הצמח צדק', en: 'Tzemach Tzedek', day: 13, month: 'nisan', year: 5626, community: 'chassidut', desc: 'רבי מנחם מנדל, האדמו״ר השלישי בחב״ד', descEn: 'Rabbi Menachem Mendel, third Rebbe of Chabad', src: ['Y', 'W'] },
  { id: 'alshich', he: 'האלשיך הקדוש', en: 'Alshich HaKadosh', day: 13, month: 'nisan', community: 'sephardi', place: 'צפת', placeEn: 'Safed', desc: 'רבי משה אלשיך, דרשן ופרשן התורה', descEn: 'Rabbi Moshe Alshich, preacher and Torah commentator', src: ['M', 'Y'] },
  { id: 'wosner', he: 'הרב וואזנר', en: 'Rav Wosner', day: 15, month: 'nisan', year: 5775, community: 'ashkenazi', desc: 'רבי שמואל הלוי וואזנר, בעל ׳שבט הלוי׳', descEn: 'Rabbi Shmuel HaLevi Wosner, author of Shevet HaLevi', src: ['Y', 'K'] },
  { id: 'baba-meir', he: 'הבבא מאיר', en: 'Baba Meir', day: 17, month: 'nisan', year: 5743, community: 'sephardi', desc: 'רבי מאיר אבוחצירא, בנו של הבבא סאלי', descEn: 'Rabbi Meir Abuchatzeira, son of the Baba Sali', src: ['M', 'H'] },
  { id: 'soloveitchik', he: 'הרב יוסף דב סולובייצ׳יק', en: 'Rav Yosef Dov Soloveitchik', day: 18, month: 'nisan', year: 5753, community: 'ashkenazi', desc: '׳הרב׳ מבוסטון, מורה דור', descEn: '‘The Rav’ of Boston, teacher of a generation', src: ['Y', 'K'] },
  { id: 'aharon-karlin', he: 'רבי אהרן הגדול מקרלין', en: 'Rabbi Aharon of Karlin', day: 19, month: 'nisan', year: 5532, community: 'chassidut', desc: 'תלמיד המגיד, מייסד חסידות קרלין', descEn: 'Disciple of the Maggid, founder of Karlin', src: ['Y', 'H'] },
  { id: 'divrei-chaim', he: 'הדברי חיים מצאנז', en: 'Divrei Chaim of Sanz', day: 25, month: 'nisan', year: 5636, community: 'chassidut', desc: 'רבי חיים הלברשטאם, מייסד חסידות צאנז', descEn: 'Rabbi Chaim Halberstam, founder of Sanz', src: ['M', 'J'] },
  { id: 'yehoshua', he: 'יהושע בן נון', en: 'Yehoshua bin Nun', day: 26, month: 'nisan', community: 'general', place: 'כפר חרס', placeEn: 'Kifl Haris', desc: 'תלמיד משה, שהנחיל לישראל את הארץ', descEn: 'Moshe’s disciple, who brought Israel into the Land', src: ['SA', 'B', 'SR'] },
  { id: 'chaim-vital', he: 'רבי חיים ויטאל', en: 'Rabbi Chaim Vital', day: 30, month: 'nisan', year: 5380, community: 'general', desc: 'תלמיד האר״י, שכתב את תורתו', descEn: 'Disciple of the Ari, who wrote down his teachings', src: ['J', 'Y', 'KK'] },
  { id: 'yaavetz', he: 'היעב״ץ', en: 'Yaavetz', day: 30, month: 'nisan', year: 5536, community: 'ashkenazi', desc: 'רבי יעקב עמדין', descEn: 'Rabbi Yaakov Emden', src: ['YW', 'W'] },

  /* ---------------- אייר ---------------- */
  { id: 'vitebsk', he: 'רבי מנחם מנדל מוויטבסק', en: 'Rabbi Menachem Mendel of Vitebsk', day: 1, month: 'iyar', year: 5548, community: 'chassidut', desc: 'בעל ׳פרי הארץ׳, שהעלה חסידים לארץ ישראל', descEn: 'Author of Pri HaAretz, who led Chassidim to the Land of Israel', src: ['Y', 'KK', 'INN'] },
  { id: 'ropshitz', he: 'רבי נפתלי מרופשיץ', en: 'Rabbi Naftali of Ropshitz', day: 11, month: 'iyar', year: 5587, community: 'chassidut', desc: 'בעל ׳זרע קודש׳', descEn: 'Author of Zera Kodesh', src: ['M', 'W'] },
  { id: 'rabbi-meir', he: 'רבי מאיר בעל הנס', en: 'Rabbi Meir Baal HaNes', day: 14, month: 'iyar', community: 'general', place: 'טבריה', placeEn: 'Tiberias', desc: 'התנא שעל שמו ׳אלהא דמאיר ענני׳', descEn: 'The Tanna of “God of Meir, answer me”', src: ['J', 'B', 'KK'] },
  { id: 'noda-biyehuda', he: 'הנודע ביהודה', en: 'Noda BeYehuda', day: 17, month: 'iyar', year: 5553, community: 'ashkenazi', desc: 'רבי יחזקאל לנדא, רבה של פראג', descEn: 'Rabbi Yechezkel Landau, rabbi of Prague', src: ['M', 'Y'] },
  { id: 'rashbi', he: 'רבי שמעון בר יוחאי', en: 'Rabbi Shimon bar Yochai', day: 18, month: 'iyar', community: 'general', place: 'מירון', placeEn: 'Meron', desc: 'רשב״י, התנא של הזוהר', descEn: 'Rashbi, the Tanna of the Zohar', src: ['C', 'Y', 'M'] },
  { id: 'rema', he: 'הרמ״א', en: 'Rema', day: 18, month: 'iyar', community: 'ashkenazi', desc: 'רבי משה איסרליש, פוסק יהדות אשכנז', descEn: 'Rabbi Moshe Isserles, posek of Ashkenazi Jewry', src: ['M', 'Y'] },
  { id: 'rimanov', he: 'רבי מנחם מנדל מרימנוב', en: 'Rabbi Menachem Mendel of Rimanov', day: 19, month: 'iyar', year: 5575, community: 'chassidut', desc: 'מגדולי צדיקי גליציה', descEn: 'Great tzaddik of Galicia', src: ['Y', 'W'] },
  { id: 'ezra-attiya', he: 'הרב עזרא עטיה', en: 'Rav Ezra Attiya', day: 19, month: 'iyar', year: 5730, community: 'sephardi', desc: 'ראש ישיבת פורת יוסף, רבם של חכמי הדור', descEn: 'Rosh yeshiva of Porat Yosef, teacher of a generation', src: ['M', 'J'] },
  { id: 'saadia', he: 'רב סעדיה גאון', en: 'Rav Saadia Gaon', day: 26, month: 'iyar', community: 'general', desc: 'גאון סורא, בעל ׳אמונות ודעות׳', descEn: 'Gaon of Sura, author of Emunot VeDeot', src: ['Y', 'M'] },
  { id: 'ramchal', he: 'הרמח״ל', en: 'Ramchal', day: 26, month: 'iyar', community: 'general', desc: 'רבי משה חיים לוצאטו, בעל ׳מסילת ישרים׳', descEn: 'Rabbi Moshe Chaim Luzzatto, author of Mesillat Yesharim', src: ['Y', 'H'] },
  { id: 'shmuel', he: 'שמואל הנביא', en: 'Shmuel HaNavi', day: 28, month: 'iyar', community: 'general', place: 'קבר שמואל הנביא', placeEn: 'Nabi Samwil', desc: 'הנביא שמשח את שאול ואת דוד', descEn: 'The prophet who anointed Saul and David', note: 'במגילת תענית: כ״ט באייר', noteEn: 'Megillat Taanit has 29 Iyar', src: ['SA', 'M'] },
  { id: 'premishlan', he: 'רבי מאיר מפרמישלאן', en: 'Rabbi Meir of Premishlan', day: 29, month: 'iyar', year: 5610, community: 'chassidut', desc: 'צדיק ובעל מופת בגליציה', descEn: 'Tzaddik and wonder-worker of Galicia', src: ['H', 'J', 'EC'] },

  /* ---------------- סיוון ---------------- */
  { id: 'minchat-elazar', he: 'המנחת אלעזר', en: 'Minchat Elazar', day: 2, month: 'sivan', year: 5697, community: 'chassidut', desc: 'רבי חיים אלעזר שפירא ממונקאטש', descEn: 'Rabbi Chaim Elazar Spira of Munkatch', src: ['J', 'YW'] },
  { id: 'besht', he: 'הבעל שם טוב', en: 'Baal Shem Tov', day: 6, month: 'sivan', year: 5520, community: 'chassidut', place: 'מז׳יבוז׳', placeEn: 'Medzhybizh', desc: 'רבי ישראל בן אליעזר, מייסד החסידות', descEn: 'Rabbi Yisrael ben Eliezer, founder of Chassidut', src: ['W', 'S', 'M'] },
  { id: 'david', he: 'דוד המלך', en: 'King David', day: 6, month: 'sivan', community: 'general', place: 'הר ציון', placeEn: 'Mount Zion', desc: 'מלך ישראל, נעים זמירות ישראל', descEn: 'King of Israel, sweet singer of the Psalms', note: 'נפטר בחג השבועות; יש אומרים ז׳ בסיוון', noteEn: 'Died on Shavuot; some say 7 Sivan', src: ['TOR', 'C', 'SAH'] },
  { id: 'amrei-emet', he: 'האמרי אמת', en: 'Imrei Emet of Ger', day: 6, month: 'sivan', year: 5708, community: 'chassidut', desc: 'רבי אברהם מרדכי אלתר מגור', descEn: 'Rabbi Avraham Mordechai Alter of Ger', src: ['YW', 'B'] },
  { id: 'kaf-hachaim', he: 'הכף החיים', en: 'Kaf HaChaim', day: 9, month: 'sivan', year: 5699, community: 'sephardi', desc: 'רבי יעקב חיים סופר, פוסק ומקובל', descEn: 'Rabbi Yaakov Chaim Sofer, posek and kabbalist', src: ['YW', 'J'] },
  { id: 'edelstein', he: 'רבי גרשון אדלשטיין', en: 'Rabbi Gershon Edelstein', day: 10, month: 'sivan', year: 5783, community: 'ashkenazi', desc: 'ראש ישיבת פוניבז׳', descEn: 'Rosh yeshiva of Ponevezh', src: ['YN', 'H'] },
  { id: 'yaakov-mutzafi', he: 'חכם יעקב מוצפי', en: 'Chacham Yaakov Mutzafi', day: 13, month: 'sivan', year: 5743, community: 'sephardi', desc: 'ראב״ד העדה החרדית הספרדית בירושלים', descEn: 'Head of the Sephardi Edah HaChareidit court', src: ['YW', 'KK', 'J'] },
  { id: 'chaim-volozhin', he: 'רבי חיים מוולוז׳ין', en: 'Rabbi Chaim of Volozhin', day: 14, month: 'sivan', year: 5581, community: 'ashkenazi', desc: 'תלמיד הגר״א, אבי הישיבות', descEn: 'Disciple of the Gra, father of the yeshivas', src: ['M', 'KK'] },
  { id: 'yeruchem', he: 'רבי ירוחם ממיר', en: 'Rabbi Yeruchem of Mir', day: 18, month: 'sivan', year: 5696, community: 'ashkenazi', desc: 'המשגיח של ישיבת מיר', descEn: 'Mashgiach of the Mir yeshiva', src: ['M', 'J'] },
  { id: 'mordechai-eliyahu', he: 'הרב מרדכי אליהו', en: 'Rav Mordechai Eliyahu', day: 25, month: 'sivan', year: 5770, community: 'sephardi', desc: 'הראשון לציון, פוסק ומקובל', descEn: 'Sephardi Chief Rabbi, posek and kabbalist', src: ['YW', 'ED', 'K'] },
  { id: 'yonatan-ben-uziel', he: 'רבי יונתן בן עוזיאל', en: 'Rabbi Yonatan ben Uziel', day: 26, month: 'sivan', community: 'general', place: 'עמוקה', placeEn: 'Amuka', desc: 'תלמיד הלל, מתרגם הנביאים לארמית', descEn: 'Disciple of Hillel, who translated the Prophets into Aramaic', src: ['K', 'J'] },
  { id: 'lefkowitz', he: 'רבי מיכל יהודה ליפקוביץ', en: 'Rabbi Michel Yehuda Lefkowitz', day: 26, month: 'sivan', year: 5771, community: 'ashkenazi', desc: 'ראש ישיבת פוניבז׳ לצעירים', descEn: 'Rosh yeshiva of Ponevezh LeTze’irim', src: ['M', 'J', 'KK'] },

  /* ---------------- תמוז ---------------- */
  { id: 'lubavitcher-rebbe', he: 'הרבי מליובאוויטש', en: 'Lubavitcher Rebbe', day: 3, month: 'tammuz', year: 5754, community: 'chassidut', place: 'האוהל, ניו יורק', placeEn: 'the Ohel, New York', desc: 'רבי מנחם מנדל שניאורסון, האדמו״ר השביעי בחב״ד', descEn: 'Rabbi Menachem Mendel Schneerson, seventh Rebbe of Chabad', src: ['C', 'MA', 'YW'] },
  { id: 'rabbeinu-tam', he: 'רבנו תם', en: 'Rabbeinu Tam', day: 4, month: 'tammuz', year: 4931, community: 'ashkenazi', desc: 'נכד רש״י, מגדולי בעלי התוספות', descEn: 'Rashi’s grandson, foremost of the Tosafists', src: ['M', 'C'] },
  { id: 'klausenburg', he: 'השפע חיים מצאנז-קלויזנבורג', en: 'Shefa Chaim of Sanz-Klausenburg', day: 9, month: 'tammuz', year: 5754, community: 'chassidut', desc: 'רבי יקותיאל יהודה הלברשטאם, מייסד קריית צאנז', descEn: 'Rabbi Yekusiel Yehuda Halberstam, founder of Kiryat Sanz', src: ['J', 'M', 'KK'] },
  { id: 'or-hachaim', he: 'אור החיים הקדוש', en: 'Or HaChaim HaKadosh', day: 15, month: 'tammuz', year: 5503, community: 'sephardi', place: 'הר הזיתים', placeEn: 'Mount of Olives', desc: 'רבי חיים בן עטר, בעל הפירוש ׳אור החיים׳ לתורה', descEn: 'Rabbi Chaim ben Attar, author of the Or HaChaim on the Torah', src: ['YW', 'INN', 'Y'] },
  { id: 'kafih', he: 'הרב יוסף קאפח', en: 'Rav Yosef Kafih', day: 18, month: 'tammuz', year: 5760, community: 'sephardi', desc: 'מגדולי חכמי תימן, מתרגם כתבי הרמב״ם', descEn: 'Great Yemenite sage, translator of the Rambam’s works', src: ['YW', 'DZ'] },
  { id: 'abba-shaul', he: 'הרב בן ציון אבא שאול', en: 'Rav Ben-Zion Abba Shaul', day: 19, month: 'tammuz', year: 5758, community: 'sephardi', desc: 'ראש ישיבת פורת יוסף, בעל ׳אור לציון׳', descEn: 'Rosh yeshiva of Porat Yosef, author of Or LeTzion', src: ['M', 'KK'] },
  { id: 'herzog', he: 'הרב הרצוג', en: 'Rav Herzog', day: 19, month: 'tammuz', year: 5719, community: 'ashkenazi', desc: 'רבי יצחק אייזיק הלוי הרצוג, הרב הראשי לישראל', descEn: 'Rabbi Yitzhak Isaac HaLevi Herzog, Chief Rabbi of Israel', src: ['M', 'Y'] },
  { id: 'shlomo-karlin', he: 'רבי שלמה מקרלין', en: 'Rabbi Shlomo of Karlin', day: 22, month: 'tammuz', year: 5552, community: 'chassidut', desc: 'ממשיך דרכו של רבי אהרן מקרלין', descEn: 'Successor of Rabbi Aharon of Karlin', src: ['J', 'KK'] },
  { id: 'ramak', he: 'הרמ״ק', en: 'Ramak', day: 23, month: 'tammuz', year: 5330, community: 'general', place: 'צפת', placeEn: 'Safed', desc: 'רבי משה קורדובירו, מגדולי מקובלי צפת', descEn: 'Rabbi Moshe Cordovero, great kabbalist of Safed', src: ['M', 'J', 'Y'] },
  { id: 'yismach-moshe', he: 'הישמח משה', en: 'Yismach Moshe', day: 28, month: 'tammuz', year: 5601, community: 'chassidut', desc: 'רבי משה טייטלבוים, אבי שושלת סיגט וסאטמר', descEn: 'Rabbi Moshe Teitelbaum, forefather of Sighet and Satmar', src: ['YW', 'W'] },
  { id: 'elyashiv', he: 'הרב אלישיב', en: 'Rav Elyashiv', day: 28, month: 'tammuz', year: 5772, community: 'ashkenazi', desc: 'רבי יוסף שלום אלישיב, פוסק הדור', descEn: 'Rabbi Yosef Shalom Elyashiv, leading posek', src: ['YW', 'J', 'YN'] },
  { id: 'rashi', he: 'רש״י', en: 'Rashi', day: 29, month: 'tammuz', year: 4865, community: 'general', desc: 'רבי שלמה יצחקי, פרשן התורה והתלמוד', descEn: 'Rabbi Shlomo Yitzchaki, commentator on Torah and Talmud', src: ['MK', 'H', 'C'] },

  /* ---------------- אב ---------------- */
  { id: 'aharon', he: 'אהרן הכהן', en: 'Aharon HaKohen', day: 1, month: 'av', community: 'general', desc: 'הכהן הגדול הראשון, אוהב שלום ורודף שלום', descEn: 'The first High Priest, who loved and pursued peace', src: ['TOR', 'C', 'H'] },
  { id: 'ari', he: 'האר״י הקדוש', en: 'Arizal', day: 5, month: 'av', year: 5332, community: 'general', place: 'צפת', placeEn: 'Safed', desc: 'רבי יצחק לוריא, אבי הקבלה של צפת', descEn: 'Rabbi Yitzchak Luria, father of Safed kabbalah', src: ['C', 'J', 'Y'] },
  { id: 'chaim-ozer', he: 'רבי חיים עוזר גרודזנסקי', en: 'Rabbi Chaim Ozer Grodzinski', day: 5, month: 'av', year: 5700, community: 'ashkenazi', desc: 'רבה של וילנא ומנהיג יהדות ליטא', descEn: 'Rabbi of Vilna and leader of Lithuanian Jewry', src: ['M', 'W', 'Y'] },
  { id: 'chozeh', he: 'החוזה מלובלין', en: 'Chozeh of Lublin', day: 9, month: 'av', year: 5575, community: 'chassidut', desc: 'רבי יעקב יצחק הורוביץ, מאבות החסידות בפולין', descEn: 'Rabbi Yaakov Yitzchak Horowitz, father of Polish Chassidut', src: ['KK', 'J'] },
  { id: 'nissim', he: 'הרב יצחק נסים', en: 'Rav Yitzchak Nissim', day: 9, month: 'av', year: 5741, community: 'sephardi', desc: 'הראשון לציון', descEn: 'Sephardi Chief Rabbi', src: ['M', 'ED'] },
  { id: 'aharon-belz', he: 'רבי אהרן מבעלז', en: 'Rabbi Aharon of Belz', day: 21, month: 'av', year: 5717, community: 'chassidut', desc: 'רבי אהרן רוקח, שעלה לארץ אחרי השואה', descEn: 'Rabbi Aharon Rokeach, who came to Israel after the Holocaust', src: ['KK', 'B', 'M'] },
  { id: 'steipler', he: 'הסטייפלר', en: 'Steipler Gaon', day: 23, month: 'av', year: 5745, community: 'ashkenazi', desc: 'רבי יעקב ישראל קניבסקי, בעל ׳קהילות יעקב׳', descEn: 'Rabbi Yaakov Yisrael Kanievsky, author of Kehillot Yaakov', src: ['M', 'KK', 'J'] },
  { id: 'divrei-yoel', he: 'הדברי יואל מסאטמר', en: 'Divrei Yoel of Satmar', day: 26, month: 'av', year: 5739, community: 'chassidut', desc: 'רבי יואל טייטלבוים', descEn: 'Rabbi Yoel Teitelbaum', src: ['M', 'KK', 'J'] },
  { id: 'netziv', he: 'הנצי״ב', en: 'Netziv', day: 28, month: 'av', year: 5653, community: 'ashkenazi', desc: 'ראש ישיבת וולוז׳ין', descEn: 'Head of the Volozhin yeshiva', src: ['M', 'Y'] },
  { id: 'shmuel-salant', he: 'רבי שמואל סלנט', en: 'Rabbi Shmuel Salant', day: 29, month: 'av', year: 5669, community: 'ashkenazi', desc: 'רבה של ירושלים כשבעים שנה', descEn: 'Rabbi of Jerusalem for some seventy years', src: ['M', 'J'] },

  /* ---------------- אלול ---------------- */
  { id: 'rav-kook', he: 'הרב קוק', en: 'Rav Kook', day: 3, month: 'elul', year: 5695, community: 'general', place: 'הר הזיתים', placeEn: 'Mount of Olives', desc: 'הרב אברהם יצחק הכהן קוק, הרב הראשי הראשון לארץ ישראל', descEn: 'Rabbi Avraham Yitzchak HaKohen Kook, first Chief Rabbi of the Land of Israel', src: ['MK', 'YW', 'KK'] },
  { id: 'or-sameach', he: 'האור שמח', en: 'Or Sameach', day: 4, month: 'elul', year: 5686, community: 'ashkenazi', desc: 'רבי מאיר שמחה הכהן, רבה של דווינסק', descEn: 'Rabbi Meir Simcha HaKohen, rabbi of Dvinsk', src: ['YW', 'KK', 'J'] },
  { id: 'pinchas-koretz', he: 'רבי פנחס מקוריץ', en: 'Rabbi Pinchas of Koretz', day: 10, month: 'elul', year: 5551, community: 'chassidut', desc: 'מתלמידי הבעל שם טוב', descEn: 'Disciple of the Baal Shem Tov', src: ['M', 'KK'] },
  { id: 'simcha-bunim', he: 'רבי שמחה בונים מפשיסחא', en: 'Rabbi Simcha Bunim of Peshischa', day: 12, month: 'elul', year: 5587, community: 'chassidut', desc: 'בעל ׳קול שמחה׳', descEn: 'Author of Kol Simcha', src: ['M', 'W'] },
  { id: 'ben-ish-chai', he: 'הבן איש חי', en: 'Ben Ish Chai', day: 13, month: 'elul', year: 5669, community: 'sephardi', desc: 'רבי יוסף חיים מבגדאד', descEn: 'Rabbi Yosef Chaim of Baghdad', src: ['YW', 'M', 'KK'] },
  { id: 'maharal', he: 'המהר״ל מפראג', en: 'Maharal of Prague', day: 18, month: 'elul', year: 5369, community: 'ashkenazi', desc: 'רבי יהודה ליווא בן בצלאל', descEn: 'Rabbi Yehuda Loew ben Bezalel', src: ['C', 'W'] },
  { id: 'ponevezher-rav', he: 'הרב מפוניבז׳', en: 'Ponevezher Rav', day: 20, month: 'elul', year: 5729, community: 'ashkenazi', desc: 'רבי יוסף שלמה כהנמן, מייסד ישיבת פוניבז׳', descEn: 'Rabbi Yosef Shlomo Kahaneman, founder of the Ponevezh yeshiva', src: ['M', 'B'] },
  { id: 'eybeschutz', he: 'רבי יהונתן אייבשיץ', en: 'Rabbi Yehonatan Eybeschutz', day: 21, month: 'elul', year: 5524, community: 'ashkenazi', desc: 'בעל ׳אורים ותומים׳ ו׳יערות דבש׳', descEn: 'Author of Urim VeTumim and Yaarot Devash', src: ['M', 'KK'] },
  { id: 'chofetz-chaim', he: 'החפץ חיים', en: 'Chofetz Chaim', day: 24, month: 'elul', year: 5693, community: 'ashkenazi', desc: 'רבי ישראל מאיר הכהן, בעל ׳משנה ברורה׳', descEn: 'Rabbi Yisrael Meir HaKohen, author of the Mishnah Berurah', src: ['M', 'KK'] },
  { id: 'uziel', he: 'הרב עוזיאל', en: 'Rav Uziel', day: 24, month: 'elul', year: 5713, community: 'sephardi', desc: 'הרב בן ציון מאיר חי עוזיאל, הראשון לציון', descEn: 'Rabbi Ben-Zion Meir Hai Uziel, Sephardi Chief Rabbi', src: ['ED', 'M', 'W'] },
  { id: 'chaim-pinto', he: 'רבי חיים פינטו', en: 'Rabbi Chaim Pinto', day: 26, month: 'elul', year: 5605, community: 'sephardi', place: 'מוגדור', placeEn: 'Essaouira', desc: 'צדיק ומקובל ממוגדור שבמרוקו', descEn: 'Tzaddik and kabbalist of Mogador, Morocco', src: ['M', 'NZ'] },
  { id: 'sar-shalom', he: 'השר שלום מבעלז', en: 'Sar Shalom of Belz', day: 27, month: 'elul', year: 5615, community: 'chassidut', desc: 'רבי שלום רוקח, מייסד חסידות בעלז', descEn: 'Rabbi Shalom Rokeach, founder of Belz', src: ['M', 'KK'] },
];
