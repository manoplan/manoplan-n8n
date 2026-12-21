import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { fieldProperties, operationProperties, resourceProperty } from './descriptions';
import { toCalendarDate, toIdList, toUtcDateTime } from './helpers';
import { compact, manoPlanApiRequest, manoPlanApiRequestAllItems } from './transport';

/** REST collection path and response key for each limit/offset list. */
const PAGINATED_LISTS: Record<string, { path: string; listKey: string }> = {
	customer: { path: '/api/v1/customers', listKey: 'customers' },
	invoice: { path: '/api/v1/invoices', listKey: 'invoices' },
	job: { path: '/api/v1/jobs', listKey: 'jobs' },
	quote: { path: '/api/v1/quotes', listKey: 'quotes' },
};

const DATE_FILTERS = ['scheduledFrom', 'scheduledTo'];

export class ManoPlan implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'ManoPlan',
		name: 'manoPlan',
		icon: {
			light: 'file:../../icons/manoplan.svg',
			dark: 'file:../../icons/manoplan.dark.svg',
		},
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Work with customers, jobs, appointments, quotes and invoices in ManoPlan',
		defaults: {
			name: 'ManoPlan',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'manoPlanApi',
				required: true,
			},
		],
		properties: [resourceProperty, ...operationProperties, ...fieldProperties],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;

				const text = (name: string) => String(this.getNodeParameter(name, i, '') ?? '').trim();
				const pathId = (name: string) => {
					const value = text(name);
					if (value === '') {
						throw new NodeOperationError(this.getNode(), `The parameter "${name}" is empty`, {
							itemIndex: i,
						});
					}
					return encodeURIComponent(value);
				};
				const collection = (name: string) => this.getNodeParameter(name, i, {}) as IDataObject;
				const guard = <T>(convert: () => T): T => {
					try {
						return convert();
					} catch (error) {
						throw new NodeOperationError(this.getNode(), (error as Error).message, {
							itemIndex: i,
						});
					}
				};
				/** Normalizes the scheduling fields shared by "create" and "schedule". */
				const scheduling = (fields: IDataObject): IDataObject => {
					const output: IDataObject = { ...fields };
					if (fields.scheduledDate) {
						output.scheduledDate = guard(() =>
							toCalendarDate(fields.scheduledDate, 'Scheduled Date'),
						);
					}
					if (fields.scheduledStartTime) {
						output.scheduledStartTime = guard(() =>
							toUtcDateTime(fields.scheduledStartTime, 'Start Time'),
						);
					}
					if (fields.employeeIds !== undefined) {
						output.employeeIds = toIdList(fields.employeeIds);
					}
					return compact(output);
				};

				let records: IDataObject[] = [];

				if (operation === 'getAll' && PAGINATED_LISTS[resource]) {
					const { path, listKey } = PAGINATED_LISTS[resource];
					const filters = compact(collection('filters'));
					for (const key of DATE_FILTERS) {
						if (filters[key]) filters[key] = guard(() => toCalendarDate(filters[key], key));
					}
					const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
					const limit = returnAll ? 0 : (this.getNodeParameter('limit', i, 50) as number);
					records = await manoPlanApiRequestAllItems.call(
						this,
						path,
						listKey,
						i,
						filters,
						returnAll,
						limit,
					);
				} else if (resource === 'appointment' && operation === 'getAll') {
					const data = await manoPlanApiRequest.call(this, 'GET', '/api/v1/appointments', i, {
						from: guard(() => toCalendarDate(text('from'), 'From')),
						to: guard(() => toCalendarDate(text('to'), 'To')),
						...compact(collection('filters')),
					});
					records = (data.appointments as IDataObject[]) ?? [];
					if (data.truncated === true) {
						throw new NodeOperationError(
							this.getNode(),
							'More than 500 appointments match this range',
							{
								description:
									'ManoPlan returns at most 500 appointments per request. Use a shorter date range or filter by employee.',
								itemIndex: i,
							},
						);
					}
				} else if (resource === 'employee' && operation === 'getAll') {
					const data = await manoPlanApiRequest.call(this, 'GET', '/api/v1/employees', i);
					records = (data.employees as IDataObject[]) ?? [];
				} else if (resource === 'jobCategory' && operation === 'getAll') {
					const data = await manoPlanApiRequest.call(this, 'GET', '/api/v1/job-categories', i);
					records = (data.categories as IDataObject[]) ?? [];
				} else if (resource === 'customer' && operation === 'get') {
					const data = await manoPlanApiRequest.call(
						this,
						'GET',
						`/api/v1/customers/${pathId('customerId')}`,
						i,
					);
					records = [data.customer as IDataObject];
				} else if (resource === 'customer' && operation === 'create') {
					const data = await manoPlanApiRequest.call(
						this,
						'POST',
						'/api/v1/customers',
						i,
						{},
						compact({
							name: text('name'),
							address: text('address'),
							...collection('additionalFields'),
						}),
					);
					records = [data.customer as IDataObject];
				} else if (resource === 'customer' && operation === 'update') {
					const body = compact(collection('updateFields'));
					if (body.force !== true) delete body.force;
					const data = await manoPlanApiRequest.call(
						this,
						'PATCH',
						`/api/v1/customers/${pathId('customerId')}`,
						i,
						{},
						body,
					);
					records = [data.customer as IDataObject];
				} else if (resource === 'customer' && operation === 'addNote') {
					const data = await manoPlanApiRequest.call(
						this,
						'POST',
						`/api/v1/customers/${pathId('customerId')}/notes`,
						i,
						{},
						{ text: text('text') },
					);
					records = [data.note as IDataObject];
				} else if (resource === 'job' && operation === 'get') {
					const data = await manoPlanApiRequest.call(
						this,
						'GET',
						`/api/v1/jobs/${pathId('jobId')}`,
						i,
					);
					records = [data.job as IDataObject];
				} else if (resource === 'job' && operation === 'create') {
					const data = await manoPlanApiRequest.call(
						this,
						'POST',
						'/api/v1/jobs',
						i,
						{},
						{
							customerId: text('customerId'),
							description: text('description'),
							...scheduling(collection('additionalFields')),
						},
					);
					records = [{ ...(data.job as IDataObject), assignment: data.assignment }];
				} else if (resource === 'job' && operation === 'update') {
					const data = await manoPlanApiRequest.call(
						this,
						'PATCH',
						`/api/v1/jobs/${pathId('jobId')}`,
						i,
						{},
						compact(collection('updateFields')),
					);
					records = [data.job as IDataObject];
				} else if (resource === 'job' && operation === 'updateStatus') {
					const data = await manoPlanApiRequest.call(
						this,
						'POST',
						`/api/v1/jobs/${pathId('jobId')}/status`,
						i,
						{},
						compact({ status: text('status'), note: text('note') }),
					);
					records = [data.job as IDataObject];
				} else if (resource === 'job' && operation === 'schedule') {
					const data = await manoPlanApiRequest.call(
						this,
						'POST',
						`/api/v1/jobs/${pathId('jobId')}/schedule`,
						i,
						{},
						scheduling({
							scheduledDate: text('scheduledDate'),
							...collection('additionalFields'),
						}),
					);
					records = [{ ...(data.job as IDataObject), appointment: data.appointment }];
				} else if (resource === 'quote' && operation === 'get') {
					const data = await manoPlanApiRequest.call(
						this,
						'GET',
						`/api/v1/quotes/${pathId('quoteId')}`,
						i,
					);
					records = [data.quote as IDataObject];
				} else if (resource === 'invoice' && operation === 'get') {
					const data = await manoPlanApiRequest.call(
						this,
						'GET',
						`/api/v1/invoices/${pathId('invoiceId')}`,
						i,
					);
					records = [data.invoice as IDataObject];
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported for the resource "${resource}"`,
						{ itemIndex: i },
					);
				}

				for (const record of records) {
					returnData.push({ json: record, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				// Both constructors hand back an error of their own class unchanged.
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject);
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
