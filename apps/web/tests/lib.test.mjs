import assert from 'node:assert/strict';
import test from 'node:test';
import { cn } from '../src/lib/cn.ts';
import { formatShortDate, toDateInputValue } from '../src/lib/enum-labels.ts';
import { resolveRoleLabel } from '../src/lib/roles.ts';

test('cn joins truthy class names and skips falsy values', () => {
  assert.equal(cn('px-4', false, null, undefined, 'py-2'), 'px-4 py-2');
});

test('toDateInputValue formats ISO dates and handles null/invalid inputs', () => {
  assert.equal(toDateInputValue('2026-12-05T18:00:00.000Z'), '2026-12-05');
  assert.equal(toDateInputValue(null), '');
  assert.equal(toDateInputValue('not-a-date'), '');
  assert.equal(formatShortDate(null), '—');
});

test('resolveRoleLabel prefers backend-configured label and falls back safely', () => {
  const label = resolveRoleLabel('MANAGER', [
    {
      key: 'MANAGER',
      label: 'Line Producer',
      shortLabel: 'Producer',
      description: 'Custom',
      capabilities: [],
    },
  ]);
  assert.equal(label, 'Line Producer');
  assert.equal(resolveRoleLabel('ADMIN', []), 'Admin');
});
