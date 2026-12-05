import assert from 'node:assert/strict';
import test from 'node:test';
import { sortTasksByProgress } from './sort.ts';

const types = [
  { type: 'z-key', name: 'Alpha', states: [
    { state: 'start', progress_percentage: 0 },
    { state: 'middle', progress_percentage: 0.5 },
  ] },
  { type: 'a-key', name: 'Beta', states: [
    { state: 'start', progress_percentage: 0 },
    { state: 'middle', progress_percentage: 0.75 },
    { state: 'tie', progress_percentage: 0.5 },
  ] },
];

test('sorts by actual progress descending, then display name; preserves ties and input', () => {
  const tasks = [
    { id: 'newer', type: 'z-key', state: 'start', is_starred: false },
    { id: 'beta-half', type: 'a-key', state: 'tie', is_starred: false },
    { id: 'alpha-half', type: 'z-key', state: 'middle', is_starred: false },
    { id: 'older', type: 'z-key', state: 'start', is_starred: false },
    { id: 'highest', type: 'a-key', state: 'middle', is_starred: false },
  ];
  const original = structuredClone(tasks);
  assert.deepEqual(sortTasksByProgress(tasks, types).map(t => t.id),
    ['highest', 'alpha-half', 'beta-half', 'newer', 'older']);
  assert.deepEqual(tasks, original);
  const changed = tasks.map(t => t.id === 'highest' ? {...t, state: 'start'} : t);
  assert.equal(sortTasksByProgress(changed, types)[0].id, 'alpha-half');
});

test('unknown states and types use zero progress and fall back to the type key', () => {
  const tasks = [
    { id: 'unknown-type', type: 'Zebra', state: 'middle', is_starred: false },
    { id: 'unknown-state', type: 'z-key', state: 'missing', is_starred: false },
    { id: 'known', type: 'a-key', state: 'start', is_starred: false },
  ];
  assert.deepEqual(sortTasksByProgress(tasks, types).map(t => t.id),
    ['unknown-state', 'known', 'unknown-type']);
  assert.deepEqual(sortTasksByProgress([], types), []);
});

test('personal stars lead progress, preserving the existing order within each group', () => {
  const tasks = [
    { id: 'high', type: 'a-key', state: 'middle', is_starred: false },
    { id: 'star-new', type: 'z-key', state: 'start', is_starred: true },
    { id: 'star-high', type: 'a-key', state: 'middle', is_starred: true },
    { id: 'star-old', type: 'z-key', state: 'start', is_starred: true },
  ];
  assert.deepEqual(sortTasksByProgress(tasks, types).map(t => t.id),
    ['star-high', 'star-new', 'star-old', 'high']);
  const unstarred = tasks.map(t => ({ ...t, is_starred: false }));
  assert.deepEqual(sortTasksByProgress(unstarred, types).map(t => t.id),
    ['high', 'star-high', 'star-new', 'star-old']);
});
