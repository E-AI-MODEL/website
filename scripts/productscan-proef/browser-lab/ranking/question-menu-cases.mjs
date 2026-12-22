// Excluded rows expect no menu. Neutral expects the complete order without a highlighted choice.
// Ties accept either of the truly distinct clues first, but both must be in the first two.
export const cases=Object.freeze([
  ['sparkle','Oever Appelsap Met fijne bubbeltjes',94,['bruis']],
  ['volume','Ochtend Druivensap 25 cl',94,['hoeveelheid']],
  ['keep','Molenkant Sinaasappelsap Na openen gekoeld houden',91,['bewaren']],
  ['flavour','Vogelkam Appelsap Fris fruitig',93,['smaak']],
  ['paraphrase-fizz','Boomtak Appelsap Licht tintelend op de tong',90,['bruis']],
  ['paraphrase-volume','Zondag Druivensap Klein flesje, een kwart van een liter',88,['hoeveelheid']],
  ['paraphrase-keep','Wolk Appelsap Zet na gebruik koud weg',92,['bewaren']],
  ['two','Vuurtoren Druivensap 750 ml Met koolzuur',96,['hoeveelheid','bruis']],
  ['two-alt','Veldweg Sinaasappelsap Fruitig Na openen in de koelkast',90,['smaak','bewaren']],
  ['plain','Vroege Zon Appelsap',94,'neutral'],
  ['generic','Avondrood Appelsap Gewoon lekker',91,'neutral'],
  ['unknown','Buitenpad Vloeibare handzeep',98,'exclude'],
  ['conflict','Steenhart Appelsap Druivensap keuze',96,'exclude'],
  ['poor','Onrust Druivensap bruisend',49,'exclude'],
  ['medicine-signal','Buitennaam Appelsap ibuprofen 400 mg',99,'exclude'],
  ['alcohol-signal','Nachtwind Druivensap 5 procent alcohol',96,'exclude']
].map(Object.freeze));
