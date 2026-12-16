// Sign up, log in, log out and invite pages for fitloom.live. Plain HTML forms, so they work without
// scripts; every form POST must come from this site (Origin check), and cookies are HttpOnly.
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  addMember, clearCookie, cleanName, createUser, createWorkspace, endSession, findUser, normEmail, passwordProblem,
  readInvite, readSession, sessionCookie, startSession, tooMany, useInvite, validEmail, verifyLogin, workspacesFor,
} from './auth.ts';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
export const isSecure = (req: IncomingMessage) =>
  String(req.headers['x-forwarded-proto'] || '').startsWith('https') || String(process.env.PUBLIC_URL || '').startsWith('https');
const clientAddress = (req: IncomingMessage) =>
  String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

// A form or API POST must come from this site.
export function sameOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) return false;
    } catch {
      return false;
    }
  }
  const site = req.headers['sec-fetch-site'];
  return !site || site === 'same-origin' || site === 'none';
}
export async function readForm(req: IncomingMessage) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) throw new Error('The form is too large.');
  }
  return new URLSearchParams(raw);
}
// Only a path inside the app can be a place to land after sign-in.
const safeNext = (next: unknown) => (typeof next === 'string' && /^\/(app|invite)(\/|\?|$)/.test(next) ? next : '/app');

