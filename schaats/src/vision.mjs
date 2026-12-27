function luminance(image, x, y) {
  const {width: w, height: h, data} = image;
  if (x < 1 || x >= w - 2 || y < 1 || y >= h - 2) return null;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const grey = (xx, yy) => {const i = (yy * w + xx) * 4; return data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722;};
  return (grey(x0, y0) * (1 - fx) + grey(x0 + 1, y0) * fx) * (1 - fy) + (grey(x0, y0 + 1) * (1 - fx) + grey(x0 + 1, y0 + 1) * fx) * fy;
}

export function traceEdge(image, start, end, seed, band = 24) {
  const dx = end.x - start.x, dy = end.y - start.y, length = Math.hypot(dx, dy);
  if (length < 150) throw new Error('Het ijzer is te klein in beeld. Kies minstens 150 beeldpixels.');
  const tx = dx / length, ty = dy / length, nx = -ty, ny = tx;
  const seedX = ((seed.x - start.x) * tx + (seed.y - start.y) * ty) / length;
  const seedY = (seed.x - start.x) * nx + (seed.y - start.y) * ny;
  if (seedX < .15 || seedX > .85 || Math.abs(seedY) > band - 2) throw new Error('Kies het derde punt op de rand, in het middelste deel en binnen de zoekstrook.');
  const columns = Math.min(800, Math.floor(length / 2));
  const rows = band * 2 + 1;
  const prev = new Float64Array(rows), next = new Float64Array(rows);
  const back = Array.from({length: columns}, () => new Int16Array(rows));
  const scoreGrid = [];
  for (let k = 0; k < columns; k++) {
    const t = k / (columns - 1), cx = start.x + dx * t, cy = start.y + dy * t;
    const expected = seedY * t * (1 - t) / (seedX * (1 - seedX));
    const scores = new Float64Array(rows);
    for (let j = 0; j < rows; j++) {
      const off = j - band, x = cx + nx * off, y = cy + ny * off;
      const lo = luminance(image, x - nx * 1.5, y - ny * 1.5), hi = luminance(image, x + nx * 1.5, y + ny * 1.5);
      const strength = lo === null || hi === null ? 0 : Math.abs(hi - lo);
      scores[j] = strength;
      let best = -Infinity, index = j;
      for (let q = Math.max(0, j - 2); q <= Math.min(rows - 1, j + 2); q++) {
        const value = prev[q] - 3 * (q - j) ** 2;
        if (value > best) {best = value; index = q;}
      }
      const anchor = Math.abs(t - seedX) < .02 ? 5 : (k < 3 || k >= columns - 3 ? 5 : .12);
      next[j] = (k ? best : 0) + strength - anchor * (off - expected) ** 2;
      back[k][j] = index;
    }
    prev.set(next); scoreGrid.push(scores);
  }
  let j = prev.indexOf(Math.max(...prev));
  const points = [], strengths = [];
  let boundary = 0;
  for (let k = columns - 1; k >= 0; k--) {
    const scores = scoreGrid[k];
    const v0 = scores[Math.max(0, j - 1)], v1 = scores[j], v2 = scores[Math.min(rows - 1, j + 1)];
    const denom = v0 - 2 * v1 + v2;
    const subpixel = denom < -1e-6 ? Math.max(-.5, Math.min(.5, .5 * (v0 - v2) / denom)) : 0;
    const off = j - band + subpixel, t = k / (columns - 1);
    points.push({x: start.x + dx * t + nx * off, y: start.y + dy * t + ny * off});
    strengths.push(v1);
    if (j < 2 || j >= rows - 2) boundary++;
    j = back[k][j];
  }
  points.reverse(); strengths.reverse();
  const coverage = strengths.filter(v => v >= 18).length / strengths.length;
  const meanStrength = strengths.reduce((a, b) => a + b, 0) / strengths.length;
  let largestGap = 0, gap = 0;
  for (const s of strengths) {gap = s < 18 ? gap + 1 : 0; largestGap = Math.max(gap, largestGap);}
  if (coverage < .94 || largestGap / columns > .035 || meanStrength < 22 || boundary / columns > .02) throw new Error('De rand is niet volledig duidelijk. Maak het beeld vrij en controleer licht en scherpte.');
  return {points, coverage, meanStrength};
}

