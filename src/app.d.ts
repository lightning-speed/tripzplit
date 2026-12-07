import type { SessionUser } from '#lib/server/auth';
import type { FlashMessage } from '#lib/server/flash';

declare global {
	namespace App {
		interface Error {
			message: string;
			code?: string;
		}
		interface Locals {
			user: SessionUser | null;
			flash: FlashMessage | null;
			config: { appName: string; appUrl: string };
		}
		interface PageData {}
		interface PageState {}
		interface Platform {}
	}
}

export {};
