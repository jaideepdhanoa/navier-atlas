import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sync} from '../scripts/sync-partner-map-scope.mjs';

function fixture(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'atlas-scope-')));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const write = (f,x) => {
    const name=path.join(root,f);
    fs.mkdirSync(path.dirname(name),{recursive:true});
    fs.writeFileSync(name,JSON.stringify(x));
    return name;
  };
  const read = f => JSON.parse(fs.readFileSync(f));
  write('data-clean/CLUSTERS.json',{clusters:[{cluster_id:'bay',member_city_ids:['north','south']}]});
  write('data-clean/FEATURES_BY_TYPE.json',{city:[{properties:{id:'north'}}],priority_city:[{properties:{id:'south'}}]});
  function pair(id,held={},slug='bay') {
    const doc={partner_id:id,layout:'hub',markets:[{slug}],_map_scope:{
      cluster_city_ids:['north'], _held:held, union_legacy_city_ids:false,
      _uk_decompose:{excludes:['west']}, registry_keys:['bay'], extra:'retain'
    }};
    return ['data-clean','partner-pitch'].map(folder=>write(folder+'/partners/'+id+'.json',{...doc,title:folder}));
  }
  return {root, read, pair};
}

test('sync preserves separate copy, exclusions and custom scope metadata', t=>{
  const {root,read,pair}=fixture(t);
  const paths=pair('example',{another:'retain'});
  const expected=paths.map(read);
  sync(root,[],true);
  assert.deepEqual(paths.map(read),expected);
  sync(root,[],false);
  for(const doc of expected)doc._map_scope.cluster_city_ids=['north','south'];
  assert.deepEqual(paths.map(read),expected);
  assert.equal(sync(root,[],true).changes.length,0);
});

test('one conflicting target blocks the whole proposed batch', t=>{
  const {root,read,pair}=fixture(t);
  const paths=[...pair('a'),...pair('b',{south:'hold'}),...pair('c',{},'page-without-feature')];
  const original=paths.map(read);
  const draft=sync(root,[],true);
  assert.equal(draft.conflicts.length,1);
  assert.match(draft.conflicts[0], /page-without-feature/);
  assert.deepEqual(draft.changes.map(row=>row.id), ['a','c']);
  assert.throws(()=>sync(root,[],false),/No files written/);
  assert.deepEqual(paths.map(read),original);
});

test('divergent pitch membership stops synchronization before public edits', t=>{
  const {root,read,pair}=fixture(t);
  const [file,pitch]=pair('a');
  const before=read(file);
  const other=read(pitch);
  other._map_scope.cluster_city_ids=[];
  fs.writeFileSync(pitch,JSON.stringify(other));
  assert.throws(()=>sync(root,[],false),/No files written/);
  assert.deepEqual(read(file),before);
  assert.deepEqual(read(pitch),other);
});

test('held cities never enter a sync even through other active clusters', t=>{
  const {root, read, pair}=fixture(t);
  const files=pair('partial',{north:'held'});
  const draft=sync(root,[],true);
  assert.deepEqual(draft.conflicts,[]);
  assert.deepEqual(read(files[0])._map_scope.cluster_city_ids,['north']);
  sync(root,[],false);
  for(const file of files){
    assert.deepEqual(read(file)._map_scope.cluster_city_ids,['south']);
    assert.deepEqual(read(file)._map_scope._held,{north:'held'});
  }
  assert.equal(sync(root,[],true).changes.length,0);
});
