# Tietosuojan lähetysversio — OWNER/LEGAL REVIEW REQUIRED

Tämä on julkaisijan työversio, ei julkaistu seloste eikä täytetty kauppakysely. Kuvaa vain kyseistä iOS-/Android-jakelupakettia. Expo Go -esityksen palvelin ei ole natiivisovelluksen kuvatunnistuspalvelu.

**Suomeksi.** Sovellusta voi käyttää ilman tiliä. Asennettu sovellus tulkitsee kamerakuvat, materiaalimerkinnät ja viivakoodit laitteella. Jos tuotetieto ei löydy laitteen luettelosta tai välimuistista, viivakoodi voidaan hakea verkosta ilman erillistä lähetysvahvistusta. Palvelu näkee koodin ja yhteyden IP-osoitteen; tuotehakuun ei lähetetä kuvaa tai laitteen sijaintia. Sijaintilupa on vapaaehtoinen: pisteiden etäisyydet lasketaan laitteella. Osoitteen selvittämiseen voidaan käyttää laitteen karttapalvelua. Pisteen puuttuvan osoitteen arvio käyttää pisteen, ei käyttäjän, koordinaatteja. Ulkoinen karttalinkki avaa valitun pisteen OpenStreetMapissa.

Historia on valinnainen ja kierrätysmerkinnät tallennetaan omalla toiminnollasi. Tuotevälimuistissa säilytetään korkeintaan 100 kielikohtaista tulosta enintään 30 päivää. Voit tyhjentää paikalliset käyttötiedot sovelluksen tietosivulta; kielivalinta säilyy. Kameran ja sijainnin luvan voi perua laitteen asetuksista. Androidissa Google ML Kit voi käsitellä laitteen ja sovelluksen tietoja sekä teknisiä diagnostiikkatietoja. Tämä ei tarkoita, että kuvat lähetettäisiin Googlelle.

**English.** No account is required. The installed app processes camera images, material markings and barcodes on your device. If a product is not in the local catalogue or cache, the app can look up its barcode online without a separate confirmation. The lookup service receives the barcode and the connection IP address, not your photo or device location. Location permission is optional. Distances are calculated on your device. The device's map service may be used for address lookup. Estimating a missing collection-point address uses the point's coordinates, not yours. Opening an external map sends the selected point to OpenStreetMap.

Search history is optional. Recycling entries are saved when you choose to record them. The product cache keeps up to 100 language-specific results for up to 30 days. You can clear local usage data in the app; your language choice is kept. Revoke camera or location permission in device settings. On Android, Google ML Kit may process device and app information and technical diagnostics, not your photos.

## Ennen lomakkeiden kuittausta

Sijaintihaun alla näytetään haun lähtöpaikka ja aika. Kun käyttäjä sallii automaattisen osoitearvion erikseen asetuksissa, laitteen karttapalvelu voi vastaanottaa sijainnin lähimpien pisteiden tulosnäkymässä. Etäisyydet lasketaan ilman lähetystä, eikä osoitetta tallenneta. Sijainnin poiskytkentä poistaa myös osoitearvion luvan. / The search footer shows the origin and time. With separate opt-in in Settings, the device’s map service may receive the user’s location to estimate the address on the nearby results screen. Distances are calculated without a transfer; the address is not stored. Turning off automatic location also clears address-estimate consent.

Korjausmuistiinpanot tallentuvat vain käyttäjän painalluksella laitteelle. Kierrätyspisteen tarkka osoite haetaan ensin mukana olevasta luettelosta ilman verkkopyyntöä. / Correction notes are saved only on your device when you choose to save them. A full collection-point address is checked against the bundled directory before any network lookup.

Omistajan tilanne 26.11.: julkisia tietosuoja- ja tukisivuja ei vielä ole. Julkaisija valitsee julkisen yhteyskanavan ja vahvistaa, vastaako sovelluksesta hän omissa nimissään vai esimerkiksi oppilaitos. Älä julkaise opiskelijan henkilökohtaisia yhteystietoja oletuksena.

**Tukisivun lyhyt sisältö FI/EN:** Jos kuvaehdotus on väärä, hylkää se ja hae esineen nimellä. Jos viivakoodilta puuttuu pakkausosa, valitse osa ja sen materiaali käsin. Sovelluksen Tietosuoja-kohdasta voi tyhjentää paikalliset tiedot. Kun ilmoitat virheestä, kerro sovellusversio ja missä vaiheessa se tuli vastaan; älä lähetä kuvia, tarkkaa sijaintia tai tunnuksia. / If a photo suggestion is wrong, decline it and search by item name. If a barcode result is missing a packaging part, select the part and its material manually. Clear local data in Privacy. When reporting a problem, include the app version and the step that failed; do not send photos, your precise location or credentials. Lisää toimiva, valvottu yhteyskanava ennen julkaisua.

| Tietovirta | Mitä Roope tarkistaa lopullisesta paketista ja ympäristöstä |
| --- | --- |
| Kamera, OCR ja sijainti | Testaa lentotilassa ja valvotulla verkkoyhteydellä. Pelkkä oikeus tai laitteen sisäinen käsittely ei ole sama asia kuin tiedon keruu. |
| Tuotehaku ja kartat | Listaa todelliset palveluntarjoajat, vastaanottajat, siirrot ja käsittelyperuste. Varmista mahdollisen oman palvelimen lokien sisältö, pääsy ja säilytysaika. Älä väitä ”ei kerää mitään”. |
| Alustakohtaiset SDK:t | Tarkista linkitetyt SDK-versiot, iOS privacy manifestit/required-reason API:t sekä Androidin ML Kit -tuotteet, asennustunnisteet ja diagnostiikka. Arvioi kummallakin alustalla erikseen tiedonkeruu, jakaminen, tarkoitus ja mahdollinen seuranta. |
| Julkinen seloste | Lisää todellinen rekisterinpitäjä ja toimiva yhteyskanava, oikeusperusteet, säilytys, oikeuksien käyttö, poistopyyntöjen ja valitusten käsittely. Varmista päiväys, julkinen HTTPS-linkki ja yhdenmukainen sovelluksen teksti. Ei keksittyä yritystä, yhteystietoa tai hyväksyntää. |

[Apple: App Privacy](https://developer.apple.com/app-store/app-privacy-details/) · [Google: Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) · [ML Kitin tietoilmoitus](https://developers.google.com/ml-kit/android-data-disclosure). Tarkistuslista 26.11.2026; vastaukset hyväksyy julkaisija.
