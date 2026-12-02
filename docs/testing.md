# Testaus

**2.12.2026 · offline-viivakoodien uusintakoe:** Tuore Expo-webvienti
(`dff0bb8`) verrattiin lähtöversioon `fa92cac` samalla ennalta lukitulla
52 kuluttajaviivakoodin otoksella. Chrome 158, 390 px, tuore FI- ja EN-istunto,
koodit syötettiin käsin ja kaikki ulkoiset pyynnöt estettiin. Täydet osumat
37/52 → 52/52; osatason lähdetarkistukset 55/78 → 78/78 kummassakin kielessä.
Kaikkien 37 aiemman täyden osuman havaittu tulos pysyi ennallaan. 104 hakua,
ei ulkoisia pyyntöjä eikä sivuvirheitä. Samalla tarkistettiin kiinteän korkin
ehdollinen ohje sekä Valion ja Ringin lähdelinkkien näkyminen FI/EN.
Lähtötilan 15 poikkeamasta kymmenessä oli liian vähän ohjerivejä ja viidessä
osan nimike oli liian yleinen. `pnpm validate:mobile` ja `pnpm validate`
läpäisivät. Kokeen korjattuja tapauksia ei pidetä riippumattomana
kattavuusotoksena eikä kameraa tai fyysistä laitetta testattu.

**29.11.2026 · opas, tunnistus ja kartta:** FI/EN-selainkoe kattoi HSY:n offline-jätelajiselauksen, materiaalikoodin pikavalinnan, tiiviit otsikot, kartan vinon vedon ilman sivun vieritystä sekä lähdelinkin kartan yläpuolella. Paikallinen `pnpm validate` läpäisi 2 316 testiä. Kehitysallekirjoitettu iOS 0.1.0 (39) asennettiin ja käynnistettiin ilman Metroa; se ei sisällä uusinta vierityksen lukitusta tai lähdelinkin sijoittelua. Natiivi käyttökokeilu, fyysinen Samsung ja Expo Go ovat avoimia. Ei kauppajulkaisua. [Kauppaportit](../mobile/store/submission.md).

```sh
pnpm validate
pnpm security:audit
```

