#!/usr/bin/env node
// Turns a Claude Code session file (.jsonl) into a readable, cleaned Markdown log, one file per day.
//
// Usage: node tools/export-session-log.mjs <session.jsonl> <out-dir> [--terms <file>] [--env <file>]
//
// Keeps:      the person's prompts, Claude's replies, proposed plans, questions with their answers,
//             and a one-line list of the tool calls in each reply.
// Leaves out: tool outputs, images, Claude's internal reasoning, system and hook context,
//             and the automatic context summaries.
// Removes:    keys and tokens, every value in the --env file, email addresses, phone numbers,
//             postcodes, card endings, and each line that names a term from the --terms file
//             (work that is not part of this project).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const termsFile = flag('--terms');
const envFile = flag('--env');
const [input, outDir] = args;
if (!input || !outDir) { console.error('Usage: node tools/export-session-log.mjs <session.jsonl> <out-dir> [--terms <file>] [--env <file>]'); process.exit(1); }

const HOME = os.homedir();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const terms = termsFile ? fs.readFileSync(termsFile, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean) : [];
const termRe = terms.length ? new RegExp(terms.map(esc).join('|'), 'i') : null;
const envValues = envFile
  ? fs.readFileSync(envFile, 'utf8').split('\n')
      .map((l) => l.match(/^\s*[A-Za-z_][A-Za-z0-9_]*\s*=\s*(.*)$/)?.[1]?.trim().replace(/^["']|["']$/g, ''))
      .filter((v) => v && v.length >= 6)
  : [];

function clean(s) {
  if (!s) return '';
  s = String(s);
  if (termRe) s = s.split('\n').map((line) => (termRe.test(line) ? '[line removed: not part of this project]' : line)).join('\n');
  for (const v of envValues) s = s.split(v).join('[secret]');
  return s
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[private key]')
    .replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, '[data]')
    .replace(/\bshp(?:at|ss|ca|pa|ua)_[A-Za-z0-9]+/g, '[secret]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[secret]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}/g, '[secret]')
    .replace(/\bgh[pousr]_[A-Za-z0-9]{20,}/g, '[secret]')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}/g, '[secret]')
    .replace(/\bdop_v1_[a-f0-9]{20,}/g, '[secret]')
    .replace(/\bxox[abpr]-[A-Za-z0-9-]{10,}/g, '[secret]')
    .replace(/\bATATT[A-Za-z0-9_\-=]{20,}/g, '[secret]')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}/g, '$1 [secret]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[token]')
    .replace(/\b[a-f0-9]{32,}\b/gi, '[hex]')
    .replace(/\b(password|passwd|pwd|secret|api[_-]?key|token|client[_-]?secret)(\s*[:=]\s*)(["']?)[^\s"'`,;)]{4,}/gi, '$1$2$3[secret]')
    .replace(/[A-Za-z0-9+/]{120,}={0,2}/g, '[data]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => (/^noreply@anthropic\.com$/i.test(m) ? m : '[email]'))
    .replace(/do-ai\.run\/mcp\/endpoint\/[A-Za-z0-9-]+/g, 'do-ai.run/mcp/endpoint/[id]')
    .replace(/\+\d{1,3}[ .-]?\(?\d{2,4}\)?[ .-]?\d{3,4}[ .-]?\d{3,4}\b/g, '[phone]')
    .replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g, '[postcode]')
    .replace(/\b(ending(?: in)?|last four|last 4)(\s*:?\s*)\d{4}\b/gi, '$1$2[****]')
    .replace(new RegExp(esc(HOME), 'g'), '~');
}

const short = (s, n = 150) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const privatePath = (p) => /\/\.claude\/|ClaudeCodeSandbox|\/memory\/|\.env(?!\.example)|lessons\.md|style-sheet/.test(String(p || ''));
const PRIVATE_TOOL = /namecheap|granola|gmail|slack|atlassian|notion|calendar|drive|060af2a7|0943c713|aac72155|ddc721a4|cebed509|1a59c906|d5671821|dfead911|ed2040dd|85d5c3d5|78106e34|ccd_connectors|mcp-registry/i;

function toolLine(name, input = {}) {
  if (/namecheap/i.test(name)) return ['Namecheap', 'domain tool (details removed)'];
  if (PRIVATE_TOOL.test(name)) return [name.replace(/^mcp__/, '').split('__').pop(), '(connector call; details removed)'];
  const p = (x) => (privatePath(x) ? '(local notes file)' : clean(x).replace(/^~\/siena-shopping-agent\//, ''));
  switch (name) {
    case 'Bash': {
      const cmd = String(input.command || '');
      if (/\.env\b(?!\.example)|settings(\.local)?\.json|keychain|find-generic-password/i.test(cmd)) return ['Bash', clean(short(input.description || 'local settings check'))];
      return ['Bash', clean(short(input.description || cmd))];
    }
    case 'Read': return ['Read', p(input.file_path)];
    case 'Write': return ['Write', p(input.file_path)];
    case 'Edit': case 'MultiEdit': return ['Edit', p(input.file_path)];
    case 'Grep': return ['Grep', clean(short(input.pattern, 80)) + (input.path ? ' in ' + p(input.path) : '')];
    case 'Glob': return ['Glob', clean(short(input.pattern, 80))];
    case 'WebSearch': return ['WebSearch', clean(short(input.query))];
    case 'WebFetch': return ['WebFetch', clean(short(input.url))];
    case 'Agent': case 'Task': return ['Agent', clean(short(input.description))];
    case 'Skill': return ['Skill', clean(input.skill)];
    case 'SendUserFile': return ['SendUserFile', clean(short((input.files || []).map((f) => path.basename(f)).join(', ')))];
    default: return [name.replace(/^mcp__/, '').replace(/__/g, ' › '), ''];
  }
}

const SKIP_TOOLS = new Set(['TodoWrite', 'mcp__ccd_turn__update_plan', 'mcp__ccd_turn__wrap_up', 'ToolSearch']);
const events = [];
const tools = new Map();
const push = (e) => events.push(e);

function userText(raw) {
  let t = String(raw);
  if (/^\s*<(local-command|command-name|command-message|command-args|task-notification)/.test(t) || /^\s*Caveat:/.test(t)) return null;
  t = t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '');
  t = t.replace(/<pasted_content[^>]*>([\s\S]*?)<\/pasted_content>/g, (_, body) => '\n```\n' + short(body, 600) + '\n```\n');
  t = t.trim();
  // A prompt that gives a login (a user name or email with a password) is not kept.
  if (/\b(user(?:name)?|login|email)\b[^\n]{0,24}\bpass(?:word|wd|code)?\b/i.test(t)) return '(login details removed)';
  return t || null;
}

const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
for await (const line of rl) {
  let o;
  try { o = JSON.parse(line); } catch { continue; }
  if (o.isSidechain) continue;
  const ts = o.timestamp;
  if (o.type === 'user') {
    if (o.isCompactSummary) { push({ kind: 'note', ts, text: 'The conversation was summarised here to free up context.' }); continue; }
    if (o.isMeta) continue;
    const c = o.message?.content;
    const blocks = typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
    for (const b of blocks) {
      if (b.type === 'text') {
        const t = userText(b.text);
        if (!t) continue;
        if (/<agent-message|^Another Claude session sent a message/.test(t)) push({ kind: 'note', ts, text: 'A research agent sent its report.' });
        else if (/^\[SYSTEM NOTIFICATION/.test(t)) continue;
        else if (/^\[Request interrupted/.test(t)) push({ kind: 'note', ts, text: 'Davood stopped the reply.' });
        else if (/^The context window filled up/.test(t)) push({ kind: 'note', ts, text: 'The context window filled up, so the conversation was compacted.' });
        else if (/^This session is being continued from a previous conversation/.test(t)) push({ kind: 'note', ts, text: 'The conversation was summarised here to free up context.' });
        else push({ kind: 'prompt', ts, text: clean(t) });
      } else if (b.type === 'image') {
        push({ kind: 'prompt', ts, text: '[image attached]' });
      } else if (b.type === 'tool_result') {
        const tool = tools.get(b.tool_use_id);
        if (!tool) continue;
        const text = Array.isArray(b.content) ? b.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : String(b.content ?? '');
        if (tool.name === 'AskUserQuestion') push({ kind: 'answer', ts, text: clean(short(text.replace(/^User has answered your questions?:\s*/i, ''), 700)) });
        else if (tool.name === 'ExitPlanMode') push({ kind: 'note', ts, text: /approved/i.test(text) ? 'Davood approved the plan.' : 'Davood did not approve the plan as written.' });
        else if (b.is_error && tool.event) tool.event.error = true;
      }
    }
  } else if (o.type === 'assistant') {
    for (const b of o.message?.content || []) {
      if (b.type === 'text' && b.text?.trim()) push({ kind: 'reply', ts, text: clean(b.text.trim()) });
      else if (b.type === 'tool_use') {
        const rec = { name: b.name };
        tools.set(b.id, rec);
        if (SKIP_TOOLS.has(b.name)) continue;
        if (b.name === 'AskUserQuestion') {
          const qs = (b.input?.questions || []).map((q) => `${q.question} (${(q.options || []).map((x) => x.label).join(' / ')})`);
          push({ kind: 'question', ts, text: clean(qs.join('\n')) });
        } else if (b.name === 'ExitPlanMode') {
          push({ kind: 'plan', ts, text: clean(b.input?.plan || '') });
        } else if (b.name === 'EnterPlanMode') {
          push({ kind: 'note', ts, text: 'Claude entered plan mode.' });
        } else {
          const [label, detail] = toolLine(b.name, b.input || {});
          rec.event = { kind: 'tool', ts, label, detail };
          push(rec.event);
        }
      }
    }
  }
}

// Render one Markdown file per day (London time is UTC in December).
const byDay = new Map();
for (const e of events) {
  const day = (e.ts || '').slice(0, 10) || 'undated';
  if (!byDay.has(day)) byDay.set(day, []);
  byDay.get(day).push(e);
}
const fmtDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const hhmm = (ts) => (ts || '').slice(11, 16);
const quote = (t) => t.split('\n').map((l) => '> ' + l).join('\n');

fs.mkdirSync(outDir, { recursive: true });
const index = [];
for (const [day, list] of byDay) {
  const out = [`# Session log: ${fmtDay(day)}`, '', 'Times are London time. Tool outputs are left out; each reply lists its tool calls in one line each.', ''];
  let pendingTools = [];
  let lastSpeaker = '';
  const flush = () => {
    if (!pendingTools.length) return;
    out.push(`<details><summary>${pendingTools.length} tool call${pendingTools.length > 1 ? 's' : ''}</summary>`, '');
    for (const t of pendingTools) out.push(`- ${t.label}${t.detail ? ': ' + t.detail.replace(/\|/g, '\\|') : ''}${t.error ? ' (failed)' : ''}`);
    out.push('', '</details>', '');
    pendingTools = [];
  };
  let prompts = 0, calls = 0;
  for (const e of list) {
    if (e.kind === 'tool') { pendingTools.push(e); calls++; continue; }
    flush();
    if (e.kind === 'prompt') {
      prompts++;
      out.push('---', '', `**Davood** · ${hhmm(e.ts)}`, '', quote(e.text), '');
      lastSpeaker = 'user';
    } else if (e.kind === 'reply') {
      if (lastSpeaker !== 'claude') out.push(`**Claude** · ${hhmm(e.ts)}`, '');
      out.push(e.text, '');
      lastSpeaker = 'claude';
    } else if (e.kind === 'question') {
      out.push('**Claude asked:**', '', quote(e.text), '');
      lastSpeaker = 'claude-q';
    } else if (e.kind === 'answer') {
      out.push('**Answer:**', '', quote(e.text), '');
      lastSpeaker = 'user';
    } else if (e.kind === 'plan') {
      out.push('<details><summary>Plan proposed by Claude</summary>', '', e.text, '', '</details>', '');
      lastSpeaker = 'claude-plan';
    } else if (e.kind === 'note') {
      out.push(`_${e.text}_`, '');
    }
  }
  flush();
  const file = `${day}.md`;
  fs.writeFileSync(path.join(outDir, file), out.join('\n'));
  index.push({ day, file, prompts, calls, bytes: Buffer.byteLength(out.join('\n')) });
}

const readme = [
  '# Session log',
  '',
  'This folder holds the log of the Claude Code session that built Fitloom, one file per day. Times are London time.',
  '',
  '| Day | Prompts | Tool calls |',
  '|---|---:|---:|',
  ...index.map((d) => `| [${fmtDay(d.day)}](${d.file}) | ${d.prompts} | ${d.calls} |`),
  `| **Total** | **${index.reduce((s, d) => s + d.prompts, 0)}** | **${index.reduce((s, d) => s + d.calls, 0)}** |`,
  '',
  '## How the log was cleaned',
  '',
  '- `tools/export-session-log.mjs` made these files from the raw session file.',
  '- The log keeps my prompts, Claude\'s replies, the plans Claude proposed, and Claude\'s questions with my answers.',
  '- Each reply lists its tool calls, one line each. Tool outputs, images and Claude\'s internal reasoning are left out.',
  '- Keys, tokens, email addresses, phone numbers and card endings are removed.',
  '- A prompt that gives a login shows as "(login details removed)".',
  '- Lines about my other work show as "[line removed: not part of this project]".',
  '',
  'The prompts that shaped the product are in [docs/PROMPTS.md](../PROMPTS.md).',
  '',
];
fs.writeFileSync(path.join(outDir, 'README.md'), readme.join('\n'));
console.log(JSON.stringify(index));
