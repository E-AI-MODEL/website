# Anatomiespiegel: herkomst en licenties

Gebaseerd op [X-Ray Mirror](https://github.com/Hashem-Al-Ghaili/xray-mirror/tree/ffc9ead78c09e2d63493645d001616285d968569) van Hashem Al-Ghaili (Copyright 2026, MIT). EAI-aanpassingen: Nederlandse bediening, cameracyclus, privacy, educatieve route, modelpose en atlasverbinding. De twee originele ingebedde modelblokken blijven byte-identiek. Zie xray-mirror-MIT.txt.

Anatomische 3D-modellen: [BodyParts3D](https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science, [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/), vereenvoudigd en opnieuw uitgelijnd door Hashem Al-Ghaili. Modelgegevens behouden hun eigen licentie; er is geen echte scan van de gebruiker. De bestaande atlasmodellen hebben hun eigen afzonderlijke licenties.

- Three.js 0.160.0: MIT (three-MIT.txt).
- MediaPipe Tasks Vision 0.10.14: Apache-2.0 (mediapipe-Apache-2.0.txt). De face- en handlandmarker modellen zijn de vastgelegde Google float16 v1-assets; [face model cards](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker), [hand model card en byte-hash](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full).

De build downloadt alleen vastgelegde URL's, verifieert lengte en SHA-256, en publiceert alle runtimebestanden lokaal. Er zijn geen externe runtime-imports in de labcode. De gebruiker moet zelf de camera inschakelen; geen audio, opslag of export van beeld. Browser- en apparaatproeven moeten dit nog zelfstandig bevestigen. Maak geen medische conclusies uit deze generieke 3D-overlay.

Experimentele armweergave: dezelfde atlas, originele bronmeshes en exacte joint-node referenties. Zie de drie oorspronkelijke atlaslicentiebestanden in `arm/`. Pose Landmarker Lite float16 v1 is lokaal vergrendeld, [modelkaart](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite). GLTFLoader, DRACOLoader en BufferGeometryUtils behoren tot Three.js 0.160.0. Armregistratie is een beperkte 2D projectie met benaderde gewrichtsvervorming en geen individuele anatomische meting; visuele camera- en anatomische validatie zijn noodzakelijke vervolgstappen.

De experimentele armregistratie gebruikt gepaarde beeld- en [model-wereldlandmarks](https://developers.google.com/edge/api/mediapipe/js/tasks-vision.landmark) van Pose Landmarker. De diepte is relatief geschat met een gedeelde projectieschaal; beeldankers blijven behouden. De toepassing weigert onderling afwijkende schattingen en toont een vlakke status als diepte ontbreekt. Dit is geen gekalibreerde dieptemeting of medische afbeelding.

Arm en hand delen nu dezelfde geprojecteerde pols. De handbotten zijn dezelfde 16 genormaliseerde meshonderdelen als in het vastgelegde X-Ray Mirror-bestand (BodyParts3D, CC BY-SA 2.1 JP; code MIT). De build selecteert uitsluitend deze bestaande gegevens uit de al geverifieerde modelblokken. De hand volgt 21 Hand Landmarker-punten, binnen hetzelfde cameraframe als de arm. De atlas levert de armgewrichtsreferenties en palmreferentiecentra voor een geometrische schaalcontrole; het zijn geen gemeten gewrichtspunten van de gebruiker. De app koppelt alleen een voldoende nabije, eenduidige hand met overeenkomende zijde aan de pols; bij twee nabije polsen wordt niet gekoppeld; bij een close-up zonder arm kan één hand zelfstandig verschijnen. Voor spieren, vaten en zenuwen toont de arm alleen de eerder beschikbare referentielagen. GPU-tracking wordt geprobeerd met CPU-terugval; bij herkenbare softwarematige WebGL-rendering wordt direct CPU gebruikt. Bij gecombineerde tracking krijgen beide modellen één lokaal tijdelijk cameraframe, dat direct na verwerking wordt gewist. De beeldstilstandcontrole telt verwerkingstijd niet als camerastilstand. De aangepaste filter reageert sterker op grote bewegingen dan op kleine schommelingen; dit is nog geen gemeten prestatieverbetering op een telefoon.

Een gecontroleerde echte foto van een rechterhand liet in de vastgelegde Tasks-modelversie de ruwe categorie Right zien (Chromium/WebKit). De eerdere inverse omzetting in de gecombineerde armroute is daarom gecorrigeerd; beeldspiegeling gebeurt alleen in de weergave. Dit is geen algemene uitspraak over andere MediaPipe-versies.

### Optional head association and optical cover registration

The camera projection uses its native aspect ratio and the same centre-cover
transform as the video; display resizing does not claim a calibrated lens or
physical distance. The optional technical-data view can sample the already
pinned MediaPipe Pose Landmarker Lite (same local asset as the arm). Face and
Pose observations are associated from the same temporary image using shared
eye/nose locations, with visibility and ambiguity rejection. Pose ear points
are estimates, not measured ear geometry, not facial identity, and not treated
as homologous skull fitting anchors. The atlas temporal bone node origins are
not outer-ear landmarks; no arbitrary correspondence is introduced. Scalp,
behind-ear and occluded anatomy remain reference-model estimates. The auxiliary
model is loaded only on request in the technical-data view and is closed on
Stop/Freeze/navigation. No image, observation or identity is persisted.

## Registratie op de persoon (december 2026)

De plaatsing gebruikt 43 vaste punten van het canonieke gezichtsmodel van MediaPipe (`canonical_face_model.obj`, Google, Apache-2.0; zie `mediapipe-Apache-2.0.txt`). De vaste correctie tussen dat gezicht en de gepinde botmodellen (oogkassen 0,27 cm hoger en 3,5% breder) is op de modellen zelf bepaald. De onderrand van de kaak volgt het kinpunt met een aangenomen weefseldikte van ongeveer 0,7 cm. Het deel van het gepinde schedelmodel dat bij het ondertandvlees hoort, beweegt nu met de onderkaak mee; de modelgegevens zelf zijn niet gewijzigd.

Bij Uitlijnen staat het camerabeeld stil en meet het bestaande Pose-model eenmalig de oorpunten en, alleen als de bovenkant van het hoofd de kleur van het voorhoofd heeft, de kruin. Bij haar blijft de schedelhoogte een schatting. Dit zijn weergavecorrecties van een algemeen model, geen metingen van iemands schedel. Beeldpunten en verhoudingen blijven in het geheugen van de pagina.

## Eén app (december 2026)

Hoofd, handen en beide armen draaien in één camerabeeld met dezelfde lagen. Als hand en arm bij elkaar horen, gebruiken ze samen het polspunt van de Hand Landmarker, omdat dat nauwkeuriger is dan het polspunt van de Pose Landmarker. De eerdere aparte armpagina en haar eigen kopie van de handbotten zijn vervallen; oude links openen dezelfde app. Pauze bewaart alleen de plaatsing van het algemene model, geen beeld en geen herkenningspunten.

De romp, organen en benen komen uit dezelfde vastgelegde atlasbestanden als de 3D-atlas (BodyParts3D en Z-Anatomy). De build kopieert de gekozen onderdelen ongewijzigd en legt per bestand een controlegetal vast in `arm/body-manifest.json`. Voortplantingsorganen zijn weggelaten. De romp volgt je schouders en, als die te zien zijn, je heupen. Zonder zichtbare heupen is de stand van de buik een aanname. Organen worden geplaatst op basis van het skelet en niet waargenomen.

## Bediening en weergave (27 december 2026)

Het camerabeeld wordt in een tijdelijk canvas getekend met dezelfde centrale uitsnede als de herkenningspunten en het model. Stop en Pauze wissen dat canvas. Links/rechts en boven/onder verdelen de hele anatomie over het scherm, inclusief namen. Dit is een vergelijking met het camerabeeld, geen anatomisch snijvlak.

De orgaanweergave start met het hart. Longen, spijsvertering en nieren/blaas kunnen afzonderlijk worden gekozen. In het overzicht Alle kunnen de longen worden afgezwakt of verborgen. De algemene cameraschuif werkt op het hele camerabeeld.

Handdetecties worden aanvullend gecontroleerd op geldige punten, redelijke verhoudingen en meerdere opeenvolgende waarnemingen. Een betrouwbare armwaarneming wordt gebruikt om een hand elders in het beeld af te wijzen. Losse handen in close-up blijven mogelijk. Beide armen krijgen samen een eenduidige handtoewijzing; een onduidelijke koppeling wordt weggelaten. Deze controles verminderen mogelijke foutdetecties, maar bewijzen niet dat een herkend lichaamsdeel altijd een hand is.

De verschillende tekenrondes gebruiken een gedeelde relatieve diepte. De oorsprong is het midden tussen de schouders; hand- en hoofdplaatsing worden daarop aangesloten waar betrouwbare modelpunten beschikbaar zijn. Dit herstelt de vaste tekenvolgorde, maar blijft een schatting uit een RGB-camera. Pauze wist ook de eerdere herkenningspunten uit het lichaamsfilter en houdt de modelmatrices vast.