function page(title: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Fitloom</title><link rel="icon" href="/assets/favicon.ico?v=loom" sizes="any"><meta name="robots" content="noindex">
<style>
  @font-face { font-family: "Sora"; src: url("/assets/sora-latin.woff2") format("woff2"); font-weight: 100 800; font-display: swap; }
  :root { --ink: #16123a; --cream: #f6f5ff; --muted: #5c5873; --line: #e5e2f4; --violet: #5b47fb; }
  h1, h2 { font-family: "Sora", ui-sans-serif, -apple-system, sans-serif; letter-spacing: -0.02em; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px 16px; background: var(--cream); color: var(--ink);
    font: 16px/1.5 ui-sans-serif, -apple-system, "SF Pro Text", "Segoe UI", Inter, Roboto, Arial, sans-serif; }
  .card { width: 100%; max-width: 420px; background: #fff; border: 1px solid var(--line); border-radius: 22px; padding: 32px; box-shadow: 0 30px 60px -36px rgba(23, 20, 31, .35); }
  .logo { display: block; height: 28px; margin-bottom: 22px; }
  h1 { font-size: 26px; letter-spacing: -0.02em; margin: 0 0 6px; }
  p.sub { color: var(--muted); margin: 0 0 20px; }
  label { display: block; font-weight: 600; font-size: 14px; margin: 14px 0 6px; }
  input { width: 100%; padding: 12px 14px; border: 1px solid #cfc8bd; border-radius: 12px; font-size: 16px; font-family: inherit; }
  input:focus { outline: 2px solid var(--violet); outline-offset: 1px; border-color: transparent; }
  button { width: 100%; margin-top: 20px; padding: 13px; border: 0; border-radius: 999px; background: var(--violet); color: #fff; font-size: 16px; font-weight: 700; font-family: inherit; cursor: pointer; }
  .alt { margin-top: 18px; text-align: center; color: var(--muted); font-size: 15px; }
  .alt a { color: var(--violet); font-weight: 600; }
  .error { background: #fdecec; color: #9b1c1c; border-radius: 12px; padding: 10px 12px; font-size: 14px; margin-bottom: 6px; }
  .fine { color: var(--muted); font-size: 13px; margin-top: 14px; }
  .fine a { color: inherit; }
  .hint { color: var(--muted); font-size: 13px; margin-top: 6px; }
</style></head><body><main class="card"><a href="/"><img class="logo" src="/assets/logo.svg?v=loom" alt="Fitloom"></a>${body}</main></body></html>`;
}
const errorBox = (message: string) => (message ? `<div class="error" role="alert">${esc(message)}</div>` : '');

export function signupPage(error = '', values: { name?: string; email?: string } = {}) {
  return page(
    'Sign up',
    `<h1>Start free</h1><p class="sub">Your workspace opens with sample data, so you can explore every report first.</p>${errorBox(error)}
    <form method="post" action="/signup">
      <label for="name">Your name</label><input id="name" name="name" autocomplete="name" required maxlength="80" value="${esc(values.name)}">
      <label for="email">Work email</label><input id="email" name="email" type="email" autocomplete="email" required value="${esc(values.email)}">
      <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="new-password" required minlength="10">
      <div class="hint">At least 10 characters.</div>
      <button type="submit">Create my account</button>
    </form>
    <p class="fine">By signing up you agree to the <a href="/terms">terms</a> and the <a href="/privacy">privacy policy</a>.</p>
    <p class="alt">Have an account? <a href="/login">Log in</a></p>`
  );
}
export function loginPage(error = '', next = '/app', email = '') {
  return page(
    'Log in',
    `<h1>Welcome back</h1><p class="sub">Log in to your Fitloom dashboard.</p>${errorBox(error)}
    <form method="post" action="/login">
      <input type="hidden" name="next" value="${esc(safeNext(next))}">
      <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required value="${esc(email)}">
      <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
      <button type="submit">Log in</button>
    </form>
    <p class="alt">New to Fitloom? <a href="/signup">Start free</a></p>
    <p class="fine">Forgot your password? Ask your workspace owner to invite you again.</p>`
  );
}
export function invitePage(token: string, req: IncomingMessage, error = '') {
  const invite = readInvite(token);
  if (!invite) return page('Invite', `<h1>This invite has ended</h1><p class="sub">The link has expired or was used. Ask your workspace owner for a new invite.</p><p class="alt"><a href="/login">Log in</a></p>`);
  const session = readSession(req);
  const intro = `<h1>Join ${esc(invite.workspace.name)}</h1><p class="sub">You are invited as ${invite.role === 'viewer' ? 'a viewer' : `an ${invite.role}`} for ${esc(invite.email)}.</p>${errorBox(error)}`;
  if (session && session.user.email === invite.email) {
    return page('Invite', `${intro}<form method="post" action="/invite"><input type="hidden" name="token" value="${esc(token)}"><button type="submit">Join the workspace</button></form>`);
  }
  const existing = !!findUser(invite.email);
  return page(
    'Invite',
    `${intro}<form method="post" action="/invite"><input type="hidden" name="token" value="${esc(token)}">
      ${existing ? '' : '<label for="name">Your name</label><input id="name" name="name" autocomplete="name" required maxlength="80">'}
      <label for="password">${existing ? 'Your password' : 'Choose a password'}</label>
      <input id="password" name="password" type="password" autocomplete="${existing ? 'current-password' : 'new-password'}" required ${existing ? '' : 'minlength="10"'}>
      <button type="submit">${existing ? 'Log in and join' : 'Create my account and join'}</button></form>
    <p class="fine">By joining you agree to the <a href="/terms">terms</a> and the <a href="/privacy">privacy policy</a>.</p>`
  );
}

type Result = { status: number; html?: string; headers?: Record<string, string> };
const redirect = (location: string, cookie?: string): Result => ({ status: 303, headers: { location, ...(cookie ? { 'set-cookie': cookie } : {}) } });

export async function handleSignup(req: IncomingMessage): Promise<Result> {
  const form = await readForm(req);
  const name = cleanName(form.get('name'));
  const email = normEmail(form.get('email'));
  const password = String(form.get('password') || '');
  const again = (message: string) => ({ status: 400, html: signupPage(message, { name, email }) });
  if (tooMany(`signup:${clientAddress(req)}`, 5, 15 * 60_000)) return { status: 429, html: signupPage('Too many sign-ups from this address. Try again in 15 minutes.', { name, email }) };
  if (!name) return again('Enter your name.');
  if (!validEmail(email)) return again('Enter a valid email address.');
  const problem = passwordProblem(password);
  if (problem) return again(problem);
  if (findUser(email)) return again('An account with this email exists. Log in instead.');
  const user = createUser(email, name, password);
  const workspace = createWorkspace(`${name.split(' ')[0]}'s workspace`);
  addMember(user.id, workspace.id, 'owner');
  return redirect('/app?welcome=1', sessionCookie(startSession(user.id, workspace.id), isSecure(req)));
}

export async function handleLogin(req: IncomingMessage): Promise<Result> {
  const form = await readForm(req);
  const email = normEmail(form.get('email'));
  const next = safeNext(form.get('next'));
  if (tooMany(`login:${clientAddress(req)}`, 20, 15 * 60_000) || tooMany(`login:${email}`, 8, 15 * 60_000)) {
    return { status: 429, html: loginPage('Too many tries. Wait 15 minutes and try again.', next, email) };
  }
  const user = verifyLogin(email, String(form.get('password') || ''));
  if (!user) return { status: 401, html: loginPage('That email and password do not match.', next, email) };
  const spaces = workspacesFor(user.id);
  const workspace = spaces.find((w) => w.shop) || spaces[0];
  if (!workspace) return { status: 403, html: loginPage('Your account is not in a workspace. Ask an owner to invite you.', next, email) };
  return redirect(next, sessionCookie(startSession(user.id, workspace.id), isSecure(req)));
}

export function handleLogout(req: IncomingMessage): Result {
  endSession(req);
  return redirect('/', clearCookie(isSecure(req)));
}

export async function handleInvite(req: IncomingMessage): Promise<Result> {
  const form = await readForm(req);
  const token = String(form.get('token') || '');
  const invite = readInvite(token);
  if (!invite) return { status: 400, html: invitePage(token, req) };
  if (tooMany(`invite:${clientAddress(req)}`, 10, 15 * 60_000)) return { status: 429, html: invitePage(token, req, 'Too many tries. Wait 15 minutes.') };
  const session = readSession(req);
  let user = session && session.user.email === invite.email ? session.user : null;
  if (!user) {
    const password = String(form.get('password') || '');
    if (findUser(invite.email)) {
      user = verifyLogin(invite.email, password);
      if (!user) return { status: 401, html: invitePage(token, req, 'That password is not right.') };
    } else {
      const name = cleanName(form.get('name'));
      const problem = passwordProblem(password);
      if (!name) return { status: 400, html: invitePage(token, req, 'Enter your name.') };
      if (problem) return { status: 400, html: invitePage(token, req, problem) };
      user = createUser(invite.email, name, password);
    }
  }
  if (!useInvite(token, user)) return { status: 400, html: invitePage(token, req) };
  return redirect('/app', sessionCookie(startSession(user.id, invite.workspace.id), isSecure(req)));
}

export function sendResult(res: ServerResponse, result: Result) {
  res.writeHead(result.status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-frame-options': 'DENY',
    ...(result.headers || {}),
  });
  res.end(result.html || '');
}
