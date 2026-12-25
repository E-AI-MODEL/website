# Anatomiespiegel: herkomst en licenties

Gebaseerd op [X-Ray Mirror](https://github.com/Hashem-Al-Ghaili/xray-mirror/tree/ffc9ead78c09e2d63493645d001616285d968569) van Hashem Al-Ghaili (Copyright 2026, MIT). EAI-aanpassingen: Nederlandse bediening, cameracyclus, privacy, educatieve route, modelpose en atlasverbinding. De twee originele ingebedde modelblokken blijven byte-identiek. Zie xray-mirror-MIT.txt.

Anatomische 3D-modellen: [BodyParts3D](https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science, [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/), vereenvoudigd en opnieuw uitgelijnd door Hashem Al-Ghaili. Modelgegevens behouden hun eigen licentie; er is geen echte scan van de gebruiker. De bestaande atlasmodellen hebben hun eigen afzonderlijke licenties.

- Three.js 0.160.0: MIT (three-MIT.txt).
- MediaPipe Tasks Vision 0.10.14: Apache-2.0 (mediapipe-Apache-2.0.txt). De face- en handlandmarker modellen zijn de vastgelegde Google float16 v1-assets; [face model cards](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker), [hand model card en byte-hash](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full).

De build downloadt alleen vastgelegde URL's, verifieert lengte en SHA-256, en publiceert alle runtimebestanden lokaal. Er zijn geen externe runtime-imports in de labcode. De gebruiker moet zelf de camera inschakelen; geen audio, opslag of export van beeld. Browser- en apparaatproeven moeten dit nog zelfstandig bevestigen. Maak geen medische conclusies uit deze generieke 3D-overlay.

Experimentele armweergave: dezelfde atlas, originele bronmeshes en exacte joint-node referenties. Zie de drie oorspronkelijke atlaslicentiebestanden in `arm/`. Pose Landmarker Lite float16 v1 is lokaal vergrendeld, [modelkaart](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite). GLTFLoader, DRACOLoader en BufferGeometryUtils behoren tot Three.js 0.160.0. Armregistratie is een beperkte 2D projectie met benaderde gewrichtsvervorming en geen individuele anatomische meting; visuele camera- en anatomische validatie zijn noodzakelijke vervolgstappen.

De experimentele armregistratie gebruikt gepaarde beeld- en [model-wereldlandmarks](https://developers.google.com/edge/api/mediapipe/js/tasks-vision.landmark) van Pose Landmarker. De diepte is relatief geschat met een gedeelde projectieschaal; beeldankers blijven behouden. De toepassing weigert onderling afwijkende schattingen en toont een vlakke status als diepte ontbreekt. Dit is geen gekalibreerde dieptemeting of medische afbeelding.
