import { createHmac, timingSafeEqual } from 'crypto';

/**
 * ManoPlan signs the unchanged request body with HMAC-SHA256 and sends the
 * result as `sha256=<hex>` in the X-Manoplan-Signature header.
 */
export function isValidSignature(
	rawBody: Buffer | string | undefined,
	secret: string,
	signatureHeader: string | undefined,
): boolean {
	if (rawBody === undefined || secret === '' || !signatureHeader) return false;

	const expected = Buffer.from(
		`sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`,
	);
	const received = Buffer.from(signatureHeader.trim());

	return expected.length === received.length && timingSafeEqual(expected, received);
}

/**
 * ManoPlan retries a failed delivery for up to roughly nine hours. Anything
 * older than a day is therefore not a retry but a replayed request.
 */
export const MAX_DELIVERY_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
export const MAX_REMEMBERED_DELIVERIES = 5000;

export interface DeliveryMemory {
	/** Delivery ID → time after which the freshness check rejects it anyway. */
	seen?: Record<string, number>;
	/** Deliveries created at or before this time are rejected, see below. */
	staleBefore?: number;
}

export type DeliveryVerdict = 'accept' | 'duplicate' | 'stale';

/**
 * Decides whether a signed delivery may start the workflow.
 *
 * `createdAt` is part of the signed body, so a replay cannot change it. An ID
 * is remembered until its delivery would fail the age check on its own, so
 * there is no gap between forgetting an ID and rejecting its replay. If more
 * deliveries arrive within a day than can be remembered, the oldest IDs are
 * dropped and everything created up to that point is rejected from then on:
 * a late retry may be lost, but a replay is never accepted.
 *
 * n8n's workflow static data has no atomic "set if absent", so two identical
 * deliveries arriving at the same moment can both be accepted.
 */
export function judgeDelivery(
	memory: DeliveryMemory,
	deliveryId: string,
	createdAt: unknown,
	now: number,
): DeliveryVerdict {
	const created = typeof createdAt === 'string' ? Date.parse(createdAt) : Number.NaN;
	if (deliveryId === '' || Number.isNaN(created)) return 'stale';
	if (created > now + MAX_CLOCK_SKEW_MS || now - created > MAX_DELIVERY_AGE_MS) return 'stale';
	if (memory.staleBefore !== undefined && created <= memory.staleBefore) return 'stale';

	const seen = (memory.seen ??= {});
	for (const [id, expiresAt] of Object.entries(seen)) {
		if (expiresAt < now) delete seen[id];
	}
	if (deliveryId in seen) return 'duplicate';

	const ids = Object.keys(seen);
	if (ids.length >= MAX_REMEMBERED_DELIVERIES) {
		ids.sort((a, b) => seen[a] - seen[b]);
		for (const id of ids.slice(0, ids.length - MAX_REMEMBERED_DELIVERIES + 1)) {
			const droppedCreatedAt = seen[id] - MAX_DELIVERY_AGE_MS - MAX_CLOCK_SKEW_MS;
			memory.staleBefore = Math.max(memory.staleBefore ?? 0, droppedCreatedAt);
			delete seen[id];
		}
	}
	seen[deliveryId] = created + MAX_DELIVERY_AGE_MS + MAX_CLOCK_SKEW_MS;
	return 'accept';
}