Sijainti: Chrome tarkisti FI/EN-kuvatunnistuksen automaattisen HSY-ohjeen ja aluevalinnan varapolun testivastauksilla sekä selaimen karttavaravaihtoehdon osoitteettomalle pisteelle. Natiivin osoitearvion yksikkötestit kattavat julkiset pistekoordinaatit, yhden pyynnön kerrallaan, aikakatkaisun ja peruutuksen. `pnpm validate:mobile` ja `pnpm validate` (2 182 testiä) läpäisty. Natiivin karttapalvelua ei kokeiltu fyysisellä laitteella.
Vaalea ilme ja etusivu: `light-appearance-browser` tarkisti yhdeksän näkymää suomeksi (390 px) ja englanniksi (320 px) oikeassa web-viennissä; selainasetuksen vaihto ei muuttanut värejä. ”Katso yhteenveto” avautui näppäimistöllä ja viikkokaavion aikajakso jäi ennalleen. `home-field-guide` läpäisi haun, kortit ja sijaintitestit. Laaja `assessment-browser` läpäisi kaikki neljä kieli-/selainasetusta kehitysviennissä, jossa kuvatunnistuksen osoite oli määritelty mutta verkkoliikenne estettiin tai simuloitiin. `pnpm validate:mobile`, `pnpm validate` (2 184 testiä) ja iOS-/Android-Hermes-viennit läpäisty. Expo-konfiguraatio tuotti iOS:lle Light- ja Androidille light-asetuksen. Ei fyysistä laitekoetta.
Kuva- ja viivakoodipolut testattiin Chromessa FI/EN testivastauksilla: vahvistus, vaihtoehdot, lähde, tallennus, tyhjä tulos ja verkkokatko. Viivakoodikorjaus 19.11.: oikea OFF-haku koodille `6408430030309` palautti muovikalvon. Chromen `assessment-browser.mjs --barcode-only` läpäisi 20 vaihetta (FI/EN, vaalea/tumma, 390/320 px): `6415600502078` ja Palpan ohje ilman verkkopyyntöä, puuttuva tieto, sen täydentyminen ja tallennetun ohjeen käyttö ilman verkkoa. Koko vanha selainajo pysähtyi eri kuvatunnistusreitin näkymäselektoriin; tätä ajoa ei lasketa hyväksytyksi. `pnpm validate:mobile`, `pnpm validate` (2 201 testiä) ja iOS-/Android-Hermes-viennit läpäisty. Ei uutta puhelinasennusta.
Arviointiversio 25.11.2026 (Mac, Chrome 158): puhdas frozen-asennus, `pressed`-tyypitys tarkistettu myös Expo Webin käynnistyksen jälkeen, `pnpm validate:mobile` ja `pnpm validate` läpi (2 185 testiä), riippuvuusauditissa 0 tiedotetta. Viivakooditesti: 24 FI/EN-tarkistusta, Palpa-ohje ilman ulkoista hakua ja testipalvelun 404 → yleisohje ilman arvattua astiaa. Oikea SigLIP2-selainkoe: 9 tarkistusta, lupa, lusikan lähteistetty metalliohje, säilyvä Yhteenveto-merkintä ja EN. Ei uutta laitekoetta. Aiemmalla Chromen vuorovaikutustestillä tarkistettiin painallus, peruutus, näppäimistö ja liikeasetus. [Toista selaimessa](setup.md#esittele-selaimessa). Kolmen ristiintarkistetun Saarioinen-koodin lisäys: `pnpm validate:mobile` ja `pnpm validate` (2 189 testiä); 36 Chromen FI/EN-viivakooditarkistusta, joista 12 uutta, seitsemän osaa ilman verkkohakua. Yhteisöaineisto: 93 koodia tarkistettu FI/EN-moottorilla ilman palvelinta; 92 koodia antaa ohjeen vähintään yhdelle osalle (215/223 osaa), yksi ei anna yhtään. Panttipullo on erillinen eli yhteensä 93 koodia antaa ohjeen. Chrome: 48 tarkistusta, myös varmentamaton osatieto ja käsivalinta. `pnpm validate`: 2 196 testiä.

## Tietoturvakovennus 18.11.2026 — julkaisupohja

- `pnpm validate`: 2 165 testiä (957 Node + 1 208 workspace), tyypit, lint,
  rajat ja koonnit läpäisty. Mobile/backend/shared-osakohtaiset portit läpäisty.
- Frozen install, Expo Doctor 20/20 ja iOS/Android/web-JS-export läpäisty.
  Sama audit-policy: 22 aiempaa low/moderate-löydöstä → 0, ei ohituksia.
- URL-/alkuperä-/Host-/proto-/IP-väärennökset, datarajat, peruutus, lokien
  yksityisyys, paikallistiedon validointi ja poiston jälkeinen kirjoitus testattu.
  HSY:n aidon lähdelinkin regressio korjattu; hyökkääjän samanniminen host estyy.
- Oikea tuotanto-webexport / Chrome / pakotettu CSP: 4 tapausta läpäisty;
  sovellus ja lähteistetty haku toimivat, injektoitu skripti/seurantakuva estyvät,
  piilotiedostot/polkupako estyvät eikä suora reitti avaa kameraa/sijaintia.
  Ei sivuvirheitä tai tavallisen käytön CSP-rikkomuksia; näyttökuva tarkastettu.
- Oikea SigLIP2 / Chrome: 8 tapausta läpäisty. Erillinen FI/EN-vahvistuskoe:
  8 UI-fixturetapausta läpäisty. Overview FI/EN-kirjaukset, korjaukset, poisto,
  pysyvyys ja virhepalautuminen läpäisty. Rinnakkainen Metro-koonti aiheutti
  yhden moduulivälimuistivirheen; puhdas palvelimen uusintakäynnistys ja
  peräkkäinen koe läpäisivät muuttamattomin tarkistuksin.
- Oikea Expon introspection: tuotannon ATS/cleartext estetty, backup=false ja
  OTA pois päältä. Tämä ei ole uusi allekirjoitettu IPA/APK tai fyysinen laitekoe.
- Kolmen ilmoitetun Python-version OSV-kysely: ei osumia; ei koko ketjun auditointi.
  Uutta Windows/GitHub-ajoa, asennusta tai pushia ei tehty. Uhkamalli: security.md.

## Olemassa oleva näyttö

- Macin selainkoe käyttää oikeaa SigLIP2-mallia, JPEG/PNG:tä, erillistä lupaa,
  materiaalivalintaa, lähteistettyä ohjetta, EN-pysyvyyttä ja offline-palautumista.
  Windows x64:n malli/Chrome/Edge on ajettu GitHubin Windows-koneella.
- iPhonen natiiviversio 29 asennettiin version 28 päälle ja käynnistys varmennettiin. Laitteen sovelluslistassa näkyi 0.1.0 (29); allekirjoitus, laitekohdistus, natiivin Light-asetus ja ”Katso yhteenveto” Hermes-nipussa tarkistettiin. Omistaja vahvisti 21.11.2026, että sovellus pysyi vaaleana ja painike avasi yhteenvedon. Omistaja on
  kokeillut Go:n lusikka-/materiaaliohjeen ja kielivalinnan. Android-emulaattorissa
  on tehty natiivi- ja Go-kokeita. Tämä ei ole fyysinen Samsung-hyväksyntä.

## Esine-ehdotuksen vahvistus 18.11.2026

- Yksi ehdotus ja Kyllä/Ei; Ei paljastaa seuraavat kolme ilman hylättyä ehdotusta.
  Epäselvässä tapauksessa vaihtoehdot heti, aina myös Ei mikään näistä.
  Tuntematon/usean esineen kuva ei pakota esinettä tai lajitteluohjetta.
- Sama esityspolitiikka iOS-/Android-havainnoille ja palvelimelle. Vertailupisteet
  ja 0.12/0.04 näyttökriteerit eivät ole kalibroitu varmuus tai lajittelulupa.
  Kuvat, mallipainot, lajittelusäännöt ja kierrätyskirjaukset eivät muutu.
- Rajapinta säilyttää v1:n; laajennettu vastaus vaatii versionoidun Accept-arvon.
  Suostumus, rajat, peruutus, nopeusraja ja vanhojen asiakkaiden vastaus testataan.
  Uutta natiivikoontia, fyysistä laitekoetta tai GitHub-julkaisua ei ole tehty.
- Chrome/oikea SigLIP2: kaikki 8 olemassa olevaa tapausta läpäisevät, nyt myös
  yksi lusikkaehdotus ennen vahvistusta. JPEG/PNG ja erillinen lähetyslupa säilyvät.
- Erillinen UI-fixturekoe: 8 FI/EN-skenaariota läpäisevät Kyllä/Ei-, kolme muuta-,
  Ei mikään-, materiaalivalinta-, takaisin- ja uuden kuvan nollaustapaukset.
  Näppäimistökohdistus, tumma/320px ja reduced motion tarkistettu; ei sivuvirheitä.
  Fixturet eivät ole mallin tarkkuusnäyttöä. Näyttökuvat tarkastettu.
- Overview-koe läpäisee FI/EN-kirjaukset ja korjauksen ilman tuplalaskentaa,
  pysyvyyden, virheistä palautumisen, tietosuojapoiston ja eri näyttötilat.
  Paikallinen testipalvelin suljettu; omistajan muita palvelimia ei muutettu.
- Lopullinen validate läpäisee 2 111 testiä (951 Node + 1 160 workspace), tyypit,
  lintin, rajat ja koonnit. Mobile/backend/shared-osakohtaiset tarkistukset ja
  iOS/Android/web-JS-export läpäisty; JS-export ei ole natiivikoonti/laitekoe.
  Pohjaan on otettu mainin Rdotcom/PR #47:n HSY-parsinta muuttamattomana (`07fc735`);
  provider-testit ja koko integraatio läpäisevät myös tällä pohjalla.

## OpenAI-polun poisto 17.11.2026

- Vanha /photo-linkki ohjaa /local-photo-näkymään kaikilla alustoilla.
  OpenAI-provider, asetukset, kopiot ja maksettavia pyyntöjä tekevät QA-komennot
  on poistettu; vanhat HTTP-reitit vastaavat 404 eikä vanha avain/kytkin aktivoi niitä.
- Kameran koko-/lupatestit sekä JPEG:n EXIF/GPS-poisto- ja kokorajat säilyvät.
  Maksuttoman palvelimen suostumus-, katkaisu-, kuorma- ja sopimustestit säilyvät.
- Paikallinen validate läpäisee 2 093 testiä (951 Node + 1 142 workspace), koonnit,
  tyypityksen, lintin ja rajat. Poistetun palvelun omat testit korvataan
  poistumis-/404-regressioilla; yhteiset kamera-/kuvaturvatestit siirretään.
- Expo Doctor 20/20, frozen install ja iOS/Android/web-JS-paketoinnit läpäisty.
  Muuttamaton auditointi läpäisee edelleen; 22 low/moderate-löydöstä näkyy.
- Oikea SigLIP2/Chrome: 8 tapausta, mukaan lukien vanha linkki, JPEG/PNG,
  lupa, lusikka/metalli, FI/EN-tietosuoja, EN-pysyvyys, offline ja nolla
  OpenAI-/vanhan photo-API:n pyyntöä. Tämä ei ole uusi natiivilaitteen asennus.
- Julkaistu lähde `f0b3349`: 21 vietyä JS-pakettia tarkistettu ilman vanhan
  OpenAI-päätepisteen, mallin tai erillisen toiminnon tekstejä.
- Erillinen Overview-selainkoe läpäisee FI/EN-, vaalea/tumma-, kapea-/suuri teksti-,
  kirjaus-, kuittauskatko-, uusinta-, prosentti-, poisto- ja tietosuojatapaukset.
  Nykyinen maksuton kuvapolku kirjaa vain valitun materiaalin, ei mallin arviota;
  saman kuvan materiaalikorjaus ei tuplaa kirjausta. Testifixturet eivät ole
  oikeaa tuotetietoa eikä tässä kokeessa käytetä maksullista tunnistusta.
- Lähde `7022f66`: [CI 44187544355](https://github.com/roopeaal/KierratysAppi/actions/runs/44187544355),
  [Security 44187544303](https://github.com/roopeaal/KierratysAppi/actions/runs/44187544303) ja
  [Windows 44187891912](https://github.com/roopeaal/KierratysAppi/actions/runs/44187891912)
  läpäisty. Windowsin Chrome/Edge suorittavat kaikki kahdeksan oikean mallin tapausta.
  Kylmän reitin URL-assertion 5 s oletus yhtenäistettiin muiden odotusten 20 s rajaan;
  tarkistuksia ei poistettu. Macin uusinta-ajossa PGliten alustus ylitti rinnakkaisen
  5 s testirajan; erillinen tietokanta-ajo ja kaikki 1 142 workspace-testiä
  paketti kerrallaan läpäisevät muuttamattomin aikarajoin. CI:n koko validate läpäisee.

## Siivouksen rajaus

Alkuperäiset 533 docs-/scripts-/juuritiedostoa on arkistoitu KeepItGreeniin ennen
poistoja: `21e27aa`, archives/kierratysappi-2026-11-17.
Arkiston SHA-256:
`6718b94a7c6914fcd46e7be57c71f9a092bb0102b85dd5ff32b4cb1685a1ffdc`.
Jokaisen arkistoidun tiedoston Git-blob-tiiviste tarkistettiin alkuperäiseen.
38 QA-syötetiedostoa on siirretty muuttamattomina scripts/qa/protocols-kansioon.
Sovelluskoodia, malleja, aineistoja, riippuvuuksia tai testejä ei poisteta.
Siivouksen jälkeen `pnpm validate`: 2 125 testiä (958 Node + 1 167 workspace)
ja kaikki koonnit läpäisty. Neljä uutta testiä tarkistaa rakenteen, linkit,
QA-syötteiden tavut ja laaduntarkistusten säilymisen. Oikean mallin selainkoe
läpäisee kaikki kuusi tapausta ilman sivuvirheitä. Siivoushetken raaka auditointi
raportoi tunnetun high-löydöksen; sitä ei ohitettu (korvaus kuvataan alla).

## Nonrecursive-glob-korjaus 17.11.2026

- Picomatch/Micromatch poistettu lukituksesta. Kahdeksan työkalun oikeat
  moduuliresoluutiot ja SHA-256-lukitut sovituspaikat tarkistetaan automaattisesti.
- 5 544 jäädytettyä vastausvertailua ja 52 672 erillistä projektipolkuvertailua:
  ei eroja oletus-, dot-, kirjainkoko-, basename- ja Windows-tapauksissa.
- 159 hyökkäystapausta, positiiviset kontrollit sekä pituus-/määrä-/syvyys-/
  sulkulaajennusrajat testataan 10 s / 128 Mt V8 old-heap -aliprosessissa.
- Oikeat Expo/Jest/Metro/tinyglobby/fdir/Vite-kokeet kattavat hakukuviot,
  poissulut, piilotiedostot, erikoismerkit, import.meta.glob, custom assetit
  ja Viten fs.deny-suojan. Ei pelkkiä mockeja tai regexp-muotoisia korvikkeita.
- Paikallinen frozen install, koko validate ja koonnit, Expo Doctor 20/20,
  iOS/Android/web-JS-export sekä oikean mallin Chromen kuusi polkua läpäisty.
  JS-export ei ole natiivi iOS-/Android-koonti tai fyysinen Samsung-hyväksyntä.
- Muuttamaton security:audit läpäisee: 0 high/critical; 22 low/moderate
  raportoidaan edelleen. Ei poikkeusta, version vääristelyä tai scannerin vaihtoa.
- Lähde `774ad41` testihaarassa: [CI 44177999529](https://github.com/roopeaal/KierratysAppi/actions/runs/44177999529)
  läpäisee kaikki kolme osaa, 2 125 testiä, koonnit, Doctorin ja muuttamattoman auditoinnin.
  [Security 44177999523](https://github.com/roopeaal/KierratysAppi/actions/runs/44177999523)
  läpäisee CodeQL:n ja salaisuustarkistuksen.
- [Windows 44178058438](https://github.com/roopeaal/KierratysAppi/actions/runs/44178058438):
  oikeat glob-sovitukset, frozen install, mallin JPEG-pariteetti, kaikki kolme
  JS-exportia sekä todelliset Chrome- ja Edge-mallipolut läpäisty.
  PR-kohtainen dependency-review ei kuulu push-ajoon; PR:ää ei ole avattu.
- Omistaja hyväksyi main-julkaisun 17.11.2026: testattu `ec1e137` siirrettiin
  KierratysAppi/mainiin fast-forward-pushilla. Auditointipolitiikka, appikoodi,
  mallit ja aineistot säilyvät. Puhelinasennusta tai KeepItGreen-repoa ei muutettu.

Kuvantunnistuksen yleinen luotettavuus, kaikki materiaalit ja alueet, Samsungin kamera sekä pitkäaikainen muistinkulutus (MEM-01) ovat edelleen varmentamatta.
