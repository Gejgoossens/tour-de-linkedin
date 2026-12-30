# Tour de LinkedIn

Dashboard dat onze dagelijkse LinkedIn-spellen (Wend, Zip, Patches, Tango, Queens, en vanaf januari 2027 Sumbreak) bijhoudt als een wielerronde: etappes, truien, klassementen en statistieken. Onder Trainen staan oefenversies van Queens, Tango, Sumbreak, Zip, Patches en Wend, gebouwd op de echte LinkedIn-puzzels. Scores worden ingevoerd via het dashboard en opgeslagen in een Google Sheet.

Zie [docs/PLAN.md](docs/PLAN.md) voor de opzet en de planning.

## Structuur

| Map | Inhoud |
|-----|--------|
| `site/` | Statisch dashboard, wordt gepubliceerd op GitHub Pages |
| `apps-script/` | Google Apps Script dat de Sheet leest en beschrijft |
| `scripts/` | Hulpscripts, zoals de eenmalige Excel-migratie en de tests van de trainingspuzzels (`node scripts/test_kronen.js`, `node scripts/test_tango.js`, `node scripts/test_sumbreak.js`, `node scripts/test_zip.js`, `node scripts/test_patches.js`, `node scripts/test_wend.js`) en van de eindshow (`node scripts/test_finale.js`) |
| `data/` | `scores.csv` met alle scores; de Pages-workflow zet een kopie in de site |
| `docs/` | Plan, setup-handleiding en het oorspronkelijke ontwerp |

## Lokaal draaien

Start de server vanuit de repo-map (niet vanuit `site/`), zodat het dashboard `data/scores.csv` kan vinden:

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Open daarna <http://127.0.0.1:8000/site/>. Instellingen (straftijd, volgorde van spelers en spellen, later de Apps Script-URL) staan in `site/config.js`.

## Deployen

Elke push naar `main` die `site/` of `data/` raakt, publiceert `site/` (plus `data/scores.csv`) automatisch via GitHub Actions naar GitHub Pages.

## Eindshow

`site/finale.html` speelt de laatste etappe van een Tour na, met de uitslag per spel. De datum, de starttijd en het duel staan bij `EINDSHOW` in `site/config.js`. Tot de starttijd toont het dashboard de uitslag van die dag niet; invoeren kan wel. De data in de Google Sheet zelf is niet afgeschermd. Oefenen kan met `finale.html?proef` (verzonnen uitslag), maar alleen op een lokale server: op de website zelf doet `?proef` niets. Foto's kies je op het startscherm (dan blijven ze op dat apparaat) of zet je voor iedereen bij `EINDSHOW.fotos`; die zijn dan openbaar. De volgorde van de spellen wordt zo gekozen dat er in het laatste spel, als het kan, een aftelfinale om het geel loopt. Dat laatste spel gaat in twee ritten: eerst iedereen behalve het duel, om plek vier, daarna het duel zelf. Beide ritten krijgen dezelfde grote aftelklok. "Verder" werkt op elk moment; in de proefrit springt een tik op de voortgangsbalk naar die scène.

Het commentaar en het publiek zitten in `site/finale/stem.bin`. De zinnen staan in `scripts/commentaar_teksten.py`; opnieuw opnemen gaat met `scripts/maak_commentaar.py`, `maak_publiek.py` en `pak_commentaar.py`.
