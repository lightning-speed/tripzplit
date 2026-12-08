import { isRedirect, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { startGuestSession, updateAccountName } from '#lib/server/auth';
import { getServerConfig } from '#lib/server/config';
import { AppError } from '#lib/server/errors';
import { setFlash } from '#lib/server/flash';
import { checkRateLimit } from '#lib/server/rate-limit';
import { setSessionCookies } from '#lib/server/session';
import { createDemoTrip } from '#lib/server/services/demo';
import { getStore } from '#lib/server/store';

function clientKey(getClientAddress: () => string): string {
	try {
		return getClientAddress();
	} catch {
		return 'unknown';
	}
}

/**
 * A shared or bookmarked `/demo` link is opened with GET, but creating the demo
 * needs POST. Render a tiny confirm page so the link in the README and in chats
 * lands somewhere useful instead of a 405, and so a crawler cannot create trips.
 */
function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

export const GET: RequestHandler = () => {
	const appName = escapeHtml(getServerConfig().appName);
	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>Open the demo · ${appName}</title>
<style>
  :root { --h: 300; --h2: 45; color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    font-family: 'Google Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    background: hsl(var(--h) 32% 95%); color: hsl(var(--h) 35% 8%);
  }
  @media (prefers-color-scheme: dark) {
    body { background: hsl(var(--h) 20% 7%); color: hsl(var(--h) 25% 100%); }
    .card { background: hsl(var(--h) 18% 10%); border-color: hsl(var(--h) 14% 18%); }
    p { color: hsl(var(--h) 12% 76%); }
  }
  .card {
    width: 100%; max-width: 460px; padding: 36px 32px; border-radius: 22px;
    background: hsl(var(--h) 40% 99%); border: 1px solid hsl(var(--h) 20% 88%);
    box-shadow: 0 18px 45px -30px hsl(var(--h) 60% 30% / 0.22); text-align: center;
  }
  .mark {
    width: 56px; height: 56px; margin: 0 auto 18px; border-radius: 16px;
    display: grid; place-items: center; color: #fff;
    background: linear-gradient(135deg, hsl(var(--h) 62% 38%), hsl(var(--h2) 70% 38%));
    font: 700 26px/1 ui-monospace, monospace;
  }
  h1 { margin: 0 0 10px; font-size: clamp(1.4rem, 4vw, 1.8rem); letter-spacing: -0.02em; }
  p { margin: 0 0 22px; line-height: 1.55; color: hsl(var(--h) 16% 34%); }
  button, a.secondary {
    display: block; width: 100%; padding: 14px 18px; border-radius: 14px;
    font: inherit; font-weight: 600; text-decoration: none; cursor: pointer;
  }
  button { border: 0; background: hsl(var(--h) 62% 38%); color: #fff; }
  button:hover { background: hsl(var(--h) 62% 32%); }
  button:focus-visible, a:focus-visible { outline: 3px solid hsl(var(--h2) 70% 38%); outline-offset: 3px; }
  a.secondary { margin-top: 10px; color: hsl(var(--h) 62% 38%); }
  a.secondary:hover { text-decoration: underline; }
  small { display: block; margin-top: 20px; font-size: 0.78rem; color: hsl(var(--h) 16% 42%); }
</style>
</head>
<body>
  <main class="card">
    <div class="mark" aria-hidden="true">tz</div>
    <h1>Open the demo trip</h1>
    <p>
      You will be signed in as a guest and cast as <strong>Aman</strong>, the trip admin,
      on a freshly cloned Rajasthan trip. No account needed.
    </p>
    <form method="POST" action="/demo">
      <button type="submit">Open the demo</button>
    </form>
    <a class="secondary" href="/">Back to ${appName}</a>
    <small>Creates a new demo trip for this browser. Guest data lasts seven days.</small>
  </main>
</body>
</html>`;
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'no-store, max-age=0'
		}
	});
};

export const POST: RequestHandler = async ({ locals, cookies, getClientAddress }) => {
	const config = getServerConfig();
	if (!config.apiKey && config.isProduction) {
		throw new AppError(503, 'The demo backend is not configured yet.');
	}

	try {
		checkRateLimit(`demo:${clientKey(getClientAddress)}`, 8, 10 * 60_000);
	} catch (error) {
		setFlash(cookies, {
			type: 'error',
			message: error instanceof AppError ? error.message : 'Please wait a moment and try again.'
		});
		redirect(303, '/');
	}

	try {
		let user = locals.user;
		if (!user) {
			const session = await startGuestSession();
			// The demo story casts the visitor as Aman; keep the nav bar and
			// audit log consistent with that role.
			user = { ...session.user, name: 'Aman' };
			setSessionCookies(cookies, { ...session, user });
			await updateAccountName(user.id, user.name);
		}
		const { trip } = await createDemoTrip(getStore(), user);
		setFlash(cookies, {
			type: 'success',
			message: 'Your demo trip is ready. You are Aman, the trip admin.'
		});
		redirect(303, `/app/${trip.id}`);
	} catch (error) {
		if (isRedirect(error)) throw error;
		if (error instanceof AppError && error.status === 503) {
			setFlash(cookies, { type: 'error', message: error.message });
			redirect(303, '/signup?demo=1');
		}
		console.error('[demo] failed', error);
		setFlash(cookies, {
			type: 'error',
			message: 'Could not open the demo just now. Please try again.'
		});
		redirect(303, '/');
	}
};
