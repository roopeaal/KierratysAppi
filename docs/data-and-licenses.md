# Aineistot ja lisenssit

- **Open Food Facts ja muut Open Facts -tuotetietokannat:** yhteisön tuotetietoa,
  ODbL 1.0 -tietokanta ja DbCL-sisältö. Tuote ja pakkausosat voivat puuttua.
  Lähde ja lisenssi säilytetään kenttien provenienssissa. Mahdollisten
  tuotekuvien oikeudet käsitellään erikseen; kuvien oikeuksia ei johdeta tietokannasta.
  [Offline-pakkaushavainnot](../mobile/app/assets/data/fi-package-observations.json)
  ovat erillinen, [ODbL 1.0 / DbCL -lisensoitu](https://world.openfoodfacts.org/data)
  aineisto: © Open Food Facts contributors, 93 Suomen markkinoiden kuluttajakoodia,
  223 osaa, tarkistuspäivä 23.11.2026. Kukin havainto sisältää lähde-URL:n, revision
  ja osan tunnisteen. Aineisto ei takaa osien oikeellisuutta eikä täydellistä kattavuutta.
  [Lisäaineiston](../mobile/app/assets/data/fi-package-observations-supplement.json)
  818 koodia ja 976 havaintoa tulevat erillisestä, SHA-256-lukitusta
  [Suomi-poiminnasta](https://huggingface.co/datasets/openfoodfacts/product-database/tree/78fb4b08169339dfdd9f3d5c581715800e6dc796).
  Riveistä säilytetään vain yksilöitävät osat, joiden materiaalimerkintä
  tukee ohjetta. Paperi- tai kartonkiosan muotoa ei arvata. Panttiepäilyt,
  ristiriitaiset lähteet ja erillinen vertailujoukko eivät kuulu lisäaineistoon.
  Molempien havaintoaineistojen tietokanta- ja sisältölisenssit sallivat
  uudelleenkäytön ilmoitetuin ODbL/DbCL-ehdoin; attribuutio ja mahdolliset
  share-alike-velvoitteet säilytetään. Lisenssi ei varmista tuotteen tietyn
  variantin pakkausta eikä tee osaluettelosta täydellistä. Havaintojen
  `partial`- ja `community`-tila säilyy erillään yksittäin tarkistetuista
  varianteista.
  Rajaus ja lähteiden tarkistussummat: [tuontiskripti](../scripts/data/stage-assessment-packaging.py).
- **Tarkistetut pakkaushavainnot:** `6415600502078`, Coca-Cola Zero Sugar,
  1,5 l pantillinen muovipullo, tarkistettu 2026-11-19
  [S-kauppojen tuotetiedosta](https://www.s-kaupat.fi/tuote/coca-cola-zero-sugar-virvoitusjuoma-muovipullo-1-5-l/6415600502078).
  Tämä on yksittäinen, omin sanoin kirjattu havainto, ei kaupan tuotetietokanta.
  Mukana ei ole tuotekuvaa, kuvaustekstiä eikä tietoja korkista tai etiketistä.
  Havainto on erillään OFF-aineistosta; Palpa on palautusohjeen lähde.
  Lisäksi kolme suomalaisen vähittäispakkauksen OFF-havaintoa on rajattu
  valmistajan sivulta ristiintarkistettuihin osiin (25.11.2026):
  [riisipuuro 6412000034840](https://www.saarioinen.fi/tuotteet/laktoositon-riisipuuro-270-g/),
  [lihakaalilaatikko 6412000030149](https://www.saarioinen.fi/tuotteet/lihakaalilaatikko-380-g/) ja
  [broilermakaronilaatikko 6412000030507](https://www.saarioinen.fi/tuotteet/broilermakaronilaatikko-400-g/).
  ODbL/DbCL-attribuutio säilyy; valmistajan tekstiä, kuvia tai tuoteluetteloa
  ei tuoda. Nämä eivät ole väitteitä kaikkien osien kattavuudesta.
  Valmistaja vahvistaa myös [Oivariini Herkun 500 g](https://www.valio.fi/tuotteet/valio-oivariini-herkku-hyla/)
  (`6408430310708`) muovirasian, muovikannen ja alumiinifolion. Kolme
  lisensoitua OFF-havaintoa säilytetään tälle koodille; ohje käyttää Ringin sääntöjä.
  Mansikkajogurtin `6408430002016` pikarin merkintä luettiin [OFF-pakkauskuvasta](https://images.openfoodfacts.org/images/products/640/843/000/2016/packaging_sv.16.400.jpg) ja tarkistettiin [valmistajalta](https://www.valio.fi/tuotteet/valiojogurtti-mansikka-laktoositon/200-g-pikari/) 26.11.2026. Kansi vaihtelee, eikä kuvatiedostoa jaeta. Erillinen [nimilisäys](../mobile/app/assets/data/off-finland-identity-supplement.json) perustuu OFF-tietueisiin [maksalaatikko, rev. 23](https://world.openfoodfacts.org/product/6412000030026) ja [lasagne, rev. 15](https://world.openfoodfacts.org/product/6412000030576) ja niiden pakkauksiin; ODbL/DbCL, ei pakkausmateriaaliväitettä.
- **15 GTIN-kohtaista pakkauskorjausta, 2.12.2026:** [Saarioisten ja Valion](../mobile/app/src/features/scan/producer-packaging-saarioinen-valio.ts)
  sekä [Fazerin, Elovenan ja Meritalon](../mobile/app/src/features/scan/producer-packaging-fazer-elovena-meritalo.ts)
  julkisista lähteistä yksittäin tarkistetut osat ja materiaalit on kirjattu
  omin sanoin. Linkit osoittavat pakkauksen tai materiaalin lähteeseen ja
  tarvittaessa erilliseen GTIN- tai lajittelulähteeseen. Valion Play-tölkille
  [Ringin kiinteän korkin ohje](https://rinkiin.fi/2024/02/22/miten-lajitellaan-juomapakkaukset-joissa-on-kiintea-korkki/)
  tarkentaa, että korkkia ei tarvitse irrottaa. Osaluettelo on edelleen
  osittainen: varmistamatonta kalvoa, korkkia tai muuta osaa ei päätellä.
  Ei valmistajan tuotekuvia, kuvaustekstejä tai tietokantatuontia. OFF-aineisto
  säilyy erillään ja attribuoituna.
- **OpenStreetMap:** erillinen Suomen kierrätyspisteaineisto, ODbL 1.0,
  © OpenStreetMap contributors. Täysi aineisto, muunnin ja
  [tarkat oikeus-/päivitystiedot](../mobile/app/assets/data/README.md) ovat mukana.
  Etäisyys lasketaan laitteessa; GPS:ää ei liitetä aineistoon eikä lähetetä.
- **HSY:** mukana oleva kaksikielinen opasaineisto on aluerajattu HSY-kuntiin.
  Tietueiden lähde-, lisenssi-, kieli- ja hakuaikatietoja ei poisteta.
  Hankintatyökalut ovat scripts/data-kansiossa; API-tunnukset jäävät palvelimelle.
- **Rinki ja Palpa:** lähteistettyjä, omin sanoin kirjoitettuja pakkaus-/pantti-
  ohjeita. Soveltamisalue, tarkistuspäivä ja sääntöversio näkyvät vastauksessa.
- **Kuvamallit:** Google SigLIP2 sekä säilytetyn natiiviputken MobileCLIP.
  Mallit ovat valmiita malleja, eivät itse tyhjästä opetettu yleis-AI.
  Oma koodi tekee esikäsittelyn, vertailun, epävarmuuden hallinnan ja ohjevalinnan.
  Mallien, JPEG-käsittelyn, tokenizerien ja muiden mukana jaettavien osien
  lisenssit/notices säilyvät natiiviresursseissa ja palvelimen mallipaketissa.
- **Rakennustyökalujen glob-moottori:** Minimatch 11 ja
  @isaacs/nonrecursive-glob-match ovat BlueOak-1.0.0-lisensoituja.
  https://blueoakcouncil.org/license/1.0.0.
  Riippuvuuksien alkuperäiset LICENSE-tiedostot säilyvät. Oma sovitin ei sisällä
  picomatchin koodia; kahdeksan MIT-työkalun sovitukset ovat patches-kansiossa.

Lähteiden lisenssit eivät muutu tämän projektin lähdekoodilisenssiksi.
Puuttuvaa tietoa, vastaanottopaikkaa tai tuotteen materiaalia ei keksitä.

Kuvatunnistuksen v8 käyttää laitteen SigLIP2-kuvapiirteistä laskettavia luokittimia. [COCO-kuvien alkuperät ja kuvakohtaiset CC BY / CC BY-SA 2.0 -lisenssit](../scripts/qa/object-caption-panel.jsonl) on eroteltu koulutukseen (`fit`) ja vertailuun (`test`). Sovellukseen ei pakata lähdekuvia, kuvatekstejä tai testikuvien piirrevektoreita; profiili sisältää opitut kertoimet. [Koulutusskripti](../scripts/qa/fit-object-caption.py) tarkistaa hyväksytyt kuvien tiivisteet ennen sovitusta.
GS1:n tuotantointegraatio ei ole käytössä; testien mock ei ole oikea tietolähde.

Tietojen ja mallien hankinta-/tarkistusskriptit sekä toistettavien testien
lähdeaineistot säilyvät scripts-kansiossa. Lisenssien ja jaettavan aineiston
rajauksia ei voi ohittaa siivoamalla dokumentteja.
