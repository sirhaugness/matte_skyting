# Leo og Mattesauene

Førsteperson-skytespill i nettleseren der Leo løser mattestykker (4. trinn) ved å skyte riktig sau, appelsin eller mynt.

## Kjør spillet
Dobbeltklikk `index.html` (Chrome/Edge anbefales). Krever internett første gang (Three.js lastes fra cdnjs).
Offline: legg `three.min.js` (r128) i `lib/three.min.js`, så brukes den automatisk.
Spillet ligger også på GitHub Pages (se repoet).

## Spille på iPad (eller mobil/nettbrett)
Åpne adressen til GitHub Pages i Safari, eller kjør `start-server.bat` på PC-en og skriv inn adressen som vises (samme wifi). Hold iPaden på tvers.
**Berøringsstyring:** venstre tommel (flytende joystick) går, dra på høyre side for å se deg rundt, trykk på en sau/appelsin/mynt/blink for å skyte rett på den (virker også på venstre side). SKYT skyter rett frem, ⬆ hopper, 🔫 bytter våpen, ⏸ pause (med Meny, Våpen og Lyd).

## Oppgavetyper
Velges på startsiden (minst én). Hver valgte type er en blokk med 5 oppgaver med økende vanskelighet (typene kommer i tilfeldig rekkefølge).

| Type | Hva |
|---|---|
| ➕ Pluss, ➖ Minus, ✖️ Gange | Regnestykke med X. Skyt sauen med riktig tall. |
| ➗ Dele | `6 ÷ 3 = X`: skytebane med 6 appelsiner. Skyt så mange som svaret er (de blir blå, og tallet i stykket teller opp). Skyt så blinken «Svaret er avgitt». |
| 🔢 Tallmønster | `4, 8, 12, X`: steg er minst 3. Skyt sauen med tallet som mangler. |
| 💰 Penger | `X kr = 35 kr`: mynter og sedler på skytebanen. Skyt dem som blir 35 kr (summen telles opp), og så blinken. |

## Poeng
Per oppgave, maks 100 (maks 500 per type i en runde):
- **Nøyaktighet:** 50 poeng, **−25 for hver feil** (kan bli negativt).
- **Fart:** opptil 50 poeng. Full bonus innenfor «par»-tiden (45 % av tidsgrensen), synker til 0 ved dobbel tidsgrense.
- Tid og poeng vises live på skjermen mens du spiller, men det kommer ingen melding etter hver enkelt oppgave.
- **Etter hver blokk på 5 oppgaver** kommer en resultatskjerm som blir stående til du trykker videre: en **bar fra Elendig til Perfekt** viser samlet score for blokken, sammen med antall riktige første gang, tid og eventuelt nytt våpen. Etter siste blokk vises også en oppsummering av hele runden.
- Highscore per oppgavetype vises på startsiden (lagres i nettleseren).

## Våpen (premier)
Hver oppgavetype har et våpen som premie: Solstråle (Pluss), Isblaster (Minus), Rakettkaster (Gange), Appelsinkanon (Dele), Regnbuekanon (Tallmønster), Gullpistolen (Penger).
**Krav:** alle 5 oppgavene av typen riktig første gang (0 feil) **og** hver innenfor tidsgrensen.
Våpenet vinnes **med en gang** blokken er ferdig, velges automatisk, brukes i de neste oppgavene og huskes (lagres i nettleseren) til neste gang.

Hvert våpen har egne effekter: prosjektiler med spor, sprut som blir liggende på bakken (f.eks. gullkladd fra Gullpistolen, appelsinjuice, frost, sot), kameraristing for raketten, og glitter/glød og snurrende deler på selve våpenet.

Tidsgrenser (sekunder, nivå 1 / 2 / 3): Pluss 9/12/18, Minus 10/13/20, Gange 8/10/12, Tallmønster 12/15/18, Dele 8 + 1,5 × svaret, Penger 10 + 3 × antall penger i løsningen + 2 × nivå.

Velg våpen med **🔫-knappen** på startsiden, i pausemenyen og på sluttskjermen, eller i spillet med **Q/E** eller tallene **1–7** (🔫-knappen på berøring).

## Tilbake til startmenyen
Trykk **Esc** (PC) eller **⏸** (berøring) og velg **🏠 Meny**. Pausemenyen har også Fortsett, Våpen og Lyd.

## Styring (PC)
WASD gå, mus sikt, klikk skyt, mellomrom hopp, Q/E bytt våpen, M lyd av/på, Esc/P pause.
Hvis musen ikke kan låses: piltaster sikter, F skyter.

## Bilder
- `img/leo-ansikt.png` (1024×1024) og `img/leo-ansikt-512.png`: tegneseriefigur av Leo med gjennomsiktig bakgrunn. `img/leo-ansikt.svg` er kilden (vektor).

## Filer
- `js/math.js` – oppgavegenerator, tidsgrenser og poengformel
- `js/game.js` – 3D-verden, sauer, skytebane, skyting, spillflyt
- `js/weapons.js` – våpendata og 3D-modeller
- `js/menu.js` – startmeny, våpenvalg og sluttskjerm
- `js/store.js` – lagring (highscore, våpen, valgte typer) i localStorage
- `js/audio.js` – lydeffekter (WebAudio)
- `style.css`, `index.html`
