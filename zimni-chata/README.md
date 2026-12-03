# Zimní chata – vánoční únikovka 🎄

Úniková hra (escape room) do mobilu, celá v češtině. Jedna místnost, devět na sebe navazujících hlavolamů:

| Kde | Hlavolam | Odměna |
|---|---|---|
| Krabička na stole | posuvný obrázek 3×3 | malý klíček + kartička ⭐ 3 |
| Zásuvka stolu | odemknout klíčkem | dědečkův zápisník s nápovědami |
| Kyvadlové hodiny | nastavit správný čas (hádanka ze zápisníku) | kartička 🔔 8 |
| Knihovna | seřadit knihy podle roku vydání | kartička ❄️ 6 + skryté heslo |
| Rodinné album (křeslo) | otázky k rodinným fotkám | kartička 🎁 4 |
| Stromeček | „zhasínání světel“: žárovka přepíná i sousedy | kartička 🕯️ 1 |
| Obraz nad krbem | natočit 9 dílků obrazu | odhalí trezor |
| Trezor | kód z kartiček podle symbolů na dvířkách | kryptex |
| Kryptex | šestipísmenné heslo z knihovny | klíč od dveří |

Postup se ukládá automaticky v telefonu. Hra funguje i bez internetu. Tlačítko 💡 dává dvoustupňovou nápovědu k dalšímu kroku.

<details><summary>Řešení (spoilery!)</summary>

hodiny 7:15 · knihy 1823 → 1925 · kód trezoru 83461 (bez alba 8361) · kryptex KOLEDA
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
