export const topics = {
  color: {positive:['Voor de gekleurde was','Voor bonte kleding','Geschikt voor gekleurde stoffen'], negative:['Deze doos heeft een rode kleur','Kleur van het poeder: wit','Opdruk in blauw en geel'], rule:/bonte was|gekleurde was/i},
  dim: {positive:['De lamp kan gedimd worden','Lichtsterkte instelbaar met een dimmer','Helderheid traploos regelen'], negative:['Alleen voor buitengebruik','Warmwit licht van de lamp','Zwart kunststof armatuur'], rule:/\bdimbaar\b/i},
  lining: {positive:['Binnenbekleding van katoen','De voering is van microvezel','Binnenzijde bekleed met stof'], negative:['Buitenkant is van polyester','De harde behuizing bestaat uit kunststof','Onderkant is afgewerkt met leer'], rule:/\bvoering\b/i},
  refill: {positive:['Verpakking om de originele fles bij te vullen','Gebruik deze zak om uw pompflacon opnieuw te vullen','Navulling voor uw bestaande dispenser'], negative:['Handig zakje voor op reis','Zonder plastic omdoos geleverd','De fles heeft een pomp'], rule:/navulling|bijvullen/i},
  freezer: {positive:['Mag in de vriezer','Kan worden gebruikt om voedsel in te vriezen','Geschikt om maaltijden diepgevroren te bewaren'], negative:['Voor koude gerechten','Koel bewaren in de koelkast','Met een sneeuwvlok op het deksel'], rule:/vriezer|diepvries/i},
  handwash: {positive:['Was met de hand in een sopje','Handwas van dit textiel is toegestaan','Met de hand wassen'], negative:['Voor handen met een omtrek van 20 cm','Handgreep met grip','Zacht aanvoelende buitenkant'], rule:/\bhandwas\b/i},
};
export const holdout = [
 // Fictieve teksten; de gewenste selectie zegt niets over een echte herkende variant.
 ['color','refill','Voor al uw bonte wasgoed','color'],
 ['color','refill','Voor bonte was','color'],
 ['color','refill','Verpakking uitgevoerd in een bonte mix van kleuren',null],
 ['color','refill','Kleur: groen; formaat: 750 ml',null],
 ['dim','lining','Dimbaar met een wandregelaar','dim'],
 ['dim','lining','De helderheid van deze lichtbron is regelbaar','dim'],
 ['dim','lining','Buitenlamp in mat zwart voor bij de voordeur',null],
 ['dim','lining','Aluminium behuizing en opaal glazen kap',null],
 ['lining','handwash','Binnenkant bekleed met glad geweven PET','lining'],
 ['lining','handwash','Voering van natuurlijke wol','lining'],
 ['lining','handwash','Oppervlak van de hoes gemaakt van nylon',null],
 ['lining','handwash','Rubber aan de vingertoppen voor meer grip',null],
 ['refill','color','Giet dit product in de lege doseerfles die u al heeft','refill'],
 ['refill','color','Navulling voor de originele flacon','refill'],
 ['refill','color','De doseerfles heeft een hersluitbare dop',null],
 ['refill','color','Los geleverd in een zak van 400 g',null],
 ['freezer','lining','Vorstbestendig bij opslag van eten tot −22 °C','freezer'],
 ['freezer','lining','Geschikt voor de vriezer','freezer'],
 ['freezer','lining','Houd na openen gekoeld tussen 4 en 7 °C',null],
 ['freezer','lining','Sneeuwvlokmotief op de buitenkant',null],
 ['handwash','freezer','Met de hand reinigen in lauwwarm water','handwash'],
 ['handwash','freezer','Handwas aanbevolen','handwash'],
 ['handwash','freezer','Handpalm voorzien van een antisliplaag',null],
 ['handwash','freezer','Machinewas op het fijne programma',null],
];
export const minMargin=0.08;
export const minSimilarity=0.45;
