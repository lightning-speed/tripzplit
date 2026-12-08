import { getTripAnalysis } from '#lib/server/services/analysis';
import { requireUserForPage } from '#lib/server/guards';
import { buildSettlementLinks } from '#lib/server/settlement-links';
import { getStore } from '#lib/server/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const bundle = await getTripAnalysis(getStore(), params.tripId, user);
	const { qrCodes, upiLinks } = await buildSettlementLinks(
		bundle.trip,
		bundle.members,
		bundle.analysis.settlement.transfers
	);
	return { bundle, qrCodes, upiLinks };
};
