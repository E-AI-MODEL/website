// The statistics service cuts an answer off at 1000 rows. The page must still show every day.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

for (const language of ['nl', 'en']) {
  const source = readFileSync(`${language}/insights/index.html`, 'utf8');
  const part = (from, to) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from)));
  const code = part('function days(n){', 'function totals(') + part('var LIMIT=1000;', 'async function update(');
  const load = perDay => {
    const requests = [];
    const context = vm.createContext({Date, Error, service: 'https://x/', fetch: async url => {
      const n = Number(url.split('=')[1]);
      requests.push(n);
      const rows = vm.runInContext(`days(${n})`, context).flatMap(day =>
        Array.from({length: perDay(day)}, (_, i) => ({day, path: '/' + i, event: 'pagina', device: 'desktop', count: 1})));
      return {ok: true, json: async () => ({rows: rows.slice(0, 1000)})};
    }});
    vm.runInContext(code, context);
    return {requests, read: n => vm.runInContext(`readAll(${n})`, context)};
  };
  test(`${language}: every day is complete, also with thousands of rows`, async () => {
    for (const [perDay, n] of [[210, 30], [210, 90], [999, 7], [3, 90], [250, 30], [0, 7]]) {
      const page = load(() => perDay);
      assert.equal((await page.read(n)).length, perDay * n, `${perDay} a day, ${n} days`);
    }
  });
  test(`${language}: a single day that does not fit is reported, not shown as complete`, async () => {
    await assert.rejects(load(() => 1200).read(7), /Incomplete data/);
  });
}
