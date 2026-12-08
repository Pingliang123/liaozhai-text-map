'use strict';
const assert=require('node:assert/strict');
const H=require('../assets/spatial-hit-report');
const routes=require('../assets/spatial-routes');
const pack=require('../data-package.json');
const model=require('./ghost_map_model').create(pack.base);
model.importDocument(pack.revisions);

const data=H.collect(model,routes);
const top=H.compare(data,'10');
assert.equal(top.total,492);
assert.equal(top.rows.length,50);
assert.equal(H.compare(data,'50').rows.length,250);
const room=top.rows.find(r=>r.label==='室'&&r.type==='狐');
assert.deepEqual([room.occurrences,room.withinHits,room.withinTotal,room.outsideHits,room.outsideTotal],[138,33,90,66,402]);
assert(Math.abs(room.p-0.000061402562)<1e-12);
assert(Math.abs(H.fisher(1,9,11,3)-0.00275945618522)<1e-12);
assert.equal(H.fisher(0,0,5,5),null);
assert.equal(H.fisher(0,5,0,5),1);

const research=H.compare(data,'research','all','鬼').rows;
assert.equal(research.find(r=>r.label.startsWith('异境')).hits,44);
const union=research.find(r=>r.label==='途中、逆旅、门外、地下');
assert(union.withinHits<research.filter(r=>['途中','逆旅','门外','地下'].includes(r.label))
  .reduce((sum,r)=>sum+r.withinHits,0));
const single=H.compare(data,'research','single','狐');
assert.equal(single.total,data.chapters.filter(c=>c.types.length===1).length);
assert(single.rows.every(r=>r.withinTotal+r.outsideTotal===single.total));

const changed=data.chapters.find(c=>c.counts.has('室')&&!c.types.includes('狐'));
const edited=model.editable(changed.id);
edited.event_types={...edited.event_types,狐:1};
model.save(changed.id,edited);
const revised=H.compare(H.collect(model,routes),'10','all','狐').rows.find(r=>r.label==='室');
assert.deepEqual([revised.withinHits,revised.withinTotal,revised.outsideHits,revised.outsideTotal],[34,91,65,401]);
console.log('PASS spatial hits: current corpus, Fisher, union, single labels, effective revision');
