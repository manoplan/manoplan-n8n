import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

const show = (resource: string, operation: string[]) => ({
	show: { resource: [resource], operation },
});

const PAGINATED_RESOURCES = ['customer', 'invoice', 'job', 'quote'];

const JOB_STATUS_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Billed', value: 'billed' },
	{ name: 'Cancelled', value: 'cancelled' },
	{ name: 'Completed', value: 'completed' },
	{ name: 'Confirmed', value: 'confirmed' },
	{ name: 'En Route', value: 'en_route' },
	{ name: 'Follow-Up Needed', value: 'follow_up_needed' },
	{ name: 'In Progress', value: 'in_progress' },
	{ name: 'New', value: 'new' },
	{ name: 'Pending Verification', value: 'pending_verification' },
	{ name: 'Planned', value: 'planned' },
];

const PRIORITY_OPTIONS: INodePropertyOptions[] = [
	{ name: 'High', value: 'high' },
	{ name: 'Low', value: 'low' },
	{ name: 'Normal', value: 'normal' },
	{ name: 'Urgent', value: 'urgent' },
];

const QUOTE_STATUS_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Accepted', value: 'accepted' },
	{ name: 'Cancelled', value: 'cancelled' },
	{ name: 'Converted', value: 'converted' },
	{ name: 'Draft', value: 'draft' },
	{ name: 'Expired', value: 'expired' },
	{ name: 'Rejected', value: 'rejected' },
	{ name: 'Sent', value: 'sent' },
	{ name: 'Viewed', value: 'viewed' },
];

const EXPECTED_UPDATED_AT: INodeProperties = {
	displayName: 'Expected Updated At',
	name: 'expectedUpdatedAt',
	type: 'string',
	default: '',
	placeholder: '2026-01-15T08:30:00.000Z',
	description:
		'The updatedAt value you last read. If the record changed in the meantime, ManoPlan rejects the update instead of overwriting it.',
};

const EMPLOYEE_IDS: INodeProperties = {
	displayName: 'Employee IDs',
	name: 'employeeIds',
	type: 'string',
	default: '',
	placeholder: 'id1, id2',
	description:
		'Comma-separated IDs of the employees to assign. Use the Employee resource to look them up. ManoPlan only accepts employees together with a vehicle.',
};

const VEHICLE_ID: INodeProperties = {
	displayName: 'Vehicle ID',
	name: 'assignedVehicleId',
	type: 'string',
	default: '',
	description:
		'ID of the vehicle to assign. The Appointment resource shows the vehicle IDs of existing appointments.',
};

const START_TIME: INodeProperties = {
	displayName: 'Start Time',
	name: 'scheduledStartTime',
	type: 'string',
	default: '',
	placeholder: '2026-01-15T08:00:00+01:00',
	description:
		'Start time as ISO 8601 date and time including a time zone, for example 2026-01-15T08:00:00+01:00',
};

export const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Appointment', value: 'appointment' },
		{ name: 'Customer', value: 'customer' },
		{ name: 'Employee', value: 'employee' },
		{ name: 'Invoice', value: 'invoice' },
		{ name: 'Job', value: 'job' },
		{ name: 'Job Category', value: 'jobCategory' },
		{ name: 'Quote', value: 'quote' },
	],
	default: 'job',
};

