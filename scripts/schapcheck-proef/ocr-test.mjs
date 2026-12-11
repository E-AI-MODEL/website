import { readTag, closeTagReader } from './ocr.mjs';

const tags = {
  loyalty: ['Volle yoghurt 400 g', '€ 2,79', '2 voor € 4,00 met Bonuskaart', '€ 6,98 per kg'],
  plain: ['Volle yoghurt 500 g', '€ 2,69', '€ 5,38 per kg'],
  multipack: ['Bruiswater 6 × 330 mL', '€ 3,49', '€ 1,76 per L'],
  angle: ['Pasta 500 g', '€ 2,19', '€ 4,38 per kg'],
  glare: ['Koffie 250 g', '€ 4,39', '€ 17,56 per kg'],
  comparator: ['Rijst 500 g', '€ 3,19', '€ 6,38 per kg'],
  recovered: ['Rijst 500 g', '€ 3,49', '€ 6,98 per kg'],
  clipped: ['Rijst 500 g', '€ 3,49'],
  uncertain: ['2e halve prijs', 'Actie op verschillende smaken', '€ 2,79'],
};

export function draw(key) {
  const lines = tags[key];
  const canvas = document.createElement('canvas');
  canvas.width = key === 'clipped' ? 350 : 780; canvas.height = 310;
  const c = canvas.getContext('2d');
  c.fillStyle = '#f5f0cf'; c.fillRect(0, 0, canvas.width, canvas.height);
  if (key === 'angle') {c.translate(16, 25); c.rotate(-0.075);}
  c.textBaseline = 'top';
  c.font = 'bold 35px sans-serif'; c.fillStyle = '#151515'; c.fillText(lines[0], 24, 25);
  c.font = 'bold 90px sans-serif';
  c.fillText(lines[1], key === 'clipped' ? 220 : 24, 74);
  c.font = 'bold 30px sans-serif';
  for (let i=2;i<lines.length;i++) c.fillText(lines[i],24,196+(i-2)*47);
  if (key === 'glare') {
    const g = c.createLinearGradient(46,0,410,85);
    g.addColorStop(0,'#ffffff00');g.addColorStop(.38,'#ffffffce');
    g.addColorStop(.74,'#ffffff24');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,canvas.width,canvas.height);
  }
  return canvas;
}

window.runOCRCase = async key => {
  const canvas = draw(key);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  const file = new File([blob], 'synthetic-shelf-tag.jpg', {type: blob.type});
  const t = performance.now();
  const result = await readTag(file);
  return {...result, ms: Math.round(performance.now()-t)};
};
window.runOCRError = async () => {
  try {
    await readTag(new Blob(['NON_IMAGE_PRIVATE_TEST_CANARY'],{type:'image/jpeg'}));
    return null;
  } catch (e) { return e.name; }
};
window.closeTagReader = closeTagReader;
