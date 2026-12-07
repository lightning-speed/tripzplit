/** A short, friendly timezone list for trip settings; any IANA zone still validates. */
export const COMMON_TIMEZONES = [
	'Asia/Kolkata',
	'Asia/Dubai',
	'Asia/Singapore',
	'Asia/Tokyo',
	'Europe/London',
	'Europe/Paris',
	'Europe/Berlin',
	'America/New_York',
	'America/Chicago',
	'America/Denver',
	'America/Los_Angeles',
	'Australia/Sydney',
	'Pacific/Auckland',
	'UTC'
] as const;

export const TIMEZONE_LABELS: Record<string, string> = {
	'Asia/Kolkata': 'India (IST)',
	'Asia/Dubai': 'Gulf (GST)',
	'Asia/Singapore': 'Singapore (SGT)',
	'Asia/Tokyo': 'Japan (JST)',
	'Europe/London': 'London',
	'Europe/Paris': 'Paris',
	'Europe/Berlin': 'Berlin',
	'America/New_York': 'New York',
	'America/Chicago': 'Chicago',
	'America/Denver': 'Denver',
	'America/Los_Angeles': 'Los Angeles',
	'Australia/Sydney': 'Sydney',
	'Pacific/Auckland': 'Auckland',
	UTC: 'UTC'
};
