// Accounts for the Fitloom dashboard: users, workspaces, roles, sessions and invites.
// Passwords are hashed with scrypt. Session and invite tokens are random and stored only as SHA-256
// hashes, so a copy of the database cannot sign anyone in.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { db } from './db.ts';

db.exec(`
  create table if not exists users (id integer primary key, email text unique not null, name text not null, password text not null, created integer not null, last_login integer);
  create table if not exists workspaces (id integer primary key, name text not null, shop text unique, created integer not null);
  create table if not exists members (user_id integer not null, workspace_id integer not null, role text not null, created integer not null, primary key (user_id, workspace_id));
  create table if not exists sessions (token_hash text primary key, user_id integer not null, workspace_id integer not null, created integer not null, expires integer not null);
  create table if not exists invites (token_hash text primary key, workspace_id integer not null, email text not null, role text not null, created integer not null, expires integer not null, invited_by integer, used_by integer);
`);

export type Role = 'owner' | 'admin' | 'viewer';
const RANK: Record<string, number> = { viewer: 1, admin: 2, owner: 3 };
export const ROLES: Role[] = ['owner', 'admin', 'viewer'];
export const atLeast = (role: string, need: Role) => (RANK[role] || 0) >= RANK[need];
export const COOKIE = 'fitloom_session';
const DAY = 86_400_000;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('base64url');

// ---------- passwords and input ----------
export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
}
export function checkPassword(password: string, stored: string) {
  const [alg, n, r, p, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const got = scryptSync(password, Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return timingSafeEqual(expected, got);
}
// A fixed hash, so a login for an unknown email takes as long as one for a real account.
const DUMMY = hashPassword(randomBytes(12).toString('hex'));
export const normEmail = (email: unknown) => String(email || '').trim().toLowerCase();
export const validEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
export const cleanName = (name: unknown) => String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80);
export function passwordProblem(password: string) {
  if (password.length < 10) return 'Use at least 10 characters for your password.';
  if (password.length > 200) return 'Use at most 200 characters for your password.';
  return '';
}

// ---------- users and workspaces ----------
export type User = { id: number; email: string; name: string };
export type Workspace = { id: number; name: string; shop: string | null };

export function findUser(email: string) {
  return db.prepare('select id, email, name, password from users where email = ?').get(normEmail(email)) as (User & { password: string }) | undefined;
}
export function createUser(email: string, name: string, password: string): User {
  const now = Date.now();
  const out = db.prepare('insert into users (email, name, password, created, last_login) values (?, ?, ?, ?, ?)').run(normEmail(email), cleanName(name), hashPassword(password), now, now);
  return { id: Number(out.lastInsertRowid), email: normEmail(email), name: cleanName(name) };
}
export function verifyLogin(email: string, password: string): User | null {
  const user = findUser(email);
  const ok = checkPassword(password, user ? user.password : DUMMY);
  if (!user || !ok) return null;
  db.prepare('update users set last_login = ? where id = ?').run(Date.now(), user.id);
  return { id: user.id, email: user.email, name: user.name };
}
export function setPassword(userId: number, password: string) {
  db.prepare('update users set password = ? where id = ?').run(hashPassword(password), userId);
  db.prepare('delete from sessions where user_id = ?').run(userId);
}
export function setName(userId: number, name: string) {
  db.prepare('update users set name = ? where id = ?').run(cleanName(name), userId);
}
export function passwordMatches(userId: number, password: string) {
  const row = db.prepare('select password from users where id = ?').get(userId) as { password: string } | undefined;
  return !!row && checkPassword(password, row.password);
}
export function createWorkspace(name: string, shop: string | null = null): Workspace {
  const out = db.prepare('insert into workspaces (name, shop, created) values (?, ?, ?)').run(cleanName(name) || 'My workspace', shop, Date.now());
  return { id: Number(out.lastInsertRowid), name: cleanName(name) || 'My workspace', shop };
}
// The workspace that owns the connected Shopify store (one store while Fitloom is in beta).
export function storeWorkspace(shop: string): Workspace {
  const found = db.prepare('select id, name, shop from workspaces where shop = ?').get(shop) as Workspace | undefined;
  return found || createWorkspace('Demo store', shop);
}
export function addMember(userId: number, workspaceId: number, role: Role) {
  db.prepare('insert into members (user_id, workspace_id, role, created) values (?, ?, ?, ?) on conflict(user_id, workspace_id) do update set role = excluded.role').run(
    userId,
    workspaceId,
    role,
    Date.now()
  );
}
export function workspacesFor(userId: number) {
  return db
    .prepare('select w.id, w.name, w.shop, m.role from members m join workspaces w on w.id = m.workspace_id where m.user_id = ? order by w.id')
    .all(userId) as (Workspace & { role: Role })[];
}
export function roleIn(userId: number, workspaceId: number): Role | null {
  const row = db.prepare('select role from members where user_id = ? and workspace_id = ?').get(userId, workspaceId) as { role: Role } | undefined;
  return row?.role || null;
}

// ---------- sessions ----------
function cookies(req: IncomingMessage) {
  return Object.fromEntries(
    String(req.headers.cookie || '')
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])
  );
}
export function startSession(userId: number, workspaceId: number) {
  const raw = token();
  const now = Date.now();
  db.prepare('delete from sessions where expires < ?').run(now);
  db.prepare('insert into sessions (token_hash, user_id, workspace_id, created, expires) values (?, ?, ?, ?, ?)').run(sha(raw), userId, workspaceId, now, now + 14 * DAY);
  return raw;
}
export function readSession(req: IncomingMessage) {
  const raw = cookies(req)[COOKIE];
  if (!raw) return null;
  const row = db
    .prepare(
      `select s.token_hash, s.workspace_id, s.expires, u.id, u.email, u.name from sessions s join users u on u.id = s.user_id where s.token_hash = ?`
    )
    .get(sha(raw)) as any;
  if (!row || row.expires < Date.now()) return null;
  const workspace = db.prepare('select id, name, shop from workspaces where id = ?').get(row.workspace_id) as Workspace | undefined;
  const role = workspace ? roleIn(row.id, workspace.id) : null;
  if (!workspace || !role) return null;
  return { tokenHash: row.token_hash as string, user: { id: row.id, email: row.email, name: row.name } as User, workspace, role };
}
export function switchWorkspace(req: IncomingMessage, workspaceId: number) {
  const session = readSession(req);
  if (!session || !roleIn(session.user.id, workspaceId)) return false;
  db.prepare('update sessions set workspace_id = ? where token_hash = ?').run(workspaceId, session.tokenHash);
  return true;
}
export function endSession(req: IncomingMessage) {
  const raw = cookies(req)[COOKIE];
  if (raw) db.prepare('delete from sessions where token_hash = ?').run(sha(raw));
}
export function sessionCookie(raw: string, secure: boolean) {
  return `${COOKIE}=${encodeURIComponent(raw)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${14 * 86400}${secure ? '; Secure' : ''}`;
}
export function clearCookie(secure: boolean) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

