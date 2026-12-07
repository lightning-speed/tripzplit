import { isRedirect, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { joinCodeSchema } from '#lib/domain/schemas';
import { failure, parseValues, readForm } from '#lib/server/form';
import type { Actions, PageServerLoad } from './$types';

const codeForm = z.object({ code: joinCodeSchema });

export const load: PageServerLoad = ({ url }) => {
	const prefill = (url.searchParams.get('code') ?? '').toUpperCase().slice(0, 8);
	return { prefill };
};

export const actions: Actions = {
	default: async ({ request }) => {
		const values = await readForm(request);
		try {
			const { data } = parseValues(codeForm, values);
			redirect(303, `/join/${data.code}`);
		} catch (error) {
			if (isRedirect(error)) throw error;
			return failure(error, values);
		}
	}
};
