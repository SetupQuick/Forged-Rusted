# Předání projektu: Zimní chata – vánoční úniková hra pro tátu

Tento soubor shrnuje vše, co vzniklo v předchozím chatu, aby se dalo plynule pokračovat jinde.
Pro Clauda v novém chatu: přečti si celý soubor, pak složky `zimni-chata-3d/` (hlavní) a `zimni-chata/` (starší 2D verze).

## O co jde
- Dárek k Vánocům: puzzle / escape-room hra do mobilu pro tátu (Android, hraje se **na šířku**).
- Táta naskenuje QR kód pod stromečkem, nainstaluje si hru jako aplikaci (PWA) a hraje.
- Vše **česky**. Táta miluje hlavolamy a má jich spoustu, takže hádanky mají být **těžší**, ne na 5 minut.
- Hra musí **sama ukládat postup** (autosave po každé akci) a fungovat **offline**, bez adresního řádku prohlížeče.
- Osobní obsah: rodinné fotky a otázky, na které táta zná odpověď sám (nesmí potřebovat pomoc rodiny).

## Rozhodnutí, která uživatel udělal
- **Žádný server ani zapnutý PC.** Hra je statická (HTML/JS). Stačí bezplatný hosting (GitHub Pages / Netlify / Cloudflare Pages)
  pro první stažení a aktualizace. Po instalaci běží z telefonu offline kdykoli. (Hosting + QR kód nastavit až bude hra hotová.)
- **Pohyb:** hráč **stojí uprostřed místnosti** a jen se **rozhlíží přejetím prstu**. Klepnutím na nábytek/věc se kamera přiblíží.
  Žádné chození ani kolize. Tlačítko „▾ Zpět“ vrací doprostřed.
- **Mechaniky jako v únikovce:** krabičky, které se musí „prokouknout“, klíče a zámky, lupa, UV / modré světlo odhalující skrytý text,
  kódy schované pod věcmi, **otáčení předmětů ve 3D jako v Resident Evilu**, víc místností.
- **Realistický vzhled**, ne kreslený (uživatel výslovně chtěl odejít od „kreslené“ grafiky; stromek dřív „vypadal hrozně“).
- **Návod (tutoriál)** se snadnou úvodní hádankou na začátku – HOTOVO.
- **Prázdný inventář nemá být vidět** – HOTOVO (inventář se ukáže, až hráč něco má).
- Uživatel zvažuje **nafotit svůj dům**, aby místnosti vypadaly jako u nich doma (fotky zatím neposlal).

## Stav: 3D verze `zimni-chata-3d/` (hlavní, rozpracovaná)
Technika: three.js r160 (lokálně ve `vendor/`, importmap, žádný build), ES moduly, PWA (manifest fullscreen + landscape, service worker).
Spuštění pro vývoj: ve složce `zimni-chata-3d` spustit `python -m http.server 8766` a otevřít http://localhost:8766/.

Soubory:
- `index.html` – UI vrstvy: horní lišta (název místnosti, **?** nápověda, ↺ reset), `#back`, `#mode`, `#toast`, `#pop`, `#inv`,
  `#ring` (blikající kroužek návodu), `#coach` (karta návodu), `#inspect` (prohlížení předmětu), `#panel`, `#intro`, `#rotate`.
- `style.css` – styly. `#inv:empty { display:none }`.
- `js/tex.js` – procedurální textury (dřevo bez suků, tapeta, látka, omítka, text na kartičkách, SVG→textura, gradient pro falešné AO).
- `js/build.js` – stavba světa: `buildWorld(scene)` vrací `W` (anim, uv, hot, lights, parts, shadowLights).
  - Obývák 5×5 m: krb z cihel s otvorem a ohněm (sprity), římsa, punčochy (v červené je **klíček**), svíčky, obraz, **váza**;
    stromek (jedle z instancovaných jehličnatých výhonků, koule, světýlka); okno s noční krajinou, závěsy; psací stůl se **zamčenou zásuvkou**
    (uvnitř UV baterka a lupa), lampa; hlavní dveře s UV nápisem; stolek s fotkou (mikrotext); věšák; knihovna s **tajnou krabičkou**;
    kyvadlové hodiny; dveře do dílny s **visacím zámkem**; pohovka a křeslo (glTF modely); falešné AO v koutech.
  - Dílna (x −7.6…−2.6): ponk, svěrák, děrovaná deska se siluetami nářadí, lístek „pokračování příště…“. **Zatím nepředělaná na realistický vzhled.**
  - Předměty pro inspektor: `makeVase`, `makeUVLamp`, `makeLupa`, `makeNote`, `makeKey`, `makePuzzleBox`.
