#!/usr/bin/env node
'use strict';

// One entry point for every agent hook, for Claude Code, GitHub Copilot (CLI, VS Code and the
// cloud agent) and OpenAI Codex. It reads the agent's JSON payload on stdin, asks policy.cjs what to do,
// and writes the answer in the format of the agent that called it.
//
//   node .ai-skills/hooks/hook.cjs <session-start|pre-tool-use|stop> --via <claude|copilot|codex>
//   node "<home>/.ai-skills/hooks/hook.cjs" <event> --via <claude|copilot|codex> --global
//
// A global (user-level) copy steps aside in a repository that has its own install, so each
// hook acts once per call however many configs the agent reads.
//
// It never fails closed: on an internal error it writes nothing and exits 0, so a bug here
// cannot block the agent. Logs go to stderr; stdout carries only the one JSON answer.
//
// Installed by bikram-ai-skills. Edit the library and run "npx bikram-ai-skills update".

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const policy = require('./policy.cjs');

const MEMORY_PATH = '.github/RepoMemory/PROJECTMEMORY.MD';
const PLANS_DIR = 'docs/plans';
const COPILOT_CONFIG = '.github/hooks/bikram-ai-skills.json';
const GLOBAL_COPILOT_CONFIG = '.copilot/hooks/bikram-ai-skills.json';
const HOOK_SCRIPT = '.ai-skills/hooks/hook.cjs';

function main() {
  const [event] = process.argv.slice(2);
  const via = argValue('--via');
  const global = process.argv.includes('--global');
  const payload = readPayload();
  const root = findRoot(payload.cwd || process.cwd());

  // Copilot sets CLAUDE_PROJECT_DIR as well, so that variable alone does not prove the caller
  // is Claude Code: Copilot's own variables are checked first.
  const copilot = calledByCopilot(process.env);
  if (!shouldAct({ via, global, copilot, root })) return;
  // Codex reads Claude Code's output format.
  const claude = via === 'codex' || (via === 'claude' && !copilot);

  let answer = handlers[event]?.(payload, root);
  // Codex does not support "ask" yet: it marks the hook failed and runs the command. Deny
  // instead, so the agent stops and asks the user.
  if (via === 'codex' && answer?.decision === 'ask') {
    answer = { decision: 'deny', reason: `${answer.reason} Codex cannot ask for approval, so this is blocked: ask the user to run it or approve it.` };
  }
  if (answer) respond(event, answer, claude);
}

const handlers = {
  'session-start'(payload, root) {
    const memory = readIfExists(path.join(root, MEMORY_PATH));
    const plansDir = path.join(root, PLANS_DIR);
    const plans = fs.existsSync(plansDir)
      ? fs.readdirSync(plansDir).filter((f) => f.endsWith('.md')).sort().reverse().slice(0, 3).map((f) => `${PLANS_DIR}/${f}`)
      : [];
    return { context: policy.sessionContext({ memory, memoryPath: MEMORY_PATH, plans }) };
  },

  'pre-tool-use'(payload) {
    const tool = payload.tool_name ?? payload.toolName;
    if (!policy.isShellTool(tool)) return null;
    const input = parseMaybeJson(payload.tool_input ?? payload.toolArgs) ?? {};
    const command = typeof input === 'string' ? input : input.command ?? input.cmd ?? input.commandLine ?? input.script;
    const verdict = policy.checkCommand(command);
    return verdict && { decision: verdict.decision, reason: `Blocked by bikram-ai-skills guard: ${verdict.reason}` };
  },

  stop(payload, root) {
    if (payload.stop_hook_active ?? payload.stopHookActive) return null;
    const changes = gitChanges(root);
    if (!changes) return null;
    const reason = policy.checkpoint(changes.list);
    if (!reason || !firstTimeFor(root, changes.fingerprint)) return null;
    return { block: reason };
  },
};

/** Writes the answer in the caller's format. Copilot reads top-level keys; Claude reads hookSpecificOutput. */
function respond(event, answer, claude) {
  let out;
  if (event === 'session-start') {
    const specific = { hookEventName: 'SessionStart', additionalContext: answer.context };
    out = claude ? { hookSpecificOutput: specific } : { additionalContext: answer.context, hookSpecificOutput: specific };
  } else if (event === 'pre-tool-use') {
    const specific = { hookEventName: 'PreToolUse', permissionDecision: answer.decision, permissionDecisionReason: answer.reason };
    out = claude
      ? { hookSpecificOutput: specific }
      : { permissionDecision: answer.decision, permissionDecisionReason: answer.reason, hookSpecificOutput: specific };
  } else if (event === 'stop') {
    out = { decision: 'block', reason: answer.block };
  }
  if (out) process.stdout.write(JSON.stringify(out));
}

