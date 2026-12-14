/**
 * Tour de LinkedIn: kleine API op de Google Sheet.
 *
 *   GET  ?action=scores   → { ok, scores:[{Datum,Speler,Spel,Tijd,IngevoerdOp}], spelers:[{Naam,Startnummer,Actief}], spellen:[...] }
 *   POST (JSON als text/plain) { code, datum, scores:[{ speler:"Giyo", spel:"Wend", tijd:26 }, ...] }
 *        Wanneer een spel (zoals Sumbreak) meetelt, bepaalt SPEL_VANAF in site/config.js; het script accepteert elk spel uit SPELLEN.
 *        tijd getal = opslaan/overschrijven, null = bestaande tijd wissen. Wat er niet in staat, blijft zoals het was.
 *        Zo kan het dashboard per spel (alle spelers) of per speler (alle spellen) opslaan.
 *   GET  ?action=training&datum=2026-11-12&spel=Tango
 *        → { ok, versie:4, training:[{Datum,Speler,Dag,Tijd,Hints,Fouten,Spel}] } (zonder datum: alle dagen; zonder spel: Queens)
 *   POST { code, soort:"training", spel:"Queens"|"Tango"|"Sumbreak"|"Zip"|"Patches"|"Wend", datum, speler, dag:0-6, tijd, hints, fouten }
 *        Resultaat van een vaste trainingspuzzel. Eén per speler per spel per dagpuzzel per datum: het eerste blijft staan.
 *        Zonder spel is het Queens, zodat een dashboard dat nog in de cache van een browser zit blijft werken.
 *   POST { code, soort:"screenshots", ik:"Giyo", afbeeldingen:[{ mime:"image/jpeg", data:"<base64>" }, ...] }
 *        → { ok, uitslagen:[{ spel, tabblad:"Today"|"Yesterday"|"", regels:[{ naam, speler|null, tijd }] }] }
 *        Leest LinkedIn-leaderboards uit met Gemini (gratis sleutel uit Google AI Studio). Slaat niets op:
 *        het dashboard vult de tijden alleen vooraf in. "You" op de screenshot is de speler uit `ik`.
 *
 * De groepscode staat in Projectinstellingen → Scripteigenschappen als GROEPSCODE, nooit in de code.
 * Daar staat ook GEMINI_KEY voor het uitlezen van screenshots (en optioneel GEMINI_MODEL).
 * Optioneel in tab Spelers, kolom D "LinkedIn": de naam zoals LinkedIn hem toont. Die blijft in de Sheet.
 * Eenmalig: voer `installeer` uit vanuit de editor (maakt de tabs en haalt de scores van GitHub).
 */

var SPELLEN = ['Wend', 'Patches', 'Zip', 'Tango', 'Queens', 'Sumbreak'];
var STANDAARD_SPELERS = ['Matta', 'Bouw', 'Corne', 'Jari', 'Giyo', 'Cas'];
var CSV_URL = 'https://raw.githubusercontent.com/Gejgoossens/tour-de-linkedin/main/data/scores.csv';
var KOP_SCORES = ['Datum', 'Speler', 'Spel', 'Tijd', 'IngevoerdOp'];
var KOP_SPELERS = ['Naam', 'Startnummer', 'Actief'];
var KOP_TRAINING = ['Datum', 'Speler', 'Dag', 'Tijd', 'Hints', 'Fouten', 'IngevoerdOp', 'Spel'];
var TRAIN_SPELLEN = ['Queens', 'Tango', 'Sumbreak', 'Zip', 'Patches', 'Wend'];
var MAX_TIJD = 3600;
var GEMINI_MODEL = 'gemini-flash-latest';   // overschrijfbaar met scripteigenschap GEMINI_MODEL
var MAX_SCREENSHOTS = 8;

/* ===== web-app ===== */

function doGet(e) {
  var actie = (e && e.parameter && e.parameter.action) || 'scores';
  if (actie === 'training') return json_({ ok: true, versie: 4, training: leesTraining_(String((e.parameter && e.parameter.datum) || ''), trainSpel_(e.parameter && e.parameter.spel)) });
  if (actie !== 'scores') return json_({ ok: false, fout: 'Onbekende actie' });
  return json_({ ok: true, scores: leesScores_(), spelers: leesSpelers_(), spellen: SPELLEN });
}

