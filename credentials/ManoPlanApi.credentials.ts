import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ManoPlanApi implements ICredentialType {
	name = 'manoPlanApi';

	displayName = 'ManoPlan API';

	icon: Icon = { light: 'file:../icons/manoplan.svg', dark: 'file:../icons/manoplan.dark.svg' };

	documentationUrl = 'https://github.com/aprochiner/manoplan-n8n#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Create a key in ManoPlan under Settings → API and AI connections. The key is shown only once. The connection test reads the job categories and therefore needs the jobs:read scope.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://manoplan.de',
			placeholder: 'https://manoplan.de',
			description:
				'Address of your ManoPlan instance without a path. Only change this for a dedicated server or a test environment.',
		},
		{
			displayName: 'Webhook Secret',
			name: 'webhookSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Only needed for the ManoPlan Trigger node. Shown once when you create the webhook endpoint in ManoPlan and used to verify the signature of every delivery.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-API-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "") || "https://manoplan.de"}}',
			url: '/api/v1/job-categories',
			method: 'GET',
		},
	};
}
