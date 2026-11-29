# Käynnistys

Tarvitaan Node.js 24, pnpm 11.16.0 ja kuvatunnistuspalvelimeen Python 3.12.
Suorita komennot projektin juuresta. Älä hävitä omia paikallisia muutoksia
päivityksen yhteydessä.

```sh
pnpm install --frozen-lockfile
```

## Selain: Windows

Valmistele Python ja maksuton SigLIP2-malli kerran PowerShellissä:

```powershell
py -3.12 -m venv work\siglip-server-venv
.\work\siglip-server-venv\Scripts\python.exe -m pip install -r backend/data-providers/python/requirements.txt
pnpm vision:prepare work/network-model-v3
pnpm dev:web:recognition
```

Avaa http://localhost:8097. Käynnistin avaa sekä selaimen kehityspalvelimen että
tunnistuspalvelimen. Pidä pääte käynnissä; Ctrl-C pysäyttää ne.
Valmistelun voi ajaa uudelleen: se tarkistaa mallin ja lisenssit ja täydentää
puuttuvat tiedostot. Poikkeavaa tiedostoa ei korvata. Malli tulee repon mukana;
ensiasennuksen riippuvuudet tarvitsevat verkon, itse tunnistus ei.

## Selain: Mac

```sh
python3.12 -m venv work/siglip-server-venv
work/siglip-server-venv/bin/python -m pip install -r backend/data-providers/python/requirements.txt
pnpm vision:prepare work/network-model-v3
pnpm dev:web:recognition
```

Selaimen kamera tarvitsee localhost- tai HTTPS-osoitteen sekä käyttöluvan.
Kuvan valitseminen tiedostosta toimii ilman kameraa. Windowsin selain ei ole
Expo Go; Expo Go voidaan avata erikseen Android-emulaattorissa.

## Esittele selaimessa