// ---------- team ----------
export function createInvite(workspaceId: number, email: string, role: Role, invitedBy: number) {
  const raw = token();
  const now = Date.now();
  db.prepare('insert into invites (token_hash, workspace_id, email, role, created, expires, invited_by) values (?, ?, ?, ?, ?, ?, ?)').run(
    sha(raw),
    workspaceId,
    normEmail(email),
    role,
    now,
    now + 7 * DAY,
    invitedBy
  );
  return raw;
}
export function readInvite(raw: string) {
  const row = db
    .prepare('select i.token_hash, i.email, i.role, i.expires, i.used_by, w.id wid, w.name wname from invites i join workspaces w on w.id = i.workspace_id where i.token_hash = ?')
    .get(sha(String(raw || ''))) as any;
  if (!row || row.used_by || row.expires < Date.now()) return null;
  return { tokenHash: row.token_hash as string, email: row.email as string, role: row.role as Role, workspace: { id: row.wid, name: row.wname } };
}
export function useInvite(raw: string, user: User) {
  const invite = readInvite(raw);
  if (!invite || invite.email !== user.email) return null;
  addMember(user.id, invite.workspace.id, invite.role);
  db.prepare('update invites set used_by = ? where token_hash = ?').run(user.id, invite.tokenHash);
  return invite;
}
export function team(workspaceId: number) {
  const members = db
    .prepare('select u.id, u.email, u.name, m.role, m.created, u.last_login from members m join users u on u.id = m.user_id where m.workspace_id = ? order by m.created')
    .all(workspaceId);
  const invites = db
    .prepare('select token_hash id, email, role, created, expires from invites where workspace_id = ? and used_by is null and expires > ? order by created desc')
    .all(workspaceId, Date.now());
  return { members, invites };
}
export function revokeInvite(workspaceId: number, id: string) {
  db.prepare('delete from invites where workspace_id = ? and token_hash = ?').run(workspaceId, id);
}
function owners(workspaceId: number) {
  return (db.prepare("select count(*) n from members where workspace_id = ? and role = 'owner'").get(workspaceId) as { n: number }).n;
}
// Every workspace keeps at least one owner.
export function changeRole(workspaceId: number, userId: number, role: Role) {
  const current = roleIn(userId, workspaceId);
  if (!current) return 'That person is not in this workspace.';
  if (current === 'owner' && role !== 'owner' && owners(workspaceId) <= 1) return 'A workspace needs at least one owner.';
  db.prepare('update members set role = ? where user_id = ? and workspace_id = ?').run(role, userId, workspaceId);
  return '';
}
export function removeMember(workspaceId: number, userId: number) {
  const current = roleIn(userId, workspaceId);
  if (!current) return 'That person is not in this workspace.';
  if (current === 'owner' && owners(workspaceId) <= 1) return 'A workspace needs at least one owner.';
  db.prepare('delete from members where user_id = ? and workspace_id = ?').run(userId, workspaceId);
  db.prepare('delete from sessions where user_id = ? and workspace_id = ?').run(userId, workspaceId);
  return '';
}

// ---------- rate limits for sign-in and sign-up ----------
const attempts = new Map<string, number[]>();
export function tooMany(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (attempts.get(key) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  attempts.set(key, recent);
  return recent.length > limit;
}