function doPost(e) {
  var invoer;
  try {
    invoer = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, fout: 'Ongeldige invoer' });
  }

  var code = PropertiesService.getScriptProperties().getProperty('GROEPSCODE');
  if (!code) return json_({ ok: false, fout: 'Er is nog geen groepscode ingesteld in het script' });
  if (String(invoer.code || '').trim() !== code) return json_({ ok: false, fout: 'Verkeerde groepscode', code: 'groepscode' });

  if (invoer.soort === 'training') return postTraining_(invoer);
  if (invoer.soort === 'screenshots') return leesScreenshots_(invoer);

  var datum = String(invoer.datum || '');
  if (!/^\d{4}-\d\d-\d\d$/.test(datum) || isNaN(new Date(datum + 'T12:00:00').getTime())) {
    return json_({ ok: false, fout: 'Ongeldige datum' });
  }
  if (datum > vandaag_()) return json_({ ok: false, fout: 'De datum ligt in de toekomst' });

  var bekend = leesSpelers_().filter(function (s) { return s.Actief; }).map(function (s) { return s.Naam; });
  var lijst = invoer.scores;
  if (!Array.isArray(lijst) || lijst.length > 100) return json_({ ok: false, fout: 'Ongeldige invoer' });
  var wijzigingen = [], gezien = {};
  for (var i = 0; i < lijst.length; i++) {
    var item = lijst[i] || {};
    var speler = String(item.speler || '').trim(), spel = String(item.spel || '').trim(), t = item.tijd;
    if (bekend.indexOf(speler) < 0) return json_({ ok: false, fout: 'Onbekende speler: ' + speler });
    if (SPELLEN.indexOf(spel) < 0) return json_({ ok: false, fout: 'Onbekend spel: ' + spel });
    if (gezien[speler + '|' + spel]) return json_({ ok: false, fout: speler + ' staat dubbel bij ' + spel });
    gezien[speler + '|' + spel] = true;
    if (t === null || t === '' || t === undefined) { wijzigingen.push({ speler: speler, spel: spel, tijd: null }); continue; }
    t = Number(t);
    if (!(t >= 1 && t <= MAX_TIJD) || Math.round(t) !== t) {
      return json_({ ok: false, fout: speler + ', ' + spel + ': tijd moet een heel getal tussen 1 en ' + MAX_TIJD + ' seconden zijn' });
    }
    wijzigingen.push({ speler: speler, spel: spel, tijd: t });
  }
  if (!wijzigingen.length) return json_({ ok: false, fout: 'Geen tijden ingevuld' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ ok: false, fout: 'Het is even druk, probeer het opnieuw' });
  try {
    var resultaat = schrijf_(datum, wijzigingen);
    return json_({ ok: true, opgeslagen: resultaat.opgeslagen, gewist: resultaat.gewist });
  } finally {
    lock.releaseLock();
  }
}

/* ===== Training (Queens, Tango, Sumbreak, Zip, Patches en Wend) ===== */

/* rijen van vóór de Tango-training hebben geen spel: dat zijn Queens-resultaten */
function trainSpel_(waarde) {
  var spel = String(waarde || '').trim();
  return spel === '' ? 'Queens' : (TRAIN_SPELLEN.indexOf(spel) < 0 ? null : spel);
}

function postTraining_(invoer) {
  var datum = String(invoer.datum || '');
  if (!/^\d{4}-\d\d-\d\d$/.test(datum) || isNaN(new Date(datum + 'T12:00:00').getTime())) return json_({ ok: false, fout: 'Ongeldige datum' });
  /* alleen vandaag, met een dag speling voor tijdzones en een resultaat dat later alsnog wordt verstuurd */
  var dagen = Math.round((new Date(vandaag_() + 'T12:00:00') - new Date(datum + 'T12:00:00')) / 86400000);
  if (dagen < -1 || dagen > 2) return json_({ ok: false, fout: 'Deze datum is te oud of ligt in de toekomst', code: 'datum' });

  var spel = trainSpel_(invoer.spel);
  if (!spel) return json_({ ok: false, fout: 'Onbekend spel' });
  var speler = String(invoer.speler || '').trim();
  var bekend = leesSpelers_().filter(function (s) { return s.Actief; }).map(function (s) { return s.Naam; });
  if (bekend.indexOf(speler) < 0) return json_({ ok: false, fout: 'Onbekende speler: ' + speler });
  var dag = Number(invoer.dag), tijd = Number(invoer.tijd), hints = Number(invoer.hints || 0), fouten = Number(invoer.fouten || 0);
  if (!(dag >= 0 && dag <= 6) || Math.round(dag) !== dag) return json_({ ok: false, fout: 'Ongeldige dag' });
  if (!(tijd >= 1 && tijd <= 86400) || Math.round(tijd) !== tijd) return json_({ ok: false, fout: 'Ongeldige tijd' });
  if (!(hints >= 0 && hints <= 999) || !(fouten >= 0 && fouten <= 999)) return json_({ ok: false, fout: 'Ongeldige invoer' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ ok: false, fout: 'Het is even druk, probeer het opnieuw' });
  try {
    var al = leesTraining_(datum, spel).filter(function (r) { return r.Speler === speler && r.Dag === dag; })[0];
    if (al) return json_({ ok: true, bestond: true, resultaat: al });
    var blad = blad_('Training', KOP_TRAINING);
    var rij = blad.getLastRow() + 1;
    blad.getRange(rij, 1, 1, 1).setNumberFormat('@');
    blad.getRange(rij, 1, 1, KOP_TRAINING.length).setValues([[datum, speler, dag, tijd, Math.round(hints), Math.round(fouten), new Date().toISOString(), spel]]);
    return json_({ ok: true, bestond: false });
  } finally {
    lock.releaseLock();
  }
}

