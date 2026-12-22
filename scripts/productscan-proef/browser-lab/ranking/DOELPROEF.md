# Welke vraag hoort vooraan?

Productscan moet na een foto meteen bruikbare vragen tonen. Het vorige experiment liet zien dat mMARCO niet betrouwbaar kan bepalen of een tekst voldoende bewijs bevat. Deze aparte proef geeft het model daarom uitsluitend vragen waarvan het antwoord in de testsituatie al is goedgekeurd. De vraag is nu of het model een relevante vraag beter vooraan kan zetten dan een vaste volgorde.

## Meting

- Bevroren proefbestand: `relevance-v1.json`, SHA-256 `c79ec11b529e2af08daaf336be6628859abb1ff31613c5fb48547588a7464c9e`.
- 12 nieuwe fictieve, specifieke doelen; vier productfamilies, per doel drie vragen en twee tegengestelde invoervolgordes. Verwachte ID's komen niet bij het model. Vier beschreven gevallen zonder voldoende specifiek doel zijn niet aan het model aangeboden. Dit meet dus geen herkenning van onduidelijkheid.
- Zelfde gepinde mMARCO-int8-bestanden als in [de vorige proef](./MMARCO-HOLDOUT.md); Chromium 158.0.8127.0 op desktop, WASM met één thread. Alleen lokale GET/HEAD-verzoeken; geen geblokkeerde netwerkpoging of ontbrekend runtimebestand. Modelbestanden niet opgenomen.
- Model **14/24**, vaste productvolgorde **8/24**, eerste aangeboden vraag **8/24**. Het model koos in 12/12 paren dezelfde vraag, maar koos slechts in 7/12 paren de juiste vraag in beide volgordes. Modelstart inclusief lokaal laden: 4,21 s. Mediaan tijdens gebruik: 81 ms. Geen mobiele meting.
- Reproduceren: plaats het proefbestand en de runner in de rankingmap van het lokale browserlab. Volg de afhankelijkheden en modelbestanden uit de vorige proef en draai `node relevance-v1-run.mjs`. De runner maakt een nieuw resultaatbestand aan en overschrijft geen bestaande meting.

## Productbesluit

Geen modeldownload aanbieden voor dit gedrag. Zeven juiste prioriteiten op twaalf fictieve doelen wegen niet op tegen de download van circa 130 MiB aan model en bijbehorende bestanden. Meer nog: in de gewone camerastroom geeft iemand alleen een foto. Deze proef dankt haar verbetering juist aan een extra opgegeven doel. Dat is geen bewezen verbetering van het gebruik na alleen een foto. Veiligheidsvragen blijven bovenaan; het model mag geen antwoorden toevoegen en beslist niet welke bron of verpakking geldig is.

De eerstvolgende modelproef vergelijkt de volgorde na **alleen** een foto met vooraf gekozen hoofdvragen per exacte variant en vaste categorievragen, op dezelfde bronpassages. Pas een model ontwikkelen voor aantoonbare verbetering van die gebruikersstap. Vrije tekst toevoegen is geen voorwaarde om een antwoord te vinden.

## Parallel: welke echte verpakking kunnen we testen?

Begin met [Neutral vloeibaar wasmiddel Kleur, 20 wasbeurten](https://www.neutral.nl/p/neutral-vloeibaar-wasmiddel-kleur.html/08710447487990) en de vergelijkbare [Neutral Wit-verpakking](https://www.neutral.nl/p/neutral-vloeibaar-wasmiddel-wit---1000-ml.html/08710447488010) als verwisselcontrole. De Nederlandse fabrikant heeft variantgebonden pagina's met gebruik en waarschuwingen; de URL's bevatten kandidaat-IDs `08710447487990` en `08710447488010`. Dat bewijst nog niet welke code of etiketversie op een fysieke, Nederlandse fles staat. Geen catalogusgoedkeuring, geen foto overgenomen en geen makerstekst herverdeeld.

1. Fotografeer met eigen testmateriaal de beeldzijde en barcodezijde van dezelfde fysieke fles. Verifieer code, markt en etiketversie aan de hand van de juiste fabrikantpagina. Noteer welke bronpassages welke vraag dragen en wat we mogen publiceren.
2. Probeer eerst één beeld van de barcodezijde als daar ook genoeg tekst op staat om de variant te herkennen. Anders is een extra opname een expliciet vervolg. De huidige proef vereist één onveranderlijke opname voor beide lezers; die eis niet stilzwijgend versoepelen. Test een eventuele tweede-opname-route ook met opzettelijk verwisselde flessen vóór die route wordt vrijgegeven.
3. Pas daarna in een besloten online test het hele pad doen op iPhone/Safari, Android/Chrome en desktop. Meet de eerste en tweede scan, informatietekort, verkeerd product, intrekking, herstel na een onderbroken modeldownload en afwezigheid van netwerkverkeer met foto's of tekst. De huidige Chromium-proef vervangt dit niet.

De camerastroom en de site zijn in deze ronde niet gewijzigd.
