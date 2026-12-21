const test = require('node:test');
const assert = require('node:assert/strict');
const { ManoPlan } = require('../dist/nodes/ManoPlan/ManoPlan.node.js');

/** Minimal stand-in for n8n's execution context. */
function createContext(parameters, responses, options = {}) {
	const requests = [];
	const context = {
		requests,
		getInputData: () => [{ json: {} }],
		getNode: () => ({ name: 'ManoPlan', type: 'manoPlan', typeVersion: 1, parameters: {} }),
		continueOnFail: () => options.continueOnFail === true,
		getCredentials: async () => ({ apiKey: 'key', baseUrl: 'https://example.test/' }),
		getNodeParameter: (name, _index, fallback) =>
			name in parameters ? parameters[name] : fallback,
		helpers: {
			httpRequestWithAuthentication: async function (credentialName, request) {
				requests.push({ credentialName, ...request });
				const next = responses.shift();
				if (!next) throw new Error('Unexpected request');
				return { statusCode: 200, headers: {}, ...next };
			},
		},
	};
	return context;
}

const ok = (data) => ({ body: { success: true, data } });
const run = (context) => new ManoPlan().execute.call(context);

test('get many walks pages until the limit is reached', async () => {
	const page = (count, total) =>
		ok({
			customers: Array.from({ length: count }, (_, index) => ({ id: `c${index}` })),
			pagination: { total },
		});
	const context = createContext(
		{
			resource: 'customer',
			operation: 'getAll',
			returnAll: false,
			limit: 250,
			filters: { search: 'Berger', empty: '' },
		},
		[page(200, 400), page(50, 400)],
	);
	const [items] = await run(context);

	assert.equal(items.length, 250);
	assert.equal(context.requests.length, 2);
	assert.equal(context.requests[0].url, 'https://example.test/api/v1/customers');
	assert.deepEqual(context.requests[0].qs, { search: 'Berger', limit: 200, offset: 0 });
	assert.deepEqual(context.requests[1].qs, { search: 'Berger', limit: 50, offset: 200 });
	assert.deepEqual(items[0].pairedItem, { item: 0 });
});

test('return all stops at the reported total', async () => {
	const context = createContext(
		{
			resource: 'job',
			operation: 'getAll',
			returnAll: true,
			filters: { scheduledFrom: '2026-01-15T00:00:00.000+01:00' },
		},
		[
			ok({ jobs: Array.from({ length: 200 }, () => ({})), pagination: { total: 201 } }),
			ok({ jobs: [{}], pagination: { total: 201 } }),
		],
	);
	const [items] = await run(context);

	assert.equal(items.length, 201);
	assert.equal(context.requests[0].qs.scheduledFrom, '2026-01-15');
	assert.equal(context.requests[1].qs.offset, 200);
});

test('create job sends cleaned scheduling fields and returns the assignment', async () => {
	const context = createContext(
		{
			resource: 'job',
			operation: 'create',
			customerId: ' cust-1 ',
			description: 'Heizung warten und entlüften',
			additionalFields: {
				scheduledDate: '2026-01-15',
				scheduledStartTime: '2026-01-15T08:00:00+01:00',
				employeeIds: 'e1, e2',
				category: '',
				priority: 'high',
			},
		},
		[ok({ job: { id: 'j1' }, assignment: { status: 'manual' } })],
	);
	const [items] = await run(context);

	assert.equal(context.requests[0].method, 'POST');
	assert.deepEqual(context.requests[0].body, {
		customerId: 'cust-1',
		description: 'Heizung warten und entlüften',
		scheduledDate: '2026-01-15',
		scheduledStartTime: '2026-01-15T07:00:00.000Z',
		employeeIds: ['e1', 'e2'],
		priority: 'high',
	});
	assert.deepEqual(items[0].json, { id: 'j1', assignment: { status: 'manual' } });
});

test('record IDs are encoded into the path', async () => {
	const context = createContext({ resource: 'customer', operation: 'get', customerId: 'a/b?c' }, [
		ok({ customer: { id: 'a/b?c' } }),
	]);
	await run(context);
	assert.equal(context.requests[0].url, 'https://example.test/api/v1/customers/a%2Fb%3Fc');
});

test('API errors surface the message and code from ManoPlan', async () => {
	const context = createContext(
		{ resource: 'job', operation: 'updateStatus', jobId: 'j1', status: 'cancelled', note: '' },
		[
			{
				statusCode: 403,
				body: { success: false, error: { code: 'FORBIDDEN', message: 'Missing scope jobs:write' } },
			},
		],
	);
	await assert.rejects(run(context), (error) => {
		assert.equal(error.constructor.name, 'NodeApiError');
		assert.match(error.message, /Missing scope jobs:write/);
		assert.match(error.description, /FORBIDDEN/);
		assert.equal(error.httpCode, '403');
		return true;
	});
	assert.deepEqual(context.requests[0].body, { status: 'cancelled' });
});

test('continue on fail returns the error as an item', async () => {
	const context = createContext(
		{ resource: 'invoice', operation: 'get', invoiceId: 'i1' },
		[
			{
				statusCode: 404,
				body: { success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } },
			},
		],
		{ continueOnFail: true },
	);
	const [items] = await run(context);
	assert.deepEqual(items, [{ json: { error: 'Invoice not found' }, pairedItem: { item: 0 } }]);
});

test('a truncated appointment list is reported instead of silently cut', async () => {
	const context = createContext(
		{
			resource: 'appointment',
			operation: 'getAll',
			from: '2026-01-01',
			to: '2026-01-31',
			filters: {},
		},
		[ok({ appointments: [{ id: 'a1' }], truncated: true })],
	);
	await assert.rejects(run(context), /More than 500 appointments/);
});

test('an invalid date is rejected before any request is sent', async () => {
	const context = createContext(
		{
			resource: 'job',
			operation: 'schedule',
			jobId: 'j1',
			scheduledDate: '15.01.2026',
			additionalFields: {},
		},
		[],
	);
	await assert.rejects(run(context), /Scheduled Date must be a date/);
	assert.equal(context.requests.length, 0);
});