export function frameSignature(image) {
  const values = [];
  for (let y = .05; y < 1; y += .1) for (let x = .05; x < 1; x += .1) values.push(luminance(image, x * image.width, y * image.height) ?? 0);
  return values;
}

export function frameDifference(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  return Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length);
}

/** Find a single approximately horizontal contrast edge inside the displayed guide.
 * This is a geometric candidate, not OCR, not scale calibration and not blade identity.
 * The user must verify the line. Weak/truncated/ambiguous evidence returns no candidate.
 */
export function edgeGuide(image) {
  const {width:w, height:h} = image;
  return {x0:Math.round(w*.10), x1:Math.round(w*.90), y0:Math.round(h*.40), y1:Math.round(h*.60)};
}
export function detectEdgeCandidate(image) {
  const {x0,x1,y0,y1}=edgeGuide(image), span=x1-x0;
  if(span<150 || y1-y0<16) throw new Error('Zet het hele glijgedeelte in de meetstrook.');
  const count=21, step=Math.max(2,Math.round((y1-y0)/34)), margin=Math.max(3,Math.ceil(step*.72));
  const sample=Array.from({length:count},(_,i)=>{
    const x=x0+span*i/(count-1), arr=[];
    for(let y=y0;y<=y1;y++) {const low=luminance(image,x,y-1.5), high=luminance(image,x,y+1.5);arr.push(high===null||low===null?0:high-low);}
    return arr;
  });
  function peak(i,y,sign) {
    let best={strength:0,y};
    for(let v=Math.max(y0,Math.round(y)-margin);v<=Math.min(y1,Math.round(y)+margin);v++) {
      const strength=sample[i][v-y0]*sign;
      if(strength>best.strength)best={strength,y:v};
    }
    return best;
  }
  const candidates=[];
  // Coarse line search, followed by full-resolution traceEdge; no target radius prior.
  for(let a=y0+margin;a<=y1-margin;a+=step)for(let b=y0+margin;b<=y1-margin;b+=step) {
    if(Math.abs(b-a)>span*.10) continue;
    for(const sign of [-1,1]) {
      const peaks=sample.map((_,i)=>peak(i,a+(b-a)*i/(count-1),sign));
      const coverage=peaks.filter(p=>p.strength>=25).length/count;
      if(coverage<.95||peaks[0].strength<25||peaks[count-1].strength<25)continue;
      const strength=peaks.reduce((sum,p)=>sum+Math.min(180,p.strength),0)/count;
      candidates.push({peaks,strength,coverage});
    }
  }
  candidates.sort((a,b)=>b.strength-a.strength);
  const best=candidates[0];
  if(!best||best.strength<35)throw new Error('Geen doorlopende rand in de meetstrook.');
  const separate=other=>other.peaks.filter((p,i)=>Math.abs(p.y-best.peaks[i].y)>Math.max(5,margin)).length>=count*.70;
  if(candidates.some(c=>c!==best&&c.strength>=best.strength*.82&&separate(c)))throw new Error('Meerdere randen. Leg alleen de snijrand in de strook.');
  const anchors=[{x:x0,y:best.peaks[0].y},{x:x1,y:best.peaks[count-1].y},{x:(x0+x1)/2,y:best.peaks[(count-1)/2].y}];
  const traced=traceEdge(image,...anchors,Math.max(16,margin+10));
  // Enforce candidate remains in guide over the complete measurement interval.
  if(traced.points.some(p=>p.y<y0||p.y>y1))throw new Error('Rand buiten de meetstrook.');
  const aligned=best.peaks.filter((p,i)=>Math.abs(p.y-traced.points[Math.round(i/(count-1)*(traced.points.length-1))].y)<=Math.max(4,margin*.6)).length/count;
  if(aligned<.95)throw new Error('De rand verandert binnen de meetstrook.');
  // Use re-traced endpoints and midpoint so subsequent measurement follows same pixels.
  return {anchors:[traced.points[0],traced.points.at(-1),traced.points[Math.floor(traced.points.length/2)]],points:traced.points,coverage:traced.coverage};
}
