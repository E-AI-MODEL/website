# Toelating tot de Productscan-proef

Gebruik deze voorcontrole in het bronwerk, niet in de camera. Ze voorkomt dat een fabrikantpagina, barcode of modeluitvoer zelfstandig tot een antwoord leidt. De eerste scope is Nederlands wasmiddel. Een bronbeoordelaar beslist; de software controleert of alle bewijsvelden zijn ingevuld.

| Controle | Wat vooraf vastgelegd wordt |
|---|---|
| Verpakking | Waargenomen Nederlandse verpakking, scanbare GTIN, exacte variantnaam, datum en verwijzing naar het bewijs. |
| Fabrikant | Dezelfde markt, GTIN en variant; vastgelegde bronversie op een gekozen fabrikantdomein. |
| Per antwoord | Verwijzing naar bron én etiket en grond voor hergebruik. Bij tegenspraak: geen toelating. |
| Formulegebonden antwoorden | Dezelfde vastgelegde receptuur aan beide kanten, met bewijs dat de koppeling klopt. Voor deze proef behandelen we veiligheid altijd zo. |
| Beoordeling | Goedgekeurd door de bronbeoordelaar; datum, bewijsreferentie en vervaldatum vastgelegd. |

De voorcontrole accepteert EAN-13 naast dezelfde GTIN-14 met voorloopnul. Dat is een notatieverschil, geen bewijs voor een etiket of dezelfde samenstelling. Een hash, aangevinkt veld of bewijs-ID bewijst op zichzelf niet dat iemand het heeft nagekeken. De worker krijgt alleen toegestane bronfeiten en bewijsreferenties, geen foto's uit de app. Werkelijke broninhoud, akkoord en hergebruik afzonderlijk controleren vóór opname. De voorcontrole voegt niets rechtstreeks toe aan de catalogus of de vrijgavelijst.

`node --test scripts/productscan-proef/source-admission.test.mjs`: 15 controles met fictieve gegevens. Geen werkelijke productgoedkeuring, instructie of veiligheidsantwoord.
