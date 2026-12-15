// Gives an existing account a role in the connected store's workspace (the owner, at first).
// The person signs up at /signup first; their password never passes through this script.
// Usage on the server: sudo -u agent node server/scripts/grant-access.ts you@example.com owner
// Their open sessions switch to the store's workspace.
import { addMember, findUser, storeWorkspace, workspacesFor } from '../auth.ts';
import { db } from '../db.ts';
import { shopDomain } from '../shopify.ts';

const [email = '', role = 'owner'] = process.argv.slice(2);
if (!['owner', 'admin', 'viewer'].includes(role)) throw new Error('The role must be owner, admin or viewer.');
const user = findUser(email);
if (!user) throw new Error(`No account for ${email}. Sign up at /signup first.`);
if (!shopDomain()) throw new Error('SHOPIFY_SHOP is missing in .env.');
const workspace = storeWorkspace(shopDomain());
addMember(user.id, workspace.id, role as 'owner' | 'admin' | 'viewer');
// Open sessions move to the store's workspace, so the next page load shows the store. Login already
// opens a workspace with a store first.
db.prepare('update sessions set workspace_id = ? where user_id = ?').run(workspace.id, user.id);
console.log(`${user.email} is now ${role} of "${workspace.name}" (${workspace.shop}).`);
console.log(`Workspaces: ${workspacesFor(user.id).map((w) => `${w.name} (${w.role})`).join(', ')}`);