Tee kerran tämän sivun Windows- tai Mac-asennus. Käynnistä sitten
`pnpm dev:web:recognition`, pidä pääte auki ja avaa
[localhost:8097](http://localhost:8097). Ensiasennus tarvitsee netin;
kuvatunnistus pyörii esittelykoneella eikä vaadi maksullista palvelua.

1. **Tunnista → Syötä koodi käsin → `6415600502078`.** Coca-Cola Zero Sugar
   -pullon tarkistettu ohje on **Kaupan palautusautomaatti**. Tämä ohje löytyy
   ilman verkkotuotehakua. Koodi `0643435694897` puolestaan näyttää, mitä
   tapahtuu kun tuote tunnetaan mutta pakkaustieto puuttuu: appi ei arvaa astiaa.
   Moniosainen esimerkki: `6412000034840` (Saarioisen laktoositon
   riisipuuro) näyttää muoviosat ja kartonkiosan erikseen ilman verkkohakua.
   Yhteisötiedon esimerkki: `3046920029759`. Sovellus kertoo tiedon olevan
   varmentamatonta ennen osakohtaisia ohjeita.
   `6408430310708` (Oivariini Herkku 500 g) näyttää rasian, kannen ja
   alumiinifolion erillisinä osina. Sama ohje: Koti → hae Oivariini Herkku →
   valitse pakkauksen koodia vastaava tulos.
2. **Tunnista → Tunnista tuote tekoälyllä.** Käytä
   [lusikan testikuvaa](../mobile/app/modules/local-vision/android/src/androidTest/assets/parity/commons-2-clean.jpg).
   Hyväksy lähetys omalle koneelle, vahvista Lusikka ja valitse Metalli.
   Tulos näyttää Metallinkeräyksen ja ohjeen lähteen. Jos mallin ehdotus
   on väärä, käytä muita vaihtoehtoja tai käsin valittavaa lajitteluopasta.
3. **Merkitse kierrätetyksi → Kyllä, kierrätetty → Yhteenveto.**
   Merkintä säilyy tässä selaimessa. Halutessasi vaihda asetuksista
   englantiin ja päivitä sivu: valinta säilyy.

Kuvantunnistus toimii tiedostolla ilman kameraa. Jos paikallinen
tunnistuspalvelin ei käynnisty, viivakoodin ja lajitteluoppaan voi esitellä
käynnistämällä selaimen erikseen: `pnpm dev:web`, [localhost:8097](http://localhost:8097).
Natiivi offline-tunnistus ei ole tämän selainajon testitulos.
[Testaus ja tunnetut rajat](testing.md).

## Expo Go

Perustoiminnot:

```sh
pnpm dev:expo-go
```

Käytä projektin SDK 58:n kanssa yhteensopivaa Expo Gota. iPhonen Expo Go ja
Expo CLI tarvitsevat saman Expo-tilin; kirjaudu itse, älä jaa tunnuksia.
Go ei sisällä sovelluksen omaa natiivista kuvatunnistusmoduulia.

Go-kuvatunnistus käyttää samaa edellä valmisteltua Python-mallia. Käynnistä
palvelin erillisessä päätteessä määrittämällä Pythonin ja mallin polut.
PowerShellissä:

```powershell
$env:SIGLIP_PYTHON = (Resolve-Path work/siglip-server-venv/Scripts/python.exe).Path
$env:SIGLIP_ASSETS = (Resolve-Path work/network-model-v3).Path
pnpm dev:siglip
```

Macissa vastaavat asetukset:

```sh
export SIGLIP_PYTHON="$PWD/work/siglip-server-venv/bin/python"
export SIGLIP_ASSETS="$PWD/work/network-model-v3"
pnpm dev:siglip
```

Salaamaton HTTP edellyttää myös Expon päätteessä nimenomaista
`EXPO_PUBLIC_APP_ENV=development`-asetusta (PowerShell: `$env:EXPO_PUBLIC_APP_ENV = 'development'`).
Tuotannossa käytetään HTTPS:ää; natiivin labra-HTTP vaatii erillisen kehityskoonnin.

Android-emulaattorissa aseta Expon käynnistyspäätteeseen
`EXPO_PUBLIC_SIGLIP_BASE_URL=http://10.0.2.2:3004` ennen `pnpm dev:expo-go`.
PowerShellin muoto on `$env:EXPO_PUBLIC_SIGLIP_BASE_URL = 'http://10.0.2.2:3004'`.
iOS-simulaattori käyttää osoitetta `http://127.0.0.1:3004`.

Fyysinen puhelin tarvitsee yhteyden tietokoneeseen samassa luotetussa verkossa.
Aseta palvelimen `HOST=0.0.0.0` ja Expon
`EXPO_PUBLIC_SIGLIP_BASE_URL=http://TIETOKONEEN-OMA-LAN-OSOITE:3004`.
Korvaa osoite omalla yksityisellä osoitteellasi. HTTP ei ole salattu;
sovellus näyttää vastaanottajan ja pyytää erillisen lähetysluvan.
Älä julkaise kehityspalvelinta internetiin tai avaa reitittimen portteja.

## Natiivisovellus ja tuotehaku

Oma iOS-/Android-koonti käyttää
[local-vision-natiivimoduulia](../mobile/app/modules/local-vision/README.md).
Natiiviriippuvuuksien muutokset vaativat uuden koonnin; pelkkä Expo-päivitys ei
lisää niitä Expo Goon. Natiivin kuvantunnistus ei tarvitse tunnistuspalvelinta.
Laiteallekirjoitus ja asentaminen edellyttävät omaa Xcode-/Android-ympäristöä.

Valinnainen tavallinen tuotehaku-API käynnistyy `pnpm dev:backend`.
Tämä komento voi lukea palvelimen paikallisen `.env.local`-tiedoston; säilytä
avaimet vain palvelimella. Älä aseta salaisuuksia `EXPO_PUBLIC_*`-muuttujiin.
Erillinen OpenAI-tunnistus on poistettu. Oma SigLIP2-palvelin ei käytä avainta tai maksullista
tunnistuspalvelua. Verkkotuotehaku ja ulkoinen kartta voivat tarvita internetin.

## Selainjulkaisun suojaus

`pnpm build` tuottaa web-exportin ja CSP-/turvaotsakkeet (`mobile/app/dist/_headers`).
Määritä julkiset API-osoitteet suoraan koontiprosessin ympäristöön; web-koonti ei
lue `.env`-tiedostoja, jotta JavaScriptin ja otsakkeiden osoitteet eivät eroa.
Älä lisää CSP:hen `unsafe-eval`- tai skriptien `unsafe-inline`-poikkeuksia.
`pnpm serve:web:secure` näyttää exportin vain localhost:8099:ssä turvaotsakkein.
Oikean HTTPS-hostingin on toimitettava samat otsakkeet; tiedoston olemassaolo
ei yksin riitä. Kehityksen Metro/Expo-palvelinta ei julkaista internetiin.