- `js/main.js` – stav a ukládání (`localStorage` klíč `zimni-chata-3d-v1` + záloha `.bak`, ukládá i při `pagehide`/`visibilitychange`),
  kamera (`centerCam`, `lookAt`, `goClose`, `goCenter`, `CLOSE` = přiblížení), tažení prstem s doběhem, `HOT` = co dělá klepnutí,
  inventář (`ITEMS`, Prohlédnout / Použít), UV režim, lupa, zámek, inspektor (2. WebGL renderer, otáčení, pinch zoom, klepání na části),
  **návod `TUT`** (7 kroků, události `tut('look'|'close:krb'|'pickup:klicek'|'inspect:klicek'|'inspectClose'|'center'|'unlock')`),
  stíny (`shadowMap.autoUpdate=false`, přepočet jen při pohybu), env map (RoomEnvironment), `window.__game` pro testy.
- `sw.js` – offline cache, **při každé změně zvýšit verzi** (teď `zimni-chata-3d-v4`) a doplnit nové soubory do `FILES`.
- `assets/tex/` (podlaha, cihly – PBR), `assets/models/` (GlamVelvetSofa, ChairDamaskPurplegold – CC BY 4.0, Wayfair),
  `assets/CREDITS.md` (autorství – nutno zachovat).

### Průchod 3D prototypem (řešení)
1. **Návod:** rozhlédnout se → klepnout na krb → červená punčocha → klíček → prohlédnout (visačka „STŮL ↓“) → Zpět → klíček Použít na zásuvku.
2. V zásuvce: UV baterka + lupa.
3. Kód zámku dílny **7149**: 7 = dno vázy (otočit v inspektoru), 1 = mikrotext na fotce (lupa), 4 = UV nápis nad hlavními dveřmi,
   9 = lísteček z tajné krabičky (šoupátka v pořadí: horní lišta → spodní deska → víko).
4. Dílna = konec prototypu.

## Stav: 2D verze `zimni-chata/` (hotová, starší)
Kompletně hratelná 2D únikovka (PWA, offline, autosave). Hlavolamy: posuvné 15, šuplík a zápisník, hodiny 4:15, knihy s římskými letopočty,
rodinné album (fotky + otázky z `config.js`, nápověda a po 3 pokusech odpověď), stromek „lights-out“, rotace obrazu 4×4,
trezor 🔔⭐🎁❄️🕯️ = 83461, kryptex SVETLO přes knižní šifru. Personalizace v `config.js` (`DAREK`: osloveni, zprava, podpis, album…).
Spoilery v `zimni-chata/README.md`. Hlavolamy a personalizaci je plán přenést do 3D verze.

## Co zbývá (TODO)
1. Předělat na realistický vzhled zbytek: obraz nad krbem, vázu, dárky pod stromkem, knihy, hodiny a **celou dílnu**.
2. Plná hra: ~3 místnosti (obývák, dílna, půda), přenést hlavolamy z 2D verze + nové únikovkové
   (dílna: děrovaná deska, svěrák, pojistková skříň, směrový zámek; půda: tma a baterka, písmenkový zámek, zrcadlové písmo, hrací skříňka, závěrečný klíč).
3. Přenést personalizaci (album, věnování, podpis) z `zimni-chata/config.js`.
4. Až budou: **fotky domu** (každá stěna zepředu, rohy, typické věci, rozměry + náčrtek; 2–3 místnosti) → textury / kopie domu.
5. Od uživatele chybí: rodinné fotky + otázky + odpovědi + nápovědy do alba, podpis (`[tvoje jméno]`).
6. Nakonec: hosting (GitHub Pages / Netlify), QR kód, test na skutečném Androidu (výkon – případně snížit stíny).

## Poznámky k testování
- Testováno Playwrightem (Pixel 7 na šířku). WebGL bez GPU přes SwiftShader: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` (pomalé, FPS nevypovídá o telefonu).
- Pomocníci v konzoli: `__game.lookAt(yaw,pitch)`, `__game.goClose('stromek')`, `__game.screenOfHot('zasuvka')`, `__game.S` (stav).
- Původní git repozitář: `SetupQuick/Forged-Rusted`, větev `ccr-4c87ff84-xh68ke` (hra tam leží jen dočasně, repo je jinak Unity projekt).
