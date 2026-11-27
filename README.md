# Leo og Mattesauene

Førsteperson-skytespill i nettleseren der Leo løser mattestykker (4. trinn) ved å skyte riktig sau eller appelsin.

## Kjør spillet
Dobbeltklikk `index.html` (Chrome/Edge anbefales). Krever internett første gang (Three.js lastes fra cdnjs).
Offline: legg `three.min.js` (r128) i `lib/three.min.js`, så brukes den automatisk.

## Spille på iPad (eller mobil/nettbrett)
iPad kan ikke åpne filen direkte, så spillet må serveres:
1. På PC-en: dobbeltklikk `start-server.bat` (eller `node start-server.js`).
2. Skriv inn adressen som vises (f.eks. `http://192.168.1.23:8080`) i Safari på iPaden. PC og iPad må være på samme wifi.
3. Hold iPaden på tvers. For fullskjerm: Del → «Legg til på Hjem-skjerm».

Alternativt kan hele mappen legges på en vanlig nettside-vert (Netlify, GitHub Pages e.l.), siden spillet ikke trenger noen bygging.

**Berøringsstyring:** venstre tommel (flytende joystick) går, dra på høyre side for å se deg rundt, trykk på en sau/appelsin/blinken for å skyte rett på den, SKYT-knappen skyter rett frem, ⬆ hopper, ⏸ pause, 🔊 lyd.

## Slik spilles det (PC)
- **Vanlige stykker** (`7 × X = 42`): skyt sauen med riktig tall over seg.
- **Delestykker** (`6 ÷ 3 = X`): Leo kommer til en skytebane med f.eks. 6 appelsiner på rad, uten tall. Skyt så mange appelsiner som svaret er (2). De skutte blir blå, og et blått tall dukker opp i stedet for X så man ser regnestykket med antallet man har skutt. Skyt igjen på en appelsin for å angre. Skyt til slutt blinken «Svaret er avgitt».
- 12 oppgaver per runde, vanskeligheten øker. Stjerner etter antall feil.
- Styring: WASD gå, mus sikt, klikk skyt, mellomrom hopp, M lyd av/på, Esc/P pause.
  Hvis musen ikke kan låses: piltaster sikter, F skyter.

## Filer
- `js/math.js` – oppgavegenerator (typer, nivåer, svaralternativer)
- `js/game.js` – 3D-verden, sauer, appelsiner, blink, skyting, spillflyt
- `js/audio.js` – lydeffekter (WebAudio)
- `style.css` – HUD og menyer
