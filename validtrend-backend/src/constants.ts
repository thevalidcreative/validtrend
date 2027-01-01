export const TYPES = ["sound", "video", "hashtag", "topic", "format"] as const;
export const PLATFORMS = ["tiktok", "youtube", "instagram"] as const;
export const SOURCES = ["community", "wikipedia", "youtube"] as const;
export const STATUSES = ["new", "rising", "peaking", "steady", "fading"] as const;
export const NICHES = [
  "beauty", "books", "business", "comedy", "education", "faith", "fashion", "film-tv", "fitness",
  "food", "gaming", "home", "music", "news", "parenting", "pets", "sport", "tech", "travel", "other",
] as const;
export const COMMERCIAL = ["unknown", "yes", "no"] as const;

export type TrendType = (typeof TYPES)[number];
export type Source = (typeof SOURCES)[number];
export type Status = (typeof STATUSES)[number];

/** ISO 3166-1 alpha-2 codes. */
export const COUNTRIES = new Set(
  ("AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ " +
    "DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GF GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT " +
    "JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MQ MR MT MU MV MW MX MY MZ " +
    "NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ " +
    "TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE ZA ZM ZW").split(" "),
);