function leesTraining_(datum, spel) {
  var blad = blad_('Training', KOP_TRAINING);
  var laatste = blad.getLastRow();
  if (laatste < 2) return [];
  /* een blad van vóór de Tango-training heeft de kolom Spel nog niet */
  if (blad.getRange(1, KOP_TRAINING.length).getValue() === '') blad.getRange(1, KOP_TRAINING.length).setValue('Spel').setFontWeight('bold');
  return blad.getRange(2, 1, laatste - 1, KOP_TRAINING.length).getValues()
    .filter(function (r) { return r[0] !== '' && r[1] !== '' && r[3] !== '' && (!datum || datumTekst_(r[0]) === datum) && (!spel || trainSpel_(r[7]) === spel); })
    .map(function (r) {
      return { Datum: datumTekst_(r[0]), Speler: String(r[1]).trim(), Dag: Number(r[2]), Tijd: Number(r[3]), Hints: Number(r[4]) || 0, Fouten: Number(r[5]) || 0, Spel: trainSpel_(r[7]) || 'Queens' };
    });
}

/* ===== Screenshots uitlezen met Gemini ===== */

function leesScreenshots_(invoer) {
  var props = PropertiesService.getScriptProperties();
  var sleutel = props.getProperty('GEMINI_KEY');
  if (!sleutel) return json_({ ok: false, fout: 'Er is nog geen Gemini-sleutel ingesteld in het script (GEMINI_KEY)' });

  var beelden = invoer.afbeeldingen;
  if (!Array.isArray(beelden) || !beelden.length) return json_({ ok: false, fout: 'Geen screenshots meegestuurd' });
  if (beelden.length > MAX_SCREENSHOTS) return json_({ ok: false, fout: 'Maximaal ' + MAX_SCREENSHOTS + ' screenshots tegelijk' });
  for (var i = 0; i < beelden.length; i++) {
    var b = beelden[i] || {};
    if (!/^image\/(jpeg|png|webp)$/.test(String(b.mime)) || typeof b.data !== 'string' || !b.data || b.data.length > 5000000) {
      return json_({ ok: false, fout: 'Screenshot ' + (i + 1) + ' is geen bruikbare afbeelding' });
    }
  }

  var spelers = leesSpelersMetLinkedIn_().filter(function (s) { return s.Actief; });
  var namen = spelers.map(function (s) { return s.Naam; });
  var ik = namen.indexOf(String(invoer.ik || '').trim()) >= 0 ? String(invoer.ik).trim() : '';
  var spellen = SPELLEN;

  var prompt = [
    'Dit zijn screenshots van leaderboards van de dagelijkse LinkedIn-spellen. Lees elke screenshot uit.',
    'Per screenshot: het spel uit de titel ("Tango Leaderboard" → Tango; kies uit: ' + spellen.join(', ') + '),',
    'welk tabblad gekozen is ("Today" of "Yesterday"; anders "onbekend"), en per regel de naam en de tijd precies zoals ze er staan (bijvoorbeeld "0:32" of "1:05").',
    'Koppel elke naam aan een speler uit deze groep: ' + spelers.map(function (s) {
      return s.LinkedIn ? s.Naam + ' (' + s.LinkedIn + ')' : s.Naam;
    }).join(', ') + '.',
    'De groepsnamen zijn bijnamen, meestal afgeleid van voor- of achternaam. Elke speler staat hoogstens één keer op een screenshot; gebruik uitsluiting.',
    'De regel "You" krijgt speler "' + (ik || 'onbekend') + '". Lukt koppelen niet, gebruik dan "onbekend".',
    'Sla teksten als "No mistakes!", "No hints!" of "Top 5% today!" over. Verzin niets: staat er geen tijd, laat de regel weg.'
  ].join('\n');

  var schema = {
    type: 'ARRAY',
    items: {
      type: 'OBJECT',
      properties: {
        spel: { type: 'STRING', format: 'enum', enum: spellen.concat(['onbekend']) },
        tabblad: { type: 'STRING', format: 'enum', enum: ['Today', 'Yesterday', 'onbekend'] },
        regels: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              naam: { type: 'STRING' },
              speler: { type: 'STRING', format: 'enum', enum: namen.concat(['onbekend']) },
              tijd: { type: 'STRING' }
            },
            required: ['naam', 'speler', 'tijd']
          }
        }
      },
      required: ['spel', 'tabblad', 'regels']
    }
  };

  var delen = [{ text: prompt }];
  beelden.forEach(function (b) { delen.push({ inline_data: { mime_type: b.mime, data: b.data } }); });
  var model = props.getProperty('GEMINI_MODEL') || GEMINI_MODEL;
  var antwoord;
  try {
    antwoord = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': sleutel },
      payload: JSON.stringify({
        contents: [{ role: 'user', parts: delen }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: schema }
      }),
      muteHttpExceptions: true
    });
  } catch (err) {
    return json_({ ok: false, fout: 'Gemini is niet bereikbaar, probeer het opnieuw' });
  }

  var status = antwoord.getResponseCode();
  if (status === 429) return json_({ ok: false, fout: 'De gratis limiet van Gemini is even bereikt. Probeer het over een minuut opnieuw.' });
  if (status === 400 || status === 403) {
    console.error(antwoord.getContentText());
    return json_({ ok: false, fout: 'Gemini weigert de aanvraag (' + status + '). Klopt de GEMINI_KEY?' });
  }
  if (status !== 200) {
    console.error(antwoord.getContentText());
    return json_({ ok: false, fout: 'Gemini gaf een fout (' + status + '), probeer het opnieuw' });
  }

  var gelezen;
  try {
    var body = JSON.parse(antwoord.getContentText());
    var tekst = ((((body.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
    gelezen = JSON.parse(tekst);
  } catch (err) {
    return json_({ ok: false, fout: 'Gemini gaf een onleesbaar antwoord, probeer het opnieuw' });
  }
  if (!Array.isArray(gelezen)) return json_({ ok: false, fout: 'Gemini gaf een onleesbaar antwoord, probeer het opnieuw' });

  var uitslagen = gelezen.map(function (u) {
    u = u || {};
    var spel = spellen.indexOf(u.spel) >= 0 ? u.spel : null;
    var regels = (Array.isArray(u.regels) ? u.regels : []).map(function (r) {
      r = r || {};
      var naam = String(r.naam || '').trim().slice(0, 80);
      var speler = namen.indexOf(r.speler) >= 0 ? r.speler : null;
      if (/^(you|jij)$/i.test(naam)) speler = ik || null;   // niet aan het model overlaten
      return { naam: naam, speler: speler, tijd: tijdUitTekst_(r.tijd) };
    }).filter(function (r) { return r.naam && r.tijd; });
    return { spel: spel, tabblad: u.tabblad === 'Today' || u.tabblad === 'Yesterday' ? u.tabblad : '', regels: regels };
  });
  return json_({ ok: true, uitslagen: uitslagen });
}

/* "0:32" → 32, "1:05" → 65, "1:02:03" → 3723; onzin → null */
function tijdUitTekst_(v) {
  var m = String(v || '').trim().match(/^(?:(\d+):)?(\d{1,2}):(\d\d)$/);
  var t = m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : (/^\d+$/.test(String(v || '').trim()) ? Number(v) : NaN);
  return t >= 1 && t <= MAX_TIJD ? t : null;
}

/* Spelers plus de optionele kolom D "LinkedIn". Niet via doGet: de volledige namen blijven in de Sheet. */
function leesSpelersMetLinkedIn_() {
  var blad = blad_('Spelers', KOP_SPELERS);
  var laatste = blad.getLastRow();
  var linkedIn = {};
  if (laatste > 1 && blad.getLastColumn() >= 4) {
    blad.getRange(2, 1, laatste - 1, 4).getValues().forEach(function (r) {
      if (String(r[0]).trim() && String(r[3]).trim()) linkedIn[String(r[0]).trim()] = String(r[3]).trim();
    });
  }
  return leesSpelers_().map(function (s) { s.LinkedIn = linkedIn[s.Naam] || ''; return s; });
}

/* ===== Sheet lezen en schrijven ===== */

function schrijf_(datum, wijzigingen) {
  var blad = blad_('Scores', KOP_SCORES);
  var nu = new Date().toISOString();
  var laatste = blad.getLastRow();
  var data = laatste > 1 ? blad.getRange(2, 1, laatste - 1, 3).getValues() : [];
  var rijVan = {};
  data.forEach(function (r, i) {
    if (datumTekst_(r[0]) === datum) rijVan[String(r[1]).trim() + '|' + String(r[2]).trim()] = i + 2;
  });

  var opgeslagen = 0, gewist = [], nieuw = [];
  wijzigingen.forEach(function (w) {
    var rij = rijVan[w.speler + '|' + w.spel];
    if (w.tijd === null) {
      if (rij) gewist.push(rij);
    } else if (rij) {
      blad.getRange(rij, 4, 1, 2).setValues([[w.tijd, nu]]);
      opgeslagen++;
    } else {
      nieuw.push([datum, w.speler, w.spel, w.tijd, nu]);
    }
  });
  if (nieuw.length) {
    var start = blad.getLastRow() + 1;
    var bereik = blad.getRange(start, 1, nieuw.length, KOP_SCORES.length);
    blad.getRange(start, 1, nieuw.length, 1).setNumberFormat('@');
    bereik.setValues(nieuw);
    opgeslagen += nieuw.length;
  }
  gewist.sort(function (a, b) { return b - a; }).forEach(function (rij) { blad.deleteRow(rij); });
  return { opgeslagen: opgeslagen, gewist: gewist.length };
}

function leesScores_() {
  var blad = blad_('Scores', KOP_SCORES);
  var laatste = blad.getLastRow();
  if (laatste < 2) return [];
  return blad.getRange(2, 1, laatste - 1, KOP_SCORES.length).getValues()
    .filter(function (r) { return r[0] !== '' && r[1] !== '' && r[2] !== '' && r[3] !== ''; })
    .map(function (r) {
      var op = r[4] instanceof Date ? r[4].toISOString() : String(r[4] || '');
      return { Datum: datumTekst_(r[0]), Speler: String(r[1]).trim(), Spel: String(r[2]).trim(), Tijd: Number(r[3]), IngevoerdOp: op };
    });
}

function leesSpelers_() {
  var blad = blad_('Spelers', KOP_SPELERS);
  var laatste = blad.getLastRow();
  if (laatste < 2) return [];
  return blad.getRange(2, 1, laatste - 1, KOP_SPELERS.length).getValues()
    .filter(function (r) { return String(r[0]).trim(); })
    .map(function (r) {
      var actief = r[2] === '' || r[2] === true || /^(ja|true|1|x)$/i.test(String(r[2]).trim());
      return { Naam: String(r[0]).trim(), Startnummer: Number(r[1]) || null, Actief: actief };
    })
    .sort(function (a, b) { return (a.Startnummer || 999) - (b.Startnummer || 999); });
}

/* ===== eenmalige installatie (uitvoeren vanuit de editor) ===== */

function installeer() {
  var scores = blad_('Scores', KOP_SCORES);
  if (scores.getLastRow() > 1) throw new Error('Tab Scores bevat al data. Leeg hem eerst als je opnieuw wilt importeren.');
  var tekst = UrlFetchApp.fetch(CSV_URL).getContentText('UTF-8');
  var rijen = Utilities.parseCsv(tekst).slice(1).filter(function (r) { return r[0]; })
    .map(function (r) { return [r[0], r[1], r[2], Number(r[3]), r[4] || '']; });
  scores.getRange('A:A').setNumberFormat('@');
  scores.getRange('E:E').setNumberFormat('@');
  if (rijen.length) scores.getRange(2, 1, rijen.length, KOP_SCORES.length).setValues(rijen);

  var spelers = blad_('Spelers', KOP_SPELERS);
  if (spelers.getLastRow() < 2) {
    var lijst = STANDAARD_SPELERS.map(function (n, i) { return [n, i + 1, true]; });
    spelers.getRange(2, 1, lijst.length, 3).setValues(lijst);
    spelers.getRange(2, 3, lijst.length, 1).insertCheckboxes();
  }
  Logger.log(rijen.length + ' scores geïmporteerd. Vergeet niet GROEPSCODE in te stellen bij Scripteigenschappen.');
}

/* ===== hulpjes ===== */

function blad_(naam, kop) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var blad = ss.getSheetByName(naam);
  if (!blad) {
    blad = ss.insertSheet(naam);
    blad.getRange(1, 1, 1, kop.length).setValues([kop]).setFontWeight('bold');
    blad.setFrozenRows(1);
  }
  return blad;
}

function datumTekst_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v).trim().slice(0, 10);
}

function vandaag_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
