const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { toCalendarDate, toIdList, toUtcDateTime } = require('../dist/nodes/ManoPlan/helpers.js');
const {
	isValidSignature,
	judgeDelivery,
	MAX_DELIVERY_AGE_MS,
	MAX_REMEMBERED_DELIVERIES,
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

const NOW = Date.parse('2026-12-21T12:00:00.000Z');
const at = (offsetMs) => new Date(NOW + offsetMs).toISOString();

test('deliveries outside the retry window or without ID or timestamp are stale', () => {
	assert.equal(judgeDelivery({}, 'a', at(-60_000), NOW), 'accept');
	assert.equal(judgeDelivery({}, 'b', at(-10 * 3_600_000), NOW), 'accept');
	assert.equal(judgeDelivery({}, 'c', at(-MAX_DELIVERY_AGE_MS - 1000), NOW), 'stale');
	assert.equal(judgeDelivery({}, 'd', at(10 * 60_000), NOW), 'stale');
	assert.equal(judgeDelivery({}, 'e', undefined, NOW), 'stale');
	assert.equal(judgeDelivery({}, 'f', 'gestern', NOW), 'stale');
	assert.equal(judgeDelivery({}, '', at(0), NOW), 'stale');
});

test('a delivery is accepted once for as long as it would pass the age check', () => {
	const memory = {};
	const createdAt = at(0);
	assert.equal(judgeDelivery(memory, 'd1', createdAt, NOW), 'accept');
	assert.equal(judgeDelivery(memory, 'd1', createdAt, NOW + 1000), 'duplicate');
	// Right up to the age limit the ID is still remembered ...
	assert.equal(judgeDelivery(memory, 'd1', createdAt, NOW + MAX_DELIVERY_AGE_MS), 'duplicate');
	// ... and afterwards the age check rejects the replay.
	assert.equal(judgeDelivery(memory, 'd1', createdAt, NOW + MAX_DELIVERY_AGE_MS + 1), 'stale');
});

test('when memory overflows, dropped deliveries cannot be replayed', () => {
	const memory = {};
	for (let index = 0; index <= MAX_REMEMBERED_DELIVERIES; index++) {
		assert.equal(judgeDelivery(memory, `d${index}`, at(index), NOW + index), 'accept');
	}
	assert.equal(Object.keys(memory.seen).length, MAX_REMEMBERED_DELIVERIES);
	assert.equal('d0' in memory.seen, false);
	const later = NOW + MAX_REMEMBERED_DELIVERIES + 1;
	assert.equal(judgeDelivery(memory, 'd0', at(0), later), 'stale');
	assert.equal(judgeDelivery(memory, 'd1', at(1), later), 'duplicate');
	assert.equal(judgeDelivery(memory, 'new', at(MAX_REMEMBERED_DELIVERIES + 1), later), 'accept');
});
