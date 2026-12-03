# Zimní chata – vánoční únikovka 🎄

Úniková hra (escape room) do mobilu, celá v češtině. Jedna místnost, devět na sebe navazujících hlavolamů:

| Kde | Hlavolam | Odměna |
|---|---|---|
| Krabička na stole | posuvná „patnáctka“ 4×4 | malý klíček + kartička ⭐ |
| Zásuvka stolu | odemknout klíčkem | dědečkův zápisník se stopami |
| Kyvadlové hodiny | pozorovací hádanka (počítání věcí v místnosti) | kartička 🔔 |
| Knihovna | seřadit knihy podle letopočtů v římských číslicích | kartička ❄️ + pořadí knih pro šifru |
| Rodinné album (křeslo) | otázky k rodinným fotkám | kartička 🎁 |
| Stromeček | 15 žárovek, každá přepíná i sousedy | kartička 🕯️ |
| Obraz nad krbem | natočit 16 dílků obrazu | odhalí trezor |
| Trezor | kartičky mají číslice zašifrované (√9, 2³, 3!…) | kryptex + knižní šifra |
| Kryptex | knižní šifra kniha–slovo–písmeno | klíč od dveří |

Odhadovaná doba hraní pro zkušeného luštitele: zhruba 1,5–3 hodiny.

Postup se ukládá automaticky v telefonu. Hra funguje i bez internetu. Tlačítko 💡 dává dvoustupňovou nápovědu k dalšímu kroku.

<details><summary>Řešení (spoilery!)</summary>

hodiny 4:15 (2 svíčky × 2 punčochy, 3 dárky) · knihy 1823 → 1925 · kód trezoru 83461 (bez alba 8361) · kryptex SVETLO
</details>

## Osobní věnování a rodinné fotky

Všechno osobní je v souboru **`config.js`**:

- texty na úvodní obrazovce a dopis na konci,
- **rodinné album**: fotky (do složky `fotky/`), otázky, uznávané odpovědi a nápověda.
  Fotky z alba visí i na zdi nad křeslem. Po několika špatných pokusech album odpověď prozradí,
  takže se hráč nikdy nezasekne. Prázdné album = rodinný koutek zmizí a trezor má 4 číslice.
- volitelně fotka místo obrázku na krabičce, místo obrazu nad krbem a fotka u dopisu.

Fotky stačí kolem 1000 px na delší straně (JPG do ~300 kB), aby se hra rychle stahovala.

## Vyzkoušení na počítači

```bash
cd zimni-chata
python3 -m http.server 8000
# otevři http://localhost:8000
```

## Jak to dostat k tátovi

1. Nahraj složku na libovolný statický hosting s HTTPS (např. GitHub Pages).
2. Z adresy hry vygeneruj QR kód a vytiskni ho na přáníčko.
3. Táta naskenuje QR kód na Androidu, otevře se v Chromu a dá „Nainstalovat“ / „Přidat na plochu“.
   Pak má ikonu „Zimní chata“ jako normální aplikaci.

Po každé úpravě hry zvyš verzi `CACHE` v `sw.js`, aby si telefon stáhl novou verzi.
