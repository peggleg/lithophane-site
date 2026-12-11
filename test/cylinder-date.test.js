import test from 'node:test';
import assert from 'node:assert/strict';
import {addedDate, addedDateText} from '../src/cylinder-date.js';

test('cylinder date uses an explicit date, then a valid date in the ID', () => {
  assert.equal(addedDate({id: 'christmas-1', dateAdded: '2026-11-03'}), '2026-11-03');
  assert.equal(addedDate({id: 'christmas-alpine-village-2026-12-11'}), '2026-12-11');
  assert.equal(addedDate({id: 'custom-name', dateAdded: '2026-12-11'}), '2026-12-11');
  assert.equal(addedDate({id: 'dated-2026-12-11', dateAdded: '2026-01-02'}), '2026-01-02');
  assert.equal(addedDateText({id: 'christmas-1', dateAdded: '2026-11-03'}), 'Added 3 Nov 2026');
  assert.equal(addedDateText({id: 'christmas-alpine-village-2026-12-11'}), 'Added 11 Dec 2026');
});

test('cylinder date rejects invalid dates and leaves undated entries blank', () => {
  assert.equal(addedDate({dateAdded: '2026-02-31'}), null);
  assert.equal(addedDate({dateAdded: '2026-13-01'}), null);
  assert.equal(addedDate({id: 'christmas-1'}), null);
  assert.equal(addedDate({id: 'value-2026-00-10'}), null);
  assert.equal(addedDate(null), null);
  assert.equal(addedDateText({id: 'christmas-1'}), '');
});
