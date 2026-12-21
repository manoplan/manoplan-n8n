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
const MAX_REMEMBERED_DELIVERIES = 1000;

/** `createdAt` is part of the signed body, so it cannot be changed by a replay. */
export function isFreshDelivery(createdAt: unknown, now: number): boolean {
	const created = typeof createdAt === 'string' ? Date.parse(createdAt) : Number.NaN;
	if (Number.isNaN(created)) return false;
	return created <= now + MAX_CLOCK_SKEW_MS && now - created <= MAX_DELIVERY_AGE_MS;
}

/**
 * Records a delivery ID and reports whether it was seen before. `seen` maps
 * delivery IDs to the time they were first received and is pruned in place.
 */
export function isDuplicateDelivery(
	seen: Record<string, number>,
	deliveryId: string,
	now: number,
): boolean {
	for (const [id, receivedAt] of Object.entries(seen)) {
		if (now - receivedAt > MAX_DELIVERY_AGE_MS) delete seen[id];
	}
	if (deliveryId in seen) return true;

	const ids = Object.keys(seen);
	if (ids.length >= MAX_REMEMBERED_DELIVERIES) {
		ids.sort((a, b) => seen[a] - seen[b]);
		for (const id of ids.slice(0, ids.length - MAX_REMEMBERED_DELIVERIES + 1)) delete seen[id];
	}
	seen[deliveryId] = now;
	return false;
}