// ---------------------------------------------------------------------------------------------
// Helpers

/**
 * Decides which copy acts when the agent reads several configs. Codex reads only Codex configs,
 * and a repository's .codex/hooks.json wins over ~/.codex/hooks.json. For the others, in order of
 * precedence:
 * repository Copilot config, repository Claude config, global Copilot config, global Claude config.
 * Claude Code reads only Claude configs; Copilot also reads the repository's .claude/settings.json.
 */
function shouldAct({ via, global, copilot, root }) {
  // A global copy lives in <home>/.ai-skills/hooks, two folders below the home folder it serves.
  const home = path.resolve(__dirname, '..', '..');
  const inRepo = path.resolve(root).toLowerCase() !== home.toLowerCase();
  const repoScript = inRepo && fs.existsSync(path.join(root, HOOK_SCRIPT));
  const repoCopilot = fs.existsSync(path.join(root, COPILOT_CONFIG));
  const repoClaude = repoScript && settingsRunUs(path.join(root, '.claude', 'settings.json'));

  if (via === 'codex') return !(global && repoScript && settingsRunUs(path.join(root, '.codex', 'hooks.json')));
  if (!global) return !(via === 'claude' && copilot && repoCopilot);
  if (copilot) {
    if (repoScript && (repoCopilot || repoClaude)) return false;
    return !(via === 'claude' && fs.existsSync(path.join(home, GLOBAL_COPILOT_CONFIG)));
  }
  return !repoClaude;
}

function settingsRunUs(file) {
  const text = readIfExists(file);
  return Boolean(text && text.includes('.ai-skills/hooks/'));
}

/** True when Copilot (CLI, VS Code or the cloud agent) runs the hook, not Claude Code. */
function calledByCopilot(env) {
  if (env.COPILOT_PROJECT_DIR || env.COPILOT_HOOK_DIR || env.COPILOT_HOOK_DEPTH) return true;
  return !env.CLAUDE_PROJECT_DIR;
}

function readPayload() {
  try {
    const text = fs.readFileSync(0, 'utf8');
    return text.trim() ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function parseMaybeJson(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function findRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.git')) || fs.existsSync(path.join(dir, '.ai-skills.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

function readIfExists(file) {
  try {
    return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  } catch {
    return null;
  }
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 32 * 1024 * 1024 });
}

/** Uncommitted changes (tracked and untracked) with line counts, or null outside a git repository. */
function gitChanges(root) {
  let numstat;
  try {
    const hasHead = (() => {
      try {
        git(root, ['rev-parse', '--verify', 'HEAD']);
        return true;
      } catch {
        return false;
      }
    })();
    numstat = git(root, hasHead ? ['diff', 'HEAD', '--numstat'] : ['diff', '--cached', '--numstat']);
  } catch {
    return null;
  }
  const list = numstat
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [added, removed, file] = line.split('\t');
      return { path: file, added: Number(added) || 0, removed: Number(removed) || 0 };
    });
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
  for (const file of untracked) {
    const text = readIfExists(path.join(root, file));
    list.push({ path: file, added: text && text.length < 1_000_000 ? text.split('\n').length : 0, removed: 0 });
  }
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0, 16);
  return { list, fingerprint };
}

/** True the first time a change is seen, so the checkpoint does not repeat for the same diff. */
function firstTimeFor(root, fingerprint) {
  const dir = path.join(os.tmpdir(), 'bikram-ai-skills-hooks');
  const file = path.join(dir, `${crypto.createHash('sha256').update(root).digest('hex').slice(0, 16)}.json`);
  let seen = {};
  try {
    seen = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    // First run for this repository.
  }
  if (seen[fingerprint]) return false;
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  seen = Object.fromEntries(Object.entries(seen).filter(([, time]) => time > weekAgo));
  seen[fingerprint] = Date.now();
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(seen));
  } catch {
    // A read-only temp folder only means the checkpoint may repeat.
  }
  return true;
}

try {
  main();
} catch (error) {
  process.stderr.write(`bikram-ai-skills hook error (ignored): ${error.message}\n`);
}
process.exitCode = 0;
