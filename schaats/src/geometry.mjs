export function finite(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} moet een getal zijn.`);
  return value;
}

export function arcHeight(x, length, radiusM, direction = 1) {
  const radius = finite(radiusM, 'Radius') * 1000;
  if (length <= 0 || radius <= length / 2 || !Number.isFinite(length)) throw new Error('Radius of meetlengte is ongeldig.');
  const u = x - length / 2;
  const a = Math.sqrt(Math.max(0, radius * radius - u * u));
  const b = Math.sqrt(radius * radius - length * length / 4);
  return direction * (length * length / 4 - u * u) / (a + b);
}

export function solve(matrix, vector) {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let i = col + 1; i < n; i++) if (Math.abs(a[i][col]) > Math.abs(a[pivot][col])) pivot = i;
    if (Math.abs(a[pivot][col]) < 1e-10) throw new Error('De gekozen punten leveren geen bruikbare kalibratie op.');
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const d = a[col][col];
    for (let j = col; j <= n; j++) a[col][j] /= d;
    for (let i = 0; i < n; i++) if (i !== col) {
      const factor = a[i][col];
      for (let j = col; j <= n; j++) a[i][j] -= factor * a[col][j];
    }
  }
  return a.map(row => row[n]);
}

export function validQuad(points) {
  if (points.length !== 4 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
  const crosses = points.map((a, i) => {
    const b = points[(i + 1) % 4], c = points[(i + 2) % 4];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  });
  const area = Math.abs(points.reduce((sum, a, i) => {
    const b = points[(i + 1) % 4]; return sum + a.x * b.y - a.y * b.x;
  }, 0)) / 2;
  return area > 1000 && (crosses.every(v => v > 1) || crosses.every(v => v < -1));
}

export function homography(from, to) {
  const a = [], b = [];
  from.forEach(({x, y}, i) => {
    const {x: u, y: v} = to[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  });
  return [...solve(a, b), 1];
}

export function project(h, p) {
  const d = h[6] * p.x + h[7] * p.y + h[8];
  if (Math.abs(d) < 1e-10) throw new Error('Punt ligt buiten het bruikbare meetvlak.');
  return {x: (h[0] * p.x + h[1] * p.y + h[2]) / d, y: (h[3] * p.x + h[4] * p.y + h[5]) / d};
}

export function calibration(corners, width, height) {
  if (!validQuad(corners)) throw new Error('Kies vier hoeken rondom één rechthoek, zonder kruisende lijnen.');
  if (!(width >= 50 && width <= 1000 && height >= 10 && height <= 500)) throw new Error('Gebruik een referentie van 50–1000 mm breed en 10–500 mm hoog.');
  const world = [{x: 0, y: 0}, {x: width, y: 0}, {x: width, y: height}, {x: 0, y: height}];
  return {forward: homography(corners, world), inverse: homography(world, corners), corners, width, height};
}

export function chordCoordinates(points) {
  // Use one physical orientation regardless of which endpoint was tapped first.
  const first = points[0], last = points.at(-1);
  const ordered = first.x > last.x || (first.x === last.x && first.y > last.y) ? [...points].reverse() : points;
  const start = ordered[0], end = ordered.at(-1);
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!(length >= 50 && length <= 700)) throw new Error('Kies een zichtbaar glijgedeelte van 50–700 mm. Controleer de schaal.');
  const tangent = {x: dx / length, y: dy / length};
  const normal = {x: -tangent.y, y: tangent.x};
  return {
    length,
    points: ordered.map(p => ({x: (p.x - start.x) * tangent.x + (p.y - start.y) * tangent.y, y: (p.x - start.x) * normal.x + (p.y - start.y) * normal.y})),
    toWorld: (x, y) => ({x: start.x + tangent.x * x + normal.x * y, y: start.y + tangent.y * x + normal.y * y})
  };
}

function leastSquares(points, basis) {
  const cols = basis(points[0].x).length;
  const a = Array.from({length: cols}, () => Array(cols).fill(0)), b = Array(cols).fill(0);
  for (const p of points) {
    const terms = basis(p.x);
    for (let i = 0; i < cols; i++) {
      b[i] += terms[i] * p.y;
      for (let j = 0; j < cols; j++) a[i][j] += terms[i] * terms[j];
    }
  }
  return solve(a, b);
}

export function analyzeProfile(worldPoints, radiusM, direction = 1) {
  if (worldPoints.length < 20) throw new Error('Te weinig randpunten.');
  const chord = chordCoordinates(worldPoints), L = chord.length;
  const normalized = chord.points.map(p => ({x: p.x / L - 0.5, y: p.y}));
  const [a, b, c] = leastSquares(normalized, u => [u * u, u, 1]);
  const curvature = (2 * a / (L * L)) / (1 + (b / L) ** 2) ** 1.5;
  const radiusEstimate = Math.abs(curvature) < 1e-9 ? null : 1 / Math.abs(curvature) / 1000;
  // Only translation and tilt may align the target. Curvature is never changed.
  const difference = chord.points.map(p => ({x: p.x / L - 0.5, y: p.y - arcHeight(p.x, L, radiusM, direction)}));
  const [tilt, offset] = leastSquares(difference, u => [u, 1]);
  const profile = chord.points.map(p => {
    const target = arcHeight(p.x, L, radiusM, direction) + tilt * (p.x / L - 0.5) + offset;
    return {x: p.x, y: p.y, target, delta: p.y - target};
  });
  const rms = Math.sqrt(profile.reduce((sum, p) => sum + p.delta ** 2, 0) / profile.length);
  const fitRms = Math.sqrt(normalized.reduce((sum, p) => sum + (p.y - (a * p.x * p.x + b * p.x + c)) ** 2, 0) / normalized.length);
  return {length: L, radiusEstimate, bulge: -Math.sign(a), rms, fitRms, maxDelta: Math.max(...profile.map(p => Math.abs(p.delta))), profile, toWorld: chord.toWorld};
}

export function validateRecord(record) {
  if (!record || record.schema !== 'schaatsradius/1' || record.status !== 'experimental' || !Array.isArray(record.worldPoints)) throw new Error('Geen geldig Schaatsradius-bestand.');
  if (record.worldPoints.length < 20 || record.worldPoints.length > 5000 || record.worldPoints.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > 5000 || Math.abs(p.y) > 5000)) throw new Error('Ongeldige meetpunten.');
  if (!(record.radiusM >= 5 && record.radiusM <= 100) || ![1, -1].includes(record.direction)) throw new Error('Ongeldige doelradius.');
  if (!['manual', 'machine'].includes(record.mode) || !['left', 'right'].includes(record.skate) || typeof record.createdAt !== 'string' || !Number.isFinite(Date.parse(record.createdAt))) throw new Error('Ongeldige meetgegevens.');
  return record;
}
