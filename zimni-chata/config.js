// ===================================================================
//  OSOBNÍ NASTAVENÍ DÁRKU – tady si uprav texty a fotky podle sebe.
//  (Stačí měnit text mezi uvozovkami / zpětnými apostrofy.)
//  Fotky dej do složky „fotky/“ a napiš sem jejich název.
// ===================================================================
self.DAREK = {
  // Zobrazí se na úvodní obrazovce: „Vánoční únikovka pro …“
  proKoho: 'nejlepšího tátu na světě',

  // Oslovení v dopise na konci hry
  osloveni: 'Milý tati,',

  // Dopis, který se ukáže po útěku z chaty. Každý odstavec do <p>…</p>.
  zprava: `
    <p>tenhle hlavolam nikde nekoupíš. Existuje jen jednou na světě a jenom pro tebe.</p>
    <p>Děkuju, že jsi mě odmalička učil nevzdávat to, když něco nejde hned.
       Doufám, že tě chata potrápila přesně tak, jak to máš rád.</p>
    <p>Krásné Vánoce!</p>
  `,

  // Podpis pod dopisem
  podpis: 'S láskou, [tvoje jméno]',

  // -----------------------------------------------------------------
  //  RODINNÉ ALBUM – leží v křesle, fotky visí i na zdi nad ním.
  //  Na každou stránku jedna fotka a jedna otázka.
  //
  //  Tipy na otázky, které táta zvládne SÁM (bez volání rodině):
  //   • odpověď je vidět na fotce (číslo dresu, nápis na ceduli, počet lidí, barva auta…)
  //   • nebo ji zná ze svých vzpomínek (jméno psa, kam jste jezdili, jeho přezdívka…)
  //
  //  odpovedi  – všechny varianty, které se mají uznat (velká/malá písmena
  //              a háčky/čárky nevadí, „Žeryk“ = „zeryk“)
  //  napoveda  – když neví, tohle ho má navést (ideálně na něco na fotce)
  //  Po několika špatných pokusech hra odpověď nakonec prozradí, takže se nikdy nezasekne.
  // -----------------------------------------------------------------
  album: [
    {
      fotka: 'fotky/ukazka-1.svg',
      popisek: 'Ukázka – sem patří vaše fotka',
      otazka: 'Jaké číslo je napsané na této fotce?',
      odpovedi: ['12', 'dvanáct'],
      napoveda: 'Podívej se do pravého dolního rohu fotky.',
    },
    {
      fotka: 'fotky/ukazka-2.svg',
      popisek: 'Ukázka – třeba „Dovolená 2015“',
      otazka: 'Kolik stromků je na fotce?',
      odpovedi: ['3', 'tři'],
      napoveda: 'Spočítej zelené trojúhelníky.',
    },
    {
      fotka: 'fotky/ukazka-3.svg',
      popisek: 'Ukázka – třeba „Náš první pes“',
      otazka: 'Jakou barvu má domeček na fotce?',
      odpovedi: ['červenou', 'červená', 'cervena'],
      napoveda: 'Barva střechy i stěn je stejná.',
    },
  ],

  // Volitelné fotky jinde ve hře (nech prázdné '' = použije se kreslený obrázek):
  fotkaKrabicka: '',  // obrázek posuvného hlavolamu na krabičce (nejlépe čtvercová)
  fotkaObraz: '',     // obraz nad krbem, jehož dílky se otáčejí (čtvercová, ať nejsou rohy stejné)
  fotkaKonec: '',     // fotka u dopisu na konci hry
};
