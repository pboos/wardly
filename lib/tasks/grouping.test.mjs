import assert from 'node:assert/strict';
import test from 'node:test';
import { groupTasks } from './grouping.ts';

test('stars appear once, then types by display name with their existing task order', () => {
  const types = [{ type: 'custom', name: 'Visits' }, { type: 'starred', name: 'Calls' }];
  const tasks = [
    { id: 1, type: 'custom', is_starred: true },
    { id: 2, type: 'starred', is_starred: false },
    { id: 3, type: 'custom', is_starred: false },
    { id: 4, type: 'Other', is_starred: false },
    { id: 5, type: 'custom', is_starred: false },
  ];
  const groups = groupTasks(tasks, types);
  assert.deepEqual(groups.map(group => [group.name, group.tasks.map(task => task.id)]), [
    ['Starred', [1]], ['Calls', [2]], ['Other', [4]], ['Visits', [3, 5]],
  ]);
  assert.equal(groupTasks(tasks.slice(1), types).some(group => group.starred), false);
  const translated = groupTasks(tasks.slice(1), types, (type) => type.type === 'custom' ? 'Besuche' : 'Anrufe');
  assert.deepEqual(translated.map(group => group.name), ['Anrufe', 'Besuche', 'Other']);
});
