import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IN8nHttpFullResponse,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/** Largest page the API accepts for limit/offset lists. */
export const MAX_PAGE_SIZE = 200;

export const CREDENTIAL_NAME = 'manoPlanApi';

interface ManoPlanEnvelope {
	success?: boolean;
	data?: IDataObject | null;
	error?: { code?: string; message?: string; details?: unknown };
}

export function normalizeBaseUrl(value: unknown): string {
	const baseUrl = String(value ?? '')
		.trim()
		.replace(/\/+$/, '');
	return baseUrl === '' ? 'https://manoplan.de' : baseUrl;
}

/** Drops empty values so optional UI fields are not sent as empty strings. */
export function compact(input: IDataObject): IDataObject {
	const output: IDataObject = {};
	for (const [key, value] of Object.entries(input)) {
		if (value === undefined || value === null || value === '') continue;
		if (Array.isArray(value) && value.length === 0) continue;
		output[key] = value;
	}
	return output;
}

function describeError(statusCode: number, envelope: ManoPlanEnvelope, retryAfter?: string) {
	const code = envelope.error?.code;
	const message = envelope.error?.message ?? `ManoPlan answered with HTTP ${statusCode}`;
	const hints: string[] = [];
	if (code) hints.push(`Code: ${code}`);
	if (statusCode === 401) hints.push('Check the API key in the ManoPlan credential.');
	if (statusCode === 403) hints.push('The API key lacks the scope this operation needs.');
	if (statusCode === 429 && retryAfter) hints.push(`Retry after ${retryAfter} seconds.`);
	if (envelope.error?.details !== undefined) {
		hints.push(`Details: ${JSON.stringify(envelope.error.details)}`);
	}
	return { message, description: hints.join(' ') };
}

/**
 * Calls the ManoPlan REST API and returns the `data` part of the response
 * envelope. HTTP errors are turned into a NodeApiError that carries the API's
 * own error code and message.
 */
export async function manoPlanApiRequest(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	path: string,
	itemIndex: number,
	qs: IDataObject = {},
	body?: IDataObject,
): Promise<IDataObject> {
	const credentials = await this.getCredentials(CREDENTIAL_NAME, itemIndex);
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL_NAME, {
		method,
		url: `${normalizeBaseUrl(credentials.baseUrl)}${path}`,
		qs,
		body,
		json: true,
		headers: { Accept: 'application/json' },
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	})) as IN8nHttpFullResponse;

	const envelope = (
		typeof response.body === 'object' && response.body !== null ? response.body : {}
	) as ManoPlanEnvelope;

	if (response.statusCode >= 400 || envelope.success === false) {
		const retryAfter = response.headers?.['retry-after'];
		const { message, description } = describeError(
			response.statusCode,
			envelope,
			typeof retryAfter === 'string' ? retryAfter : undefined,
		);
		throw new NodeApiError(this.getNode(), envelope as JsonObject, {
			message,
			description,
			httpCode: String(response.statusCode),
			itemIndex,
		});
	}

	return envelope.data ?? {};
}

/**
 * Reads a limit/offset list. With `returnAll` it walks every page; otherwise
 * it stops once `limit` records are collected.
 */
export async function manoPlanApiRequestAllItems(
	this: IExecuteFunctions,
	path: string,
	listKey: string,
	itemIndex: number,
	filters: IDataObject,
	returnAll: boolean,
	limit: number,
): Promise<IDataObject[]> {
	const records: IDataObject[] = [];
	let offset = 0;

	for (;;) {
		const remaining = returnAll ? MAX_PAGE_SIZE : limit - records.length;
		if (remaining <= 0) break;
		const pageSize = Math.min(MAX_PAGE_SIZE, remaining);

		const data = await manoPlanApiRequest.call(this, 'GET', path, itemIndex, {
			...filters,
			limit: pageSize,
			offset,
		});
		const page = (data[listKey] as IDataObject[] | undefined) ?? [];
		records.push(...page);
		offset += page.length;

		const total = (data.pagination as IDataObject | undefined)?.total;
		if (page.length === 0) break;
		if (typeof total === 'number' ? offset >= total : page.length < pageSize) break;
	}

	return returnAll ? records : records.slice(0, limit);
}
