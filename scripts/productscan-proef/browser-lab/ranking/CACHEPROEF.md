# Alleen de Productscan-cache wissen

De browserruntime wllama 4.0 gebruikt standaard dezelfde OPFS-map voor zijn cache per origin. Gebruik daar geen algemene wisactie: een andere tool op dezelfde site kan ook een model in die map hebben staan. De beproefde reset verwijdert alleen de exacte URL’s van het gekozen model uit de goedgekeurde Productscan-manifest. Hij begint geen nieuwe download.

`node cache-probe.mjs`: in Chromium 158.0.8127.0 op een gedeelde lokale origin werd één Productscan-bestand verwijderd. Een eerdere modelversie, het modelbestand van de andere testtool en diens opslagkenmerk bleven intact. De bestanden waren synthetisch en één byte groot. De echte uitrol gebruikt deze code nog niet. Dit bewijst niet dat Safari opslag onder druk ongemoeid laat en ook niet hoe herstel na een onderbroken download werkt.

Vóór livegang: herhaal op de publieke origin met een schoon testprofiel en een onschadelijk opslagkenmerk van een andere tool. Test op iPhone Safari en Android Chrome ook quotaweigering, onderbroken downloads, ontbrekende cache en nieuwe toestemming. Nooit automatisch opnieuw downloaden of buiten Productscan opruimen.
