const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { toCalendarDate, toIdList, toUtcDateTime } = require('../dist/nodes/ManoPlan/helpers.js');
const { isValidSignature } = require('../dist/nodes/ManoPlanTrigger/signature.js');

test('calendar dates pass through and timestamps are cut to their date', () => {
	assert.equal(toCalendarDate('2026-01-15', 'From'), '2026-01-15');
	assert.equal(toCalendarDate(' 2026-01-15T08:00:00.000+01:00 ', 'From'), '2026-01-15');
	assert.throws(() => toCalendarDate('15.01.2026', 'From'), /From must be a date/);
	assert.throws(() => toCalendarDate('', 'From'), /From must be a date/);
});

test('date-times are converted to UTC and need a time zone', () => {
	assert.equal(toUtcDateTime('2026-01-15T08:00:00+01:00', 'Start'), '2026-01-15T07:00:00.000Z');
	assert.equal(toUtcDateTime('2026-01-15T08:00:00Z', 'Start'), '2026-01-15T08:00:00.000Z');
	assert.throws(() => toUtcDateTime('2026-01-15T08:00:00', 'Start'), /time zone/);
	assert.throws(() => toUtcDateTime('2026-01-15', 'Start'), /time zone/);
});

test('ID lists accept comma-separated text and arrays', () => {
	assert.deepEqual(toIdList(' a, b ,,c '), ['a', 'b', 'c']);
	assert.deepEqual(toIdList(['a', ' b ']), ['a', 'b']);
	assert.deepEqual(toIdList(''), []);
});

test('webhook signatures are verified over the raw body', () => {
	const body = Buffer.from('{"id":"d1","event":"job.created","data":{}}');
	const signature = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`;
	assert.equal(isValidSignature(body, 'secret', signature), true);
	assert.equal(isValidSignature(body, 'other', signature), false);
	assert.equal(isValidSignature(Buffer.from('{}'), 'secret', signature), false);
	assert.equal(isValidSignature(body, 'secret', undefined), false);
	assert.equal(isValidSignature(body, '', signature), false);
	assert.equal(isValidSignature(undefined, 'secret', signature), false);
	assert.equal(isValidSignature(body, 'secret', 'sha256=00'), false);
});
