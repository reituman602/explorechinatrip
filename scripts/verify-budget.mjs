import assert from 'node:assert/strict';
import { calculateBudget, exampleBudget } from '../src/lib/tools/trip-budget.ts';
const calculate = changes => calculateBudget({ ...exampleBudget, ...changes });
const example = calculate({});
assert.equal(example.total, 39000);
assert.equal(example.missing.length, 6);
assert.equal(example.nights, 9);
assert.equal(calculate({ wall: 'walk', travelers: '3' }).total, 16500);
assert.equal(calculate({ wall: 'entry', travelers: '1' }).total, 4000);
const full = calculate({ days: '7', travelers: '3', rooms: '2', room: '100.01',
  daily: '1', travel: '1', sights: '1', private: '2', extras: '1', wall: 'skip' });
assert.equal(full.total, 123012);
assert.equal(full.perPerson, 41004);
assert.equal(full.perDay, 5858);
assert.deepEqual(full.missing, []);
assert.equal(calculate({days:'1',room:'42',wall:'skip'}).total, 0);
assert.equal(calculate({days:'1'}).missing.length, 5);
assert.equal(calculate({private:'0'}).missing.length, 5);
for (const value of ['-1','abc','NaN','1e10','0.005','100000000']) assert.ok(calculate({daily:value}).error);
for (const changes of [{travelers:'0'},{travelers:'1.5'},{rooms:'51'},{days:'91'},{days:''}]) {
  assert.ok(calculate(changes).error);
}
console.log('Budget checks passed for group costs, room nights, admission options, missing prices and invalid values.');

assert.equal(calculate({visits:['palaceHigh','panda','panda']}).total,62000);
assert.equal(calculate({visits:['palaceLow'],wall:'skip'}).total,8000);
assert.ok(calculate({visits:['palaceHigh','palaceLow']}).error);
assert.equal(calculate({room:'541.40',days:'3',wall:'skip'}).total,108280);
