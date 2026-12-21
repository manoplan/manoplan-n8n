# n8n-nodes-manoplan

The official [n8n](https://n8n.io) community node for [ManoPlan](https://manoplan.de), the scheduling and dispatch software for trade businesses.

It covers every operation of ManoPlan's public REST API v1 and receives ManoPlan's signed webhooks.

## Installation

In n8n, open **Settings → Community Nodes → Install** and enter `n8n-nodes-manoplan`. See the [n8n documentation](https://docs.n8n.io/integrations/community-nodes/installation/) for details.

## Credentials

1. In ManoPlan, open **Settings → API and AI connections** and create an API key. Select only the scopes your workflow needs. The key is shown once.
2. In n8n, create a **ManoPlan API** credential and paste the key.

| Field          | Purpose                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------- |
| API Key        | Sent as `X-API-Key` with every request.                                                        |
| Base URL       | `https://manoplan.de` by default. Change it only for a dedicated server or a test environment. |
| Webhook Secret | Only for the trigger node, see below.                                                          |

The connection test reads the job categories, so it only succeeds for keys with the `jobs:read` scope. A key without that scope still works for the operations its scopes allow.

## ManoPlan node

| Resource     | Operation     | Scope                           |
| ------------ | ------------- | ------------------------------- |
| Appointment  | Get Many      | `dispatch:read`                 |
| Customer     | Add Note      | `customers:write`               |
| Customer     | Create        | `customers:write`               |
| Customer     | Get           | `customers:read`                |
| Customer     | Get Many      | `customers:read`                |
| Customer     | Update        | `customers:write`               |
| Employee     | Get Many      | `dispatch:read`                 |
| Invoice      | Get           | `invoices:read`                 |
| Invoice      | Get Many      | `invoices:read`                 |
| Job          | Create        | `jobs:write`                    |
| Job          | Get           | `jobs:read`                     |
| Job          | Get Many      | `jobs:read`                     |
| Job          | Schedule      | `dispatch:write` + `jobs:write` |
| Job          | Update        | `jobs:write`                    |
| Job          | Update Status | `jobs:write`                    |
| Job Category | Get Many      | `jobs:read`                     |
| Quote        | Get           | `quotes:read`                   |
| Quote        | Get Many      | `quotes:read`                   |

Things to know:

- **Dates** are calendar days in the form `YYYY-MM-DD`. A full timestamp such as `{{ $now.toISO() }}` is accepted and cut to its date.
- **Start times** need a time zone, for example `2026-01-15T08:00:00+01:00`. Values without one are rejected rather than guessed.
- **Creating a job with a date** but without employees and vehicle lets ManoPlan pick a free start time, an employee and a vehicle. This needs the job category and the `dispatch:write` scope. The result contains the chosen `assignment`.
- **Assigning employees yourself** requires a vehicle as well.
- **Completing a job** is not possible through the API; it is done in the ManoPlan app.
- **Appointments** can be read for at most 31 days per request and 500 appointments per range. If more match, the node reports an error instead of returning a cut-off list.
- **Quotes and invoices** are read-only.

## ManoPlan Trigger

The trigger starts a workflow when ManoPlan delivers one of these events: `customer.created`, `job.created`, `job.status_changed`, `invoice.created`.

ManoPlan's API cannot register webhooks yet, so the endpoint is set up once by hand:

1. Add the **ManoPlan Trigger** node and copy its **Production URL**.
2. In ManoPlan, open **Settings → API and AI connections → Webhooks**, create an endpoint with that URL and select the events.
3. Copy the secret that ManoPlan shows once into the **Webhook Secret** field of the ManoPlan credential the trigger uses.
4. Activate the workflow.

Every delivery is verified with HMAC-SHA256 over the raw request body. Deliveries with a missing or wrong signature are answered with `401` and do not start the workflow. Events that are not selected in the node are acknowledged and ignored.

ManoPlan delivers at least once. The trigger remembers delivery IDs for 24 hours and acknowledges a repeated delivery without starting the workflow again. Deliveries older than 24 hours are rejected. This check is best-effort: two identical deliveries arriving at the same moment can both start the workflow, so use the `deliveryId` field if a step must never run twice.

Each endpoint has its own secret, so use one credential per trigger node.

## Compatibility

Developed and tested with n8n 2.46.4.

## Development

```sh
npm install
npm run lint
npm test        # builds, then runs the unit tests
npm run dev     # starts n8n with the node loaded
```

## Resources

- [ManoPlan API documentation](https://manoplan.de/de/docs)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## License

[MIT](LICENSE.md)
