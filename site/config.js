/* Instellingen voor Tour de LinkedIn. Aanpassen mag, het dashboard leest dit bij het laden. */
window.TOUR_CONFIG = {
  /* Web-app-URL van Apps Script (fase 2). Leeg = scores uit de CSV-bestanden hieronder. */
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbycVtt1JRE5cYHAta0fZI_qNhFE4HDe3ND9A3AjAm9UY3npjnDsMrMTxnWvLZMamcHptA/exec",

  /* CSV in lang formaat (Datum,Speler,Spel,Tijd,IngevoerdOp). De eerste die bestaat wordt gebruikt:
     "data/scores.csv" op GitHub Pages, "../data/scores.csv" lokaal vanuit de repo-map. */
  CSV_BRONNEN: ["data/scores.csv", "../data/scores.csv"],

  /* Gemist spel: langzaamste tijd van die dag voor dat spel + zoveel seconden. */
  STRAFSECONDEN: 10,

  /* true: een spel telt alleen als iedereen het speelde (oude Excel-regel). */
  ALLEEN_VOLLEDIG: false,

  /* Optioneel: dagen vóór deze datum (bijv. "2026-09-07") tellen niet mee. Leeg = alles telt. */
  START_DATUM: "",

  /* Volgorde van spellen en rugnummers. Onbekende spellen/spelers komen er vanzelf achteraan bij. */
  SPELLEN: ["Wend", "Patches", "Zip", "Tango", "Queens", "Sumbreak"], // volgorde zoals op de foto's in de groepsapp

  /* Spellen die pas later meetellen. Een datum: vanaf die dag staat het spel in de invoer en telt het mee.
     null: het spel staat (nog) niet in de invoer en telt nergens mee. Weer aanzetten = hier een datum invullen,
     bijvoorbeeld Sumbreak: "2026-12-08". */
  SPEL_VANAF: { Sumbreak: "2027-01-01" },   // uitgesteld tot januari: Sumbreak werkt op LinkedIn nog niet bij iedereen
  /* De eindshow (finale.html). Tot `start` toont het dashboard de uitslag van `datum` niet, en daarna pas als je de
     show hebt gezien, op "Toon de uitslag" tikt, of als het `openNa` uur later is. null = geen show, geen slot. */
  EINDSHOW: { datum: "2026-12-31", start: "2026-12-31T15:35:00+01:00", openNa: 3, duel: ["Matta", "Corne"],
    fotos: { Matta: "finale/matta.jpg", Bouw: "finale/bouw.jpg", Corne: "finale/corne.jpg", Jari: "finale/jari.jpg", Giyo: "finale/giyo.jpg", Cas: "finale/cas.jpg" } },   // foto's voor iedereen, bijv. { Matta: "finale/matta.jpg" }. Let op: die zijn dan openbaar. Leeg = zelf kiezen op het startscherm.
  SPELERS: ["Matta", "Bouw", "Corne", "Jari", "Giyo", "Cas"]
};
