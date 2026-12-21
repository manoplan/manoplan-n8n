const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_PREFIX = /^\d{4}-\d{2}-\d{2}T/;
const HAS_TIME_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * ManoPlan expects calendar days as YYYY-MM-DD. n8n date expressions usually
 * produce a full ISO timestamp, so the date part of such a value is accepted.
 */
export function toCalendarDate(value: unknown, fieldName: string): string {
	const text = String(value ?? '').trim();
	if (CALENDAR_DATE.test(text)) return text;
	if (DATE_TIME_PREFIX.test(text)) return text.slice(0, 10);
	throw new Error(`${fieldName} must be a date in the format YYYY-MM-DD, got "${text}"`);
}

/**
 * ManoPlan expects points in time as UTC ISO timestamps. A value without a
 * time zone is rejected, because guessing one would move the appointment.
 */
export function toUtcDateTime(value: unknown, fieldName: string): string {
	const text = String(value ?? '').trim();
	const time = Date.parse(text);
	if (!DATE_TIME_PREFIX.test(text) || !HAS_TIME_ZONE.test(text) || Number.isNaN(time)) {
		throw new Error(
			`${fieldName} must be an ISO 8601 date and time with a time zone, for example 2026-01-15T08:00:00+01:00, got "${text}"`,
		);
	}
	return new Date(time).toISOString();
}

/** Turns "a, b ,c" (or an array from an expression) into a clean list of IDs. */
export function toIdList(value: unknown): string[] {
	const parts = Array.isArray(value) ? value : String(value ?? '').split(',');
	return parts.map((part) => String(part).trim()).filter((part) => part !== '');
}
