'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { checkStaticSync } = require('../scripts/check-static-sync.cjs');

test('docs/ static bundle stays in sync with public/ and src/planner.cjs', () => {
  const result = checkStaticSync();
  assert.equal(result.ok, true, `Unexpected static drift: ${result.diffs.join(', ')}`);
  assert.deepEqual(result.diffs, []);
});
