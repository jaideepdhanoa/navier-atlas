#!/usr/bin/env node
// Sync partner _map_scope.cluster_city_ids from live CLUSTERS.json inheritance.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { partnerBoundary } from './partner-boundaries.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadClusters, materializeLiveMapScope, isHubPartner } from './partner-scope.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Audit both independently authored files before writing either. The old
// blanket copy replaced pitch-only fields and discarded scope exclusions.
export function planScopeSync(root = ROOT, only = []) {
  const dc = path.join(root,'data-clean');
  const {byId} = loadClusters(dc);
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const features = read(path.join(dc, 'FEATURES_BY_TYPE.json'));
  const cities = new Set([...(features.city || []), ...(features.priority_city || [])].map(f => f.properties.id));
  const changes = [], conflicts = [];
  for (const name of fs.readdirSync(path.join(dc, 'partners')).filter(n => n.endsWith('.json'))) {
    const file = path.join(dc,'partners',name);
    const partner = read(file);
    const id = partner.partner_id || name.slice(0,-5);
    if ((only.length && !only.includes(id)) || !isHubPartner(partner)) continue;
    const stored = partner._map_scope?.cluster_city_ids;
    if (!Array.isArray(stored)) {
      conflicts.push(id + ' has no stored membership list');
      continue;
    }
    const live = materializeLiveMapScope(partner, byId).cluster_city_ids;
    if (isDeepStrictEqual([...stored].sort(), live)) continue;
    const previous = new Set(stored);
    const added = live.filter(k => !previous.has(k));
    const boundary = partnerBoundary(partner, byId, {display:false});
    const missing = added.filter(k => !cities.has(k));
    const held = live.filter(k => !boundary.allows(k));
    if (missing.length) conflicts.push(id + ' missing city records: ' + missing.join(', '));
    if (held.length) conflicts.push(id + ' held by source: ' + held.join(', '));

    const pitch = path.join(root, 'partner-pitch', 'partners', name);
    const files = [file];
    if (fs.existsSync(pitch)) files.push(pitch);
    const writes = [];
    for (const target of files) {
      if (fs.realpathSync(target) !== path.resolve(target)) throw Error('Unexpected scope target ' + target);
      const original = fs.readFileSync(target, 'utf8');
      const doc = JSON.parse(original);
      if ((doc.partner_id || name.slice(0,-5)) !== id ||
          !isDeepStrictEqual(doc._map_scope, partner._map_scope) ||
          !isDeepStrictEqual(materializeLiveMapScope(doc, byId).cluster_city_ids, live)) {
        conflicts.push(id + ' has divergent scope inputs');
        continue;
      }
      doc._map_scope.cluster_city_ids = live;
      writes.push({target, original, text: JSON.stringify(doc,null,2) + '\n'});
    }
    changes.push({id, before: stored.length, after: live.length, writes});
  }
  return {changes, conflicts};
}

export function sync(root, only, dry) {
  const plan = planScopeSync(root,only);
  for (const c of plan.changes) console.log('  ' + c.id + ' ' + c.before + ' → ' + c.after + ' cities');
  for (const msg of plan.conflicts) console.warn('  Review ' + msg);
  if (dry) return plan;
  if (plan.conflicts.length) throw Error('Resolve source conflicts before synchronization. No files written.');
  const writes = plan.changes.flatMap(c => c.writes);
  for (const w of writes) {
    if (fs.readFileSync(w.target, 'utf8') !== w.original) throw Error('Source changed during review ' + w.target);
  }
  for (const w of writes) fs.writeFileSync(w.target,w.text);
  return plan;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const dry = args.includes('--dry');
  const result = sync(ROOT,args.filter(a=>!a.startsWith('--')),dry);
  console.log(dry ? 'Dry run complete. No files written.' : 'Synced ' + result.changes.length + ' hub partners.');
}
