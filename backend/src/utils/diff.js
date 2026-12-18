const TRACKED_FIELDS = ['title', 'description', 'parties', 'startDate', 'endDate', 'status'];

const norm = (val) => {
  if (val instanceof Date) return val.toISOString();
  if (val === undefined) return null;
  return val;
};

const partyKey = (p) => `${(p.name || '').toLowerCase()}|${(p.email || '').toLowerCase()}|${p.role || ''}`;
const plainParty = (p) => ({ name: p.name, email: p.email || '', role: p.role || '' });

// compare two snapshots and return what changed
function diffSnapshots(oldSnap = {}, newSnap = {}) {
  const changes = [];

  for (const field of TRACKED_FIELDS) {
    if (field === 'parties') {
      const oldList = (oldSnap.parties || []).map(plainParty);
      const newList = (newSnap.parties || []).map(plainParty);
      const oldKeys = new Set(oldList.map(partyKey));
      const newKeys = new Set(newList.map(partyKey));
      const added = newList.filter((p) => !oldKeys.has(partyKey(p)));
      const removed = oldList.filter((p) => !newKeys.has(partyKey(p)));
      if (added.length || removed.length) {
        changes.push({ field, type: 'list', added, removed, from: oldList, to: newList });
      }
      continue;
    }

    const from = norm(oldSnap[field]);
    const to = norm(newSnap[field]);
    if (from !== to) changes.push({ field, type: 'value', from, to });
  }

  return changes;
}

module.exports = { diffSnapshots, TRACKED_FIELDS };
