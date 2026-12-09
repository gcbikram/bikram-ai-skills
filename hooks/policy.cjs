'use strict';

// The hook decisions, with no I/O. hook.cjs reads the agent's payload and calls these.
// Keep every rule here so the guardrails can be read, tested and changed in one place.

/** Tool names that run a shell command, across Claude Code, Copilot CLI, VS Code and the cloud agent. */
const SHELL_TOOLS = new Set(['bash', 'powershell', 'shell', 'runinterminal', 'executeruninterminal']);

function isShellTool(name) {
  return SHELL_TOOLS.has(String(name ?? '').toLowerCase().replace(/[^a-z]/g, ''));
}

// Each rule looks at one command (program name in lower case, then its arguments).
// 'deny' blocks the call. 'ask' asks the user; the Copilot cloud agent treats 'ask' as 'deny'.
const RULES = [
  {
    decision: 'deny',
    reason: 'Recursive delete of a root, home or whole working folder. Delete the specific paths instead, or ask the user to run it.',
    test: ([cmd, ...args]) => {
      const broad = (arg) => /^(\/|\/\*|~|~\/|~\/\*|\*|\.|\.\/|\.\/\*|\.\.|\.\.\/|\$home|[a-z]:[\\/]?\*?|\\)$/i.test(arg);
      if (cmd === 'rm') {
        const recursive = args.some((a) => /^-[a-z]*r/i.test(a) || a === '--recursive');
        return recursive && args.some((a) => !a.startsWith('-') && broad(a));
      }
      if (['remove-item', 'ri', 'del', 'rd', 'rmdir', 'erase'].includes(cmd)) {
        return args.some((a) => /^-r(ecurse)?$/i.test(a)) && args.some((a) => !a.startsWith('-') && broad(a));
      }
      return false;
    },
  },
  {
    decision: 'deny',
    reason: 'Force push rewrites shared history. Use --force-with-lease on your own branch, and ask the user first.',
    test: ([cmd, sub, ...args]) => cmd === 'git' && sub === 'push' && args.some((a) => a === '--force' || a === '-f' || /^-[a-z]*f[a-z]*$/i.test(a)),
  },
  {
    decision: 'deny',
    reason: 'Skipping git hooks (--no-verify) skips the checks the team relies on. Fix the failing check instead.',
    test: ([cmd, sub, ...args]) => cmd === 'git' && ['commit', 'push', 'merge'].includes(sub) && args.some((a) => a === '--no-verify' || (sub === 'commit' && a === '-n')),
  },
  {
    decision: 'deny',
    reason: 'terraform apply must use a saved plan. Run "terraform plan -out=tfplan", show the plan to the user, then run "terraform apply tfplan".',
    test: ([cmd, sub, ...args]) => isTerraform(cmd) && sub === 'apply' && !args.includes('-destroy') && !args.some((a) => !a.startsWith('-')),
  },
  {
    decision: 'ask',
    reason: 'This destroys infrastructure. The user must confirm it.',
    test: ([cmd, sub, ...args]) => isTerraform(cmd) && (sub === 'destroy' || (sub === 'apply' && args.includes('-destroy'))),
  },
  {
    decision: 'ask',
    reason: 'This discards uncommitted work. The user must confirm it.',
    test: ([cmd, sub, ...args]) =>
      cmd === 'git' &&
      ((sub === 'reset' && args.includes('--hard')) ||
        (sub === 'clean' && args.some((a) => /^-[a-z]*f/i.test(a) || a === '--force')) ||
        (sub === 'checkout' && args.includes('--') && args.includes('.')) ||
        (sub === 'restore' && args.includes('.'))),
  },
  {
    decision: 'ask',
    reason: 'This deletes Azure resources. The user must confirm it.',
    test: ([cmd, sub, verb]) =>
      (cmd === 'az' && ['group', 'resource', 'deployment'].includes(sub) && verb === 'delete') ||
      ['remove-azresourcegroup', 'remove-azresource'].includes(cmd),
  },
];

/** Rules that need the whole command line, not one command. */
const LINE_RULES = [
  {
    decision: 'deny',
    reason: 'Downloading a script and running it directly executes untrusted code. Download it, read it, then ask the user.',
    test: (line) =>
      /\b(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n;]*\|\s*(sudo\s+)?(ba|z|da)?sh\b/i.test(line) ||
      (/\b(iex|invoke-expression)\b/i.test(line) && /\b(iwr|irm|invoke-webrequest|invoke-restmethod|downloadstring)\b/i.test(line)),
  },
];

function isTerraform(cmd) {
  return cmd === 'terraform' || cmd === 'tofu' || cmd === 'terraform.exe';
}

