# Parameterregister — WP2

Bron van de actuele waarden: bevroren HTML regels 59–83, 160–162, 189, 204 en 251. De app noemt expliciet een illustratief analytisch model. Een bron die een vergelijkbare waarde noemt is niet automatisch de historische bron van de gekozen default. Geen prior afleiden uit een sliderbereik.

| Parameter | App-waarde / bereik | Betekenis en eenheid | Bron / vergelijking | Status / beperking |
|---|---|---|---|---|
| G | 4.30091e-6 | kpc (km/s)^2 per Msun | IAU B3, nominale GM en parsec | gecontroleerd; -1.69 ppm |
| KM_MYR | .001022712165 | kpc per Myr per km/s | AU, parsec, Juliaans jaar | gecontroleerd |
| KPC_LY | 3261.5638 | lichtjaar/kpc | AU, parsec, Juliaans jaar, c | gecontroleerd; geen effect op v |
| R0 | 8.2 kpc | galactocentrische afstand zon | McMillan 2017: 8.20 ± .09; GRAVITY 2022: 8.277 ± .009 statistisch, ca .030 systematisch | plausibele afgeronde conventie; harmoniseer bij vergelijking |
| MBH | 4.297e6 Msun | puntmassa centrum, gebruikt S2-module | GRAVITY 2022: 4.297 ± .012 miljoen, ca .040 miljoen systematisch | bronwaarde herleidbaar; in vParts niet opgenomen; buiten 5 kpc verwaarloosbaar in uitgevoerde contrast |
| Md | 6.8e10 (2–9e10) Msun | totale massa van MN-schijf | Licquia & Newman 2015: stellair 5.17 ± 1.11e10; McMillan 2017 afzonderlijke gas- en stercomponenten | historische onderbouwing onbekend; ster vs ster+gas niet vastgelegd; niet direct gelijkstellen |
| a | 2.6 kpc | radiale MN-parameter | Miyamoto & Nagai 1975; Smith et al. 2015; McMillan dunne exponentiële Rd 2.50 kpc | gekozen MN-parameter; niet identiek aan exponentiële Rd; historische herkomst onbekend |
| b | .28 kpc | verticale MN-parameter | Miyamoto & Nagai 1975 | niet identiek aan exponentiële schaalhoogte; uit midplane-v niet te bepalen |
| Mb | 1.0e10 (.2–2.2e10) Msun | totale Hernquist-verdikkingsmassa | Hernquist 1990; Licquia & Newman bulge+bar .91 ± .07e10; McMillan best fit .923e10 | vergelijkbare orde; bolvormige Hernquist ≠ werkelijke balk; exacte oorsprong onbekend |
| ab | .6 kpc | Hernquist-schaal | Hernquist 1990 | keuze zonder aangetroffen specifieke fit; niet halfmassastraal |
| Mh | 1.12e12 (.2–2e12) Msun | NFW M(<r200) | NFW 1997; McMillan 2017 rapporteert totale viriale massa 1.30 ± .30e12 | andere massadefinities; geen directe onzekerheid voor onze Mh; halo vs totaal expliciteren |
| c | 10 | r200/rs | Dutton & Macciò 2014 eq. 8 | vaste keuze; context c-massarelatie getest; niet gemeten concentratie |
| r200-coefficient | 210 kpc bij 1e12 Msun | impliciete H0=68.147705 indien 200 rho_crit | NFW-definitie; Planck 2018/2020 67.4 ± .5 | afgeleid, historische bron onbekend; geen kosmologische meting |
| sigma_R | 35 (15–65) km/s | constante radiale dispersie in illustratieve Q | Toomre 1964 | populatie- en radiusafhankelijk in werkelijkheid; geen prior; v_c onafhankelijk |
| Rd_Q | 2.6 kpc | exponentiële oppervlakteprofielschaal | Toomre 1964; Smith 2015 | niet dezelfde dichtheid als MN; materieel effect aangetoond |
| 3.36 | dimensieloos | lokale dunne collisionless schijf | Toomre 1964 | juist binnen aannames; geen globale stabiliteit |
| dr | .02 kpc | eindig verschil voor epicykelfrequentie | WP1 hoge precisie | numerieke stap, geen fysische parameter; WP1 test vanaf .5 kpc |
| R-clamps | .05 / .1 kpc | ondergrens snelheid en afgeleide | code | Q niet voor binnengebied gevalideerd; S2 gescheiden |

## Expliciete modelgrenzen

Axisymmetrisch, statisch potentiaal, cirkelbanen in middenvlak; geen gaspotentiaal als aparte component; geen zelfconsistente distributiefunctie, balk/warp/spiralen niet opgenomen in zwaartekracht. Visuele punten zijn geen gemeten sterren en hebben geen terugkoppeling op de potentiaal. Q is illustratief; verticale structuur en S2-weergave zijn niet in WP2 numeriek gevalideerd. Voor nieuwe empirische validatie: definieer toegestane modelklassen, gemeenschappelijke zonneparameters, baryonische massaconventies, selectie en covariantie voordat nieuwe data worden bekeken.
