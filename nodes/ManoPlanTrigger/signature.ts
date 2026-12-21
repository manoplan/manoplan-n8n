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
