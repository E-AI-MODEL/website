# Workerproef en vrijgave

Een grondig onderbouwd **nee** is geen groen licht. De oude vrijgaveregels keken naar de sterkte van het bewijs, niet naar de uitkomst. In de eerste test met het echte EAIwork-regelmechanisme kon daarom een bewezen mislukte productherkenning zonder waarschuwing naast een vrijgavebesluit staan.

In pack 0.3.0 geeft een voorgesteld vrijgavebesluit een kritieke melding tenzij elk van de zes controles positief en minstens gecontroleerd is. Dat geldt voor herkenning, bron, afgesloten geneesmiddelroute, privacy, modelmeerwaarde en echte telefoons. Een modelvoorstel of een enkele waarneming mag niet doorgaan voor die bevestiging. Kritieke meldingen blokkeren het besluit van Dot; de regels besturen GitHub of de website niet en geven geen publicatierecht.

## Wat draaide

- Gepinde EAIwork-code: [6a353db7cd48](https://github.com/E-AI-MODEL/EAIwork-/tree/6a353db7cd484f583e5aba51d1e456b8c08fdf0e), lokaal met Node 24.
- De echte worker-gateway opende en sloot vier aparte sessies met een testprovider. Bron-, OCR- en beeldtaken kregen alleen hun eigen snippet. De vergelijker kreeg uitsluitend de twee afgesproken waardes onder hun alias en zijn eigen snippet. Geen foto, OCR, gebruikersinvoer of interne bron-ID's in de modelcapsules.
- De echte regelmodule gaf een kritieke melding in 30 negatieve combinaties; twee controles zonder onterechte melding slaagden. Bij replay van pack 0.2.0 faalt dezelfde proef op een bewezen negatief resultaat.
- Geen modelaanroep buiten het testproces, geen echte inhoudelijke productbeoordeling door een worker, geen werk op de gehoste omgeving en geen publicatie.

Reproduceren met Node 24 en een checkout van de genoemde EAIwork-versie:

```sh
node scripts/productscan-proef/worker-release-probe.mjs /pad/naar/EAIwork- scripts/productscan-proef/pack.json
```
