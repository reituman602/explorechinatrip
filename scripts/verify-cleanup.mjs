import { build } from 'esbuild';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const result = await build({entryPoints:['workers/cleanup/index.ts'],bundle:true,write:false,format:'esm'});
const { default: worker } = await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
assert.equal(worker.fetch, undefined);
const db = new DatabaseSync(':memory:');
db.exec(readFileSync('migrations/0001_custom_inquiries.sql', 'utf8'));
const DB = {
  prepare(sql) {
    return { bind: value => () => ({meta:db.prepare(sql).run(value)}) };
  },
  batch: statements => statements.map(run => run())
};
const event = { scheduledTime:Date.parse('2027-01-10T00:17:00Z') };
for (const delta of [-1,0,1]) {
  const expiry = new Date(event.scheduledTime + delta).toISOString();
  db.prepare("INSERT INTO custom_inquiries(full_name,email,trip_vision,consent_cross_border,consent_timestamp,expires_at) VALUES ('Test','sample@example.org','Example journey',1,'2026-01-10',?)").run(expiry);
}
db.exec("INSERT INTO submit_rate_limits(ip_hash,window_date) VALUES ('old','2027-01-09'), ('today','2027-01-10')");
for (let i=0; i<2; i++) {
  await worker.scheduled(event,{DB});
  assert.deepEqual(db.prepare('SELECT expires_at FROM custom_inquiries').all().map(r=>r.expires_at),['2027-01-10T00:17:00.001Z']);
  assert.deepEqual(db.prepare('SELECT ip_hash FROM submit_rate_limits').all().map(r=>r.ip_hash),['today']);
}
await assert.rejects(worker.scheduled(event,{DB:{...DB,batch(){throw Error('private@example.org')}}}), {message:'D1 retention sweep failed'});
db.close();
console.log('Cleanup passed with no traffic, exact expiry, repeat invocation and simulated failure.');