/**
 * Checks one shell command line.
 * @returns {{decision: 'deny'|'ask', reason: string} | null} null when the command may run.
 */
function checkCommand(line) {
  const text = String(line ?? '');
  const hits = [];
  for (const rule of LINE_RULES) if (rule.test(text)) hits.push(rule);
  for (const words of commands(text)) {
    for (const rule of RULES) if (rule.test(words)) hits.push(rule);
  }
  if (!hits.length) return null;
  const worst = hits.find((h) => h.decision === 'deny') ?? hits[0];
  return { decision: worst.decision, reason: worst.reason };
}

/** Splits a command line into commands, each a list of words with the program name in lower case. */
function commands(line, depth = 0) {
  const result = [];
  for (const segment of splitSegments(line)) {
    let words = splitWords(segment);
    while (words.length && (/^\w+=/.test(words[0]) || ['sudo', 'env', 'command', 'time', 'nohup', '&', '.'].includes(words[0]))) {
      words = words.slice(1);
    }
    if (!words.length) continue;
    const cmd = words[0].toLowerCase().replace(/^.*[\\/]/, '').replace(/\.exe$/, '');
    result.push([cmd, ...words.slice(1)]);
    // Look inside "bash -c '...'" and "pwsh -Command '...'".
    const inner = words.findIndex((w) => /^-(c|command)$/i.test(w));
    if (depth < 2 && ['bash', 'sh', 'zsh', 'pwsh', 'powershell', 'cmd'].includes(cmd) && inner > 0 && words[inner + 1]) {
      result.push(...commands(words.slice(inner + 1).join(' '), depth + 1));
    }
  }
  return result;
}

function splitSegments(line) {
  const segments = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ';' || ch === '\n' || ch === '|' || (ch === '&' && line[i + 1] === '&')) {
      if (line[i + 1] === ch) i++;
      segments.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  segments.push(current);
  return segments.map((s) => s.trim()).filter(Boolean);
}

function splitWords(segment) {
  return [...segment.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
}

// ---------------------------------------------------------------------------------------------
// Stop checkpoint

/** Files that do not count towards the size of a change. */
const IGNORED_CHANGES = [/(^|\/)package-lock\.json$/, /\.lock$/, /(^|\/)\.ai-skills/, /^\.github\/RepoMemory\//, /^docs\/plans\//];

const CHECKPOINT_FILES = 3;
const CHECKPOINT_LINES = 80;

/**
 * Decides whether the agent must stop and verify before it finishes.
 * @param {{path: string, added: number, removed: number}[]} changes Uncommitted changes.
 * @returns {string | null} The instruction for the agent, or null.
 */
function checkpoint(changes) {
  const counted = changes.filter((c) => !IGNORED_CHANGES.some((re) => re.test(c.path.replace(/\\/g, '/'))));
  const lines = counted.reduce((sum, c) => sum + c.added + c.removed, 0);
  if (counted.length < CHECKPOINT_FILES && lines < CHECKPOINT_LINES) return null;
  return [
    `Checkpoint before you finish (bikram-ai-skills). This change has ${counted.length} changed files and about ${lines} changed lines.`,
    'Do these steps, then stop:',
    '1. Find the agreed plan (this conversation or docs/plans/). If there is no plan, say so.',
    '2. Run the verify-before-done checks for the changed stacks (build, types, lint, tests).',
    '3. Report each acceptance check as met, not met or not checkable here, with the evidence.',
    'If you already did this for the current change, give the short result and stop.',
  ].join('\n');
}

// ---------------------------------------------------------------------------------------------
// Session start

const MEMORY_LIMIT = 6000;

/**
 * Builds the context the agent receives when a session starts.
 * @param {{memory: string|null, memoryPath: string, plans: string[]}} found
 */
function sessionContext({ memory, memoryPath, plans }) {
  const parts = [
    'Repository rules (bikram-ai-skills): plan a non-trivial change first (/plan) and verify it before you say it is done (/verify).',
    'A guard hook blocks destructive commands. When it blocks one, ask the user. Do not work around it.',
  ];
  if (plans.length) parts.push(`Recent plans: ${plans.join(', ')}`);
  if (memory) {
    const text = memory.length > MEMORY_LIMIT ? `${memory.slice(0, MEMORY_LIMIT)}\n[truncated: read ${memoryPath} for the rest]` : memory;
    parts.push(`Project memory from ${memoryPath}:\n\n${text.trim()}`);
  }
  return parts.join('\n\n');
}

module.exports = { isShellTool, checkCommand, checkpoint, sessionContext, commands };
