import { json, type RequestHandler } from '@sveltejs/kit';
import { checkServiceHealth } from '#lib/server/health';

const headers = { 'cache-control': 'no-store, max-age=0' };

export const GET: RequestHandler = async () => {
	const report = await checkServiceHealth();
	return json(report, {
		status: report.status === 'ok' ? 200 : 503,
		headers
	});
};

export const HEAD: RequestHandler = async () => {
	const report = await checkServiceHealth();
	return new Response(null, {
		status: report.status === 'ok' ? 200 : 503,
		headers
	});
};
