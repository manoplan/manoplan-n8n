import type {
	IDataObject,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { isDuplicateDelivery, isFreshDelivery, isValidSignature } from './signature';

const firstHeader = (value: string | string[] | undefined): string | undefined =>
	Array.isArray(value) ? value[0] : value;

// ManoPlan's public API cannot create or delete webhook endpoints yet, so the
// endpoint is set up by hand in the ManoPlan settings and there is nothing for
// n8n to register or clean up.
// eslint-disable-next-line @n8n/community-nodes/webhook-lifecycle-complete
export class ManoPlanTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'ManoPlan Trigger',
		name: 'manoPlanTrigger',
		icon: {
			light: 'file:../../icons/manoplan.svg',
			dark: 'file:../../icons/manoplan.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when ManoPlan sends a webhook event',
		defaults: {
			name: 'ManoPlan Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'manoPlanApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'In ManoPlan, create a webhook endpoint under Settings → API and AI connections with the production URL shown above. Select the same events there and store the secret that is shown once in the Webhook Secret field of the ManoPlan credential.',
				name: 'setupNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: [
					{
						name: 'Customer Created',
						value: 'customer.created',
					},
					{
						name: 'Invoice Created',
						value: 'invoice.created',
					},
					{
						name: 'Job Created',
						value: 'job.created',
					},
					{
						name: 'Job Status Changed',
						value: 'job.status_changed',
					},
				],
				default: ['job.created'],
				description:
					'Events that start the workflow. Deliveries of other events are acknowledged and ignored.',
			},
		],
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject();
		const response = this.getResponseObject();
		const headers = this.getHeaderData();
		const credentials = await this.getCredentials('manoPlanApi');

		const signatureIsValid = isValidSignature(
			(request as unknown as { rawBody?: Buffer }).rawBody,
			String(credentials.webhookSecret ?? ''),
			firstHeader(headers['x-manoplan-signature']),
		);
		if (!signatureIsValid) {
			response.status(401).json({ message: 'Invalid signature' });
			return { noWebhookResponse: true };
		}

		const body = this.getBodyData();
		const now = Date.now();
		if (!isFreshDelivery(body.createdAt, now)) {
			response.status(401).json({ message: 'Delivery is too old' });
			return { noWebhookResponse: true };
		}

		// ManoPlan delivers at least once; a delivery that already started the
		// workflow is acknowledged without starting it again.
		const deliveryId = String(body.id ?? '');
		const staticData = this.getWorkflowStaticData('node');
		const seen = (staticData.seenDeliveries ?? {}) as Record<string, number>;
		staticData.seenDeliveries = seen;
		if (deliveryId === '' || isDuplicateDelivery(seen, deliveryId, now)) {
			response.status(200).json({ duplicate: true });
			return { noWebhookResponse: true };
		}

		const event = String(body.event ?? firstHeader(headers['x-manoplan-event']) ?? '');
		const events = this.getNodeParameter('events', []) as string[];
		if (!events.includes(event)) {
			response.status(200).json({ ignored: true });
			return { noWebhookResponse: true };
		}

		const output: IDataObject = { ...body, deliveryId };
		return { workflowData: [this.helpers.returnJsonArray(output)] };
	}
}