export const operationProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['appointment'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get open appointments between two dates',
				action: 'Get many appointments',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['customer'] } },
		options: [
			{
				name: 'Add Note',
				value: 'addNote',
				description: 'Add a note to a customer',
				action: 'Add a note to a customer',
			},
			{
				name: 'Create',
				value: 'create',
				description: 'Create a customer',
				action: 'Create a customer',
			},
			{ name: 'Get', value: 'get', description: 'Get a customer', action: 'Get a customer' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many customers',
				action: 'Get many customers',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Update a customer',
				action: 'Update a customer',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['employee'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the employees that can be assigned to jobs',
				action: 'Get many employees',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['invoice'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get an invoice', action: 'Get an invoice' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many invoices',
				action: 'Get many invoices',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['job'] } },
		options: [
			{ name: 'Create', value: 'create', description: 'Create a job', action: 'Create a job' },
			{ name: 'Get', value: 'get', description: 'Get a job', action: 'Get a job' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many jobs',
				action: 'Get many jobs',
			},
			{
				name: 'Schedule',
				value: 'schedule',
				description: 'Schedule or reschedule a job',
				action: 'Schedule a job',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Update the description, priority, duration or notes of a job',
				action: 'Update a job',
			},
			{
				name: 'Update Status',
				value: 'updateStatus',
				description: 'Change the status of a job',
				action: 'Update the status of a job',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['jobCategory'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the active job categories',
				action: 'Get many job categories',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['quote'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get a quote', action: 'Get a quote' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many quotes',
				action: 'Get many quotes',
			},
		],
		default: 'getAll',
	},
];

const idProperties: INodeProperties[] = [
	{
		displayName: 'Customer ID',
		name: 'customerId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('customer', ['get', 'update', 'addNote']),
	},
	{
		displayName: 'Job ID',
		name: 'jobId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('job', ['get', 'update', 'updateStatus', 'schedule']),
	},
	{
		displayName: 'Quote ID',
		name: 'quoteId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('quote', ['get']),
	},
	{
		displayName: 'Invoice ID',
		name: 'invoiceId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('invoice', ['get']),
	},
];

const listProperties: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: PAGINATED_RESOURCES, operation: ['getAll'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: PAGINATED_RESOURCES, operation: ['getAll'], returnAll: [false] },
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('customer', ['getAll']),
		options: [
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				description: 'Text to search for in the customer data',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('job', ['getAll']),
		options: [
			{
				displayName: 'Assigned Employee ID',
				name: 'assignedUserId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Customer ID',
				name: 'customerId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Scheduled From',
				name: 'scheduledFrom',
				type: 'string',
				default: '',
				placeholder: '2026-01-15',
				description: 'First scheduled date to include (YYYY-MM-DD)',
			},
			{
				displayName: 'Scheduled To',
				name: 'scheduledTo',
				type: 'string',
				default: '',
				placeholder: '2026-01-31',
				description: 'Last scheduled date to include (YYYY-MM-DD)',
			},
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: JOB_STATUS_OPTIONS,
				default: 'new',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('quote', ['getAll']),
		options: [
			{
				displayName: 'Customer ID',
				name: 'customerId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: QUOTE_STATUS_OPTIONS,
				default: 'sent',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('invoice', ['getAll']),
		options: [
			{
				displayName: 'Customer ID',
				name: 'customerId',
				type: 'string',
				default: '',
			},
		],
	},
];

const appointmentProperties: INodeProperties[] = [
	{
		displayName: 'From',
		name: 'from',
		type: 'string',
		required: true,
		default: '',
		placeholder: '2026-01-15',
		description: 'First date to include (YYYY-MM-DD)',
		displayOptions: show('appointment', ['getAll']),
	},
	{
		displayName: 'To',
		name: 'to',
		type: 'string',
		required: true,
		default: '',
		placeholder: '2026-01-31',
		description: 'Last date to include (YYYY-MM-DD). The range may span at most 31 days.',
		displayOptions: show('appointment', ['getAll']),
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('appointment', ['getAll']),
		options: [
			{
				displayName: 'Employee ID',
				name: 'employeeId',
				type: 'string',
				default: '',
				description: 'Only return appointments of this employee',
			},
		],
	},
];

const customerProperties: INodeProperties[] = [
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('customer', ['create']),
	},
	{
		displayName: 'Address',
		name: 'address',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'Musterstraße 1, 12345 Musterstadt',
		displayOptions: show('customer', ['create']),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('customer', ['create']),
		options: [
			{ displayName: 'Contact Person', name: 'contactPerson', type: 'string', default: '' },
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				placeholder: 'name@email.com',
				default: '',
			},
			{
				displayName: 'Notes',
				name: 'notes',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{ displayName: 'Phone', name: 'phone', type: 'string', default: '' },
			{ displayName: 'VAT ID', name: 'vatId', type: 'string', default: '' },
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('customer', ['update']),
		options: [
			{ displayName: 'Address', name: 'address', type: 'string', default: '' },
			{ displayName: 'Contact Person', name: 'contactPerson', type: 'string', default: '' },
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				placeholder: 'name@email.com',
				default: '',
			},
			EXPECTED_UPDATED_AT,
			{
				displayName: 'Force',
				name: 'force',
				type: 'boolean',
				default: false,
				description:
					'Whether to save the change even if ManoPlan reports possible duplicate customers',
			},
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			{
				displayName: 'Notes',
				name: 'notes',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{ displayName: 'Phone', name: 'phone', type: 'string', default: '' },
			{ displayName: 'VAT ID', name: 'vatId', type: 'string', default: '' },
		],
	},
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 3 },
		required: true,
		default: '',
		displayOptions: show('customer', ['addNote']),
	},
];

const jobProperties: INodeProperties[] = [
	{
		displayName: 'Customer ID',
		name: 'customerId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('job', ['create']),
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 3 },
		required: true,
		default: '',
		description: 'What needs to be done. At least 10 characters.',
		displayOptions: show('job', ['create']),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('job', ['create']),
		options: [
			{
				displayName: 'Category',
				name: 'category',
				type: 'string',
				default: '',
				description:
					'Exact name of a job category. Required for automatic assignment, because it decides the qualifications and duration.',
			},
			EMPLOYEE_IDS,
			{
				displayName: 'Estimated Minutes',
				name: 'estimatedMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 60,
			},
			{
				displayName: 'Internal Notes',
				name: 'internalNotes',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Priority',
				name: 'priority',
				type: 'options',
				options: PRIORITY_OPTIONS,
				default: 'normal',
			},
			{
				displayName: 'Scheduled Date',
				name: 'scheduledDate',
				type: 'string',
				default: '',
				placeholder: '2026-01-15',
				description:
					'Date of the appointment (YYYY-MM-DD). With a date but without employees and vehicle, ManoPlan picks a free start time, an employee and a vehicle itself. Needs the dispatch:write scope.',
			},
			START_TIME,
			{
				displayName: 'Time Preference',
				name: 'timePreference',
				type: 'options',
				options: [
					{ name: 'Afternoon', value: 'afternoon' },
					{ name: 'Flexible', value: 'flexible' },
					{ name: 'Morning', value: 'morning' },
				],
				default: 'flexible',
				description: 'Part of the day for automatic assignment',
			},
			VEHICLE_ID,
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('job', ['update']),
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Estimated Minutes',
				name: 'estimatedMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 60,
			},
			EXPECTED_UPDATED_AT,
			{
				displayName: 'Internal Notes',
				name: 'internalNotes',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Priority',
				name: 'priority',
				type: 'options',
				options: PRIORITY_OPTIONS,
				default: 'normal',
			},
		],
	},
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		required: true,
		options: JOB_STATUS_OPTIONS.filter((option) => option.value !== 'completed'),
		default: 'planned',
		description:
			'New status of the job. Completing a job is done in the ManoPlan app, not through the API.',
		displayOptions: show('job', ['updateStatus']),
	},
	{
		displayName: 'Note',
		name: 'note',
		type: 'string',
		default: '',
		description: 'Reason for the change. Required when cancelling a job.',
		displayOptions: show('job', ['updateStatus']),
	},
	{
		displayName: 'Scheduled Date',
		name: 'scheduledDate',
		type: 'string',
		required: true,
		default: '',
		placeholder: '2026-01-15',
		description: 'Date of the appointment (YYYY-MM-DD)',
		displayOptions: show('job', ['schedule']),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('job', ['schedule']),
		options: [EMPLOYEE_IDS, EXPECTED_UPDATED_AT, START_TIME, VEHICLE_ID],
	},
];

export const fieldProperties: INodeProperties[] = [
	...idProperties,
	...listProperties,
	...appointmentProperties,
	...customerProperties,
	...jobProperties,
];
