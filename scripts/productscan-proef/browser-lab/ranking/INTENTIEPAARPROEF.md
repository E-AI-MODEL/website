# Dezelfde verpakking, een andere vraag

Een foto zegt welk product iemand voor zich heeft, niet wat diegene wil weten. Meet daarom twee dingen apart: kan het model een uitgesproken vraag goed koppelen, en weet het zich in te houden als er alleen een foto is of als meerdere vragen even relevant zijn?

De drie fictieve productfamilies hebben elk één onveranderd etiket, twee verschillende expliciete bedoelingen, één dubbelzinnige bedoeling, één lege invoer en één tegenvoorbeeld. De tegenvoorbeelden bevatten beschadigde tekst, een losse opmerking of een ontkenning. Per geval kregen de vaste regels en het model dezelfde bedoeling. De vaste volgorde licht geen extra vraag uit. Een tweede modelrun kreeg de vragen in omgekeerde volgorde. De cases en regels zijn vóór de run vastgelegd; er is niets getraind of bijgesteld. Dit is een kleine diagnostische proef, geen onafhankelijke evaluatie van alle producten.

| Methode | Juiste uitlichting bij één uitgesproken bedoeling | Terecht niets uitgelicht bij onduidelijkheid of alleen een foto |
|---|---:|---:|
| Vaste volgorde, geen uitlichting | 0/6 | 9/9 |
| Vooraf geschreven woordregels met dezelfde invoer | 3/6 | 8/9 |
| mMARCO, eerste keuze zonder drempel | 3/6 | 0/9 |

mMARCO zette per productfamilie steeds **dezelfde** vraag bovenaan, ook als iemand iets anders wilde weten. Bij het bewaarblik koos het model bijvoorbeeld buitenmaten bij zowel 'Hoeveel liter gaat hierin?' als 'Past dit op mijn smalle plank?'. Omkering van de keuzevolgorde veranderde geen uitkomst. De regels zagen bij 'op de plank past én hoe ik hem schoonmaak' alleen schoonmaken en lichtten daardoor ten onrechte één vraag uit. Dat is een negatief resultaat voor deze eenvoudige regels en deze toepassing van het model. De modelroute had hier bewust geen eigen drempel; dit bewijst niet dat ieder model of iedere onthoudingsmethode faalt.

**Besluit:** bij een foto zonder expliciete voorkeur is de vaste per-variantvolgorde de controle. De veiligheidsvraag blijft bovenaan. Bewijs op gevallen met een extra uitgesproken vraag telt niet mee als bewijs dat de gewone fotoflow beter is. Een beschadigde regel mag op zichzelf geen modeluitlichting aanzetten.

## Herhalen

Gebruik de lokale bestanden uit [de downloadproef](MMARCO-DOWNLOADPROEF.md), Playwright en Chromium:

```sh
node intent-pair-browser-probe.mjs /pad/naar/mmarco-model
```

Chromium 158.0.8127.0, WASM. Nul modelbestanden vóór expliciete download, circa 4,5 seconden laden op loopback, 3,6 seconden voor dertig rangschikkingen samen. Geen onverwachte verzoeken. Niet getest op een fysieke telefoon; geen aanpassing aan de gebruikersroute. Claude beoordeelde het proefontwerp; Dot bevroor de fictieve cases, voerde de browsertest uit en beoordeelde de uitkomst.
