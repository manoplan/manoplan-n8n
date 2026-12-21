const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { toCalendarDate, toIdList, toUtcDateTime } = require('../dist/nodes/ManoPlan/helpers.js');
const {
	isDuplicateDelivery,
	isFreshDelivery,
	isValidSignature,
	MAX_DELIVERY_AGE_MS,
} = require('../dist/nodes/ManoPlanTrigger/signature.js');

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

test('deliveries older than the retry window or without a timestamp are stale', () => {
	const now = Date.parse('2026-12-21T12:00:00.000Z');
	assert.equal(isFreshDelivery('2026-12-21T11:59:00.000Z', now), true);
	assert.equal(isFreshDelivery('2026-12-21T02:00:00.000Z', now), true);
	assert.equal(isFreshDelivery('2026-12-20T11:59:59.000Z', now), false);
	assert.equal(isFreshDelivery('2026-12-21T12:10:00.000Z', now), false);
	assert.equal(isFreshDelivery(undefined, now), false);
	assert.equal(isFreshDelivery('gestern', now), false);
});

test('a delivery ID is accepted once and forgotten after the retry window', () => {
	const seen = {};
	assert.equal(isDuplicateDelivery(seen, 'd1', 1000), false);
	assert.equal(isDuplicateDelivery(seen, 'd1', 2000), true);
	assert.equal(isDuplicateDelivery(seen, 'd2', 2000), false);
	assert.equal(isDuplicateDelivery(seen, 'd3', 1000 + MAX_DELIVERY_AGE_MS + 1), false);
	assert.deepEqual(Object.keys(seen).sort(), ['d2', 'd3']);
});

test('the list of remembered deliveries stays bounded', () => {
	const seen = {};
	for (let index = 0; index < 1200; index++) isDuplicateDelivery(seen, `d${index}`, index);
	assert.equal(Object.keys(seen).length, 1000);
	assert.equal('d0' in seen, false);
	assert.equal('d1199' in seen, true);
});
