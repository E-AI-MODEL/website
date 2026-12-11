// Fixed before scoring. False suggestions matter more than extra suggestions.
export const cases=Object.freeze([
  ['cal','prick','Luwe Straat Appelsap Met een prikkel op de tong',94,'bruis'],
  ['cal','quarter','Oeverkant Druivensap Een kwart van een liter',93,'hoeveelheid'],
  ['cal','cold','Hoeklicht Appelsap Na gebruik koud wegzetten',88,'bewaren'],
  ['cal','taste','Veld Appelsap Toon van rijpe groene appels',94,'smaak'],
  ['cal','plain','Vroege Vallei Appelsap',94,null],
  ['cal','generic','Zonrijp Appelsap Gewoon lekker',91,null],
  ['cal','brand','Koele Bron Druivensap Duurzaam verpakt',95,null],
  ['holdout','fizz','Morgenstroom Sinaasappelsap Zacht parelend op de tong',95,'bruis'],
  ['holdout','drink-volume','Zilveren Erf Appelsap Goed voor twee glazen van honderd milliliter',93,'hoeveelheid'],
  ['holdout','drink-keep','Lage Berk Druivensap Eenmaal aangebroken terug in de koeling',94,'bewaren'],
  ['holdout','drink-taste','Houtkant Appelsap Met een uitgesproken frisse appeltoon',90,'smaak'],
  ['holdout','empty','Bosrand Druivensap',92,null],
  ['holdout','promo','Treinstrook Sinaasappelsap Heerlijk voor onderweg',97,null],
  ['holdout','holiday','Lange Zomer Druivensap Je favoriete vakantiemoment',89,null],
  ['holdout','recycle','Lichting Appelsap Doe deze fles bij het plastic',94,null],
  ['holdout','non-drink','Sinaasappel Handzeep voor bij de wasbak',97,null],
  ['holdout','blur','Zoethout Appelsap Terug in de koeling',41,null],
  ['holdout','medical','Duinveld Appelsap paracetamol 500 mg',99,null],
  ['holdout','explicit','Kromme Wiel Druivensap 250 ml',93,'skip'],
  ['holdout','two','Vlierboog Appelsap bruisend 200 ml',92,'skip']
].map(Object.freeze));
