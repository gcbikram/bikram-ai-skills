'use strict';

// One adapter per agent harness. Each adapter turns the selected content into a list of
// outputs: { kind, path, content }. Adding a harness means adding one entry here.
//
// kind 'file'  : a file this tool owns. Updated and removed by the tool.
// kind 'block' : a marked block inside a file the user may also edit (CLAUDE.md, AGENTS.md).
// kind 'seed'  : written once if missing, then left to the user (project memory).
// kind 'settings': hook entries merged into a JSON settings file the user also owns
//                  (.claude/settings.json, .codex/hooks.json). Only entries that run .ai-skills/hooks
//                  are touched.
//
// sel.global is true for a user-level install (--global). Paths are then relative to the home
// folder, there is no project memory, and hook commands use an absolute path.

const { renderFrontmatter } = require('./content');

const MEMORY_PATH = '.github/RepoMemory/PROJECTMEMORY.MD';
const HOOK_DIR = '.ai-skills/hooks';

// The hook events, named per harness. One script (hook.cjs) serves them all.
// Codex uses Claude Code's event names; its shell tool is always called Bash.
const HOOK_EVENTS = [
  { event: 'session-start', claude: 'SessionStart', copilot: 'sessionStart', timeout: 10 },
  { event: 'pre-tool-use', claude: 'PreToolUse', copilot: 'preToolUse', timeout: 10, claudeMatcher: 'Bash|PowerShell', codexMatcher: 'Bash' },
  { event: 'stop', claude: 'Stop', copilot: 'agentStop', timeout: 30 },
];

const HARNESSES = {
  claude: {
    label: 'Claude Code',
    // The same .claude folder in a repository and in the home folder.
    outputs: (sel) => [
      ...skillFiles('.claude/skills', sel),
      ...sel.agents.map((agent) => ({
        kind: 'file',
        path: `.claude/agents/${agent.name}.md`,
        content: renderFrontmatter(
          { name: agent.name, description: agent.data.description, tools: agent.data.tools, model: agent.data.model },
          agent.body,
        ),
      })),
      ...sel.prompts.map((prompt) => ({
        kind: 'file',
        path: `.claude/commands/${prompt.name}.md`,
        content: renderFrontmatter({ description: prompt.data.description }, prompt.body),
      })),
      { kind: 'block', path: sel.global ? '.claude/CLAUDE.md' : 'CLAUDE.md', content: sel.lib.portableInstructions },
      ...(sel.hooks.length ? [...hookScripts(sel), { kind: 'settings', path: '.claude/settings.json', content: claudeHooks(sel) }] : []),
      ...memorySeed(sel),
    ],
    unsupported: () => [],
  },

  copilot: {
    label: 'GitHub Copilot',
    // Repository: .github. User level: ~/.copilot, read by Copilot CLI and the VS Code agent.
    outputs: (sel) => {
      const root = sel.global ? '.copilot' : '.github';
      return [
        { kind: 'block', path: `${root}/copilot-instructions.md`, content: copilotInstructions(sel) },
        ...sel.rules.map((rule) => ({
          kind: 'file',
          path: `${root}/instructions/${rule.name}.instructions.md`,
          content: rule.text,
        })),
        // Prompt files have no user-level folder that Copilot can run.
        ...(sel.global ? [] : sel.prompts.map((prompt) => ({
          kind: 'file',
          path: `.github/prompts/${prompt.name}.prompt.md`,
          content: prompt.text,
        }))),
        // Read by Copilot CLI, the VS Code agent and the Copilot coding agent.
        ...skillFiles(`${root}/skills`, sel),
        // Copilot custom agents accept name and description; tool names differ from Claude's.
        ...sel.agents.map((agent) => ({
          kind: 'file',
          path: `${root}/agents/${agent.name}.agent.md`,
          content: renderFrontmatter({ name: agent.name, description: agent.data.description }, agent.body),
        })),
        // Read by Copilot CLI, the VS Code Copilot agent and (repository only) the cloud agent.
        ...(sel.hooks.length ? [...hookScripts(sel), { kind: 'file', path: `${root}/hooks/bikram-ai-skills.json`, content: copilotHooks(sel) }] : []),
        ...memorySeed(sel),
      ];
    },
    unsupported: (global) => (global ? ['prompts'] : []),
  },

  codex: {
    label: 'OpenAI Codex',
    outputs: (sel) => [
      ...skillFiles('.agents/skills', sel),
      { kind: 'block', path: sel.global ? '.codex/AGENTS.md' : 'AGENTS.md', content: sel.lib.portableInstructions },
      // .codex/hooks.json in the repository, ~/.codex/hooks.json for a global install.
      ...(sel.hooks.length ? [...hookScripts(sel), { kind: 'settings', path: '.codex/hooks.json', content: codexHooks(sel) }] : []),
      ...memorySeed(sel),
    ],
    unsupported: () => ['agents', 'prompts'],
  },

  cursor: {
    label: 'Cursor',
    // Cursor keeps user rules in its settings, not in files, so a global install writes nothing.
    outputs: (sel) => (sel.global ? [] : [
      ...skillFiles('.cursor/skills', sel),
      {
        kind: 'file',
        path: '.cursor/rules/ai-skills-core.mdc',
        content: renderFrontmatter(
          { description: 'Repository-wide rules: reply style, design principles, security', alwaysApply: 'true' },
          sel.lib.portableInstructions + '\n',
        ),
      },
      ...sel.rules.map((rule) => ({
        kind: 'file',
        path: `.cursor/rules/${rule.name}.mdc`,
        content: renderFrontmatter(
          { description: rule.data.description || `${rule.name} rules`, globs: rule.data.applyTo, alwaysApply: 'false' },
          rule.body,
        ),
      })),
      ...memorySeed(sel),
    ]),
    unsupported: (global) => (global ? ['anything (user rules live in Cursor settings, not in files)'] : ['agents', 'prompts', 'hooks']),
  },

  gemini: {
    label: 'Gemini CLI',
    outputs: (sel) => [
      { kind: 'block', path: sel.global ? '.gemini/GEMINI.md' : 'GEMINI.md', content: sel.lib.portableInstructions },
      ...memorySeed(sel),
    ],
    unsupported: () => ['skills', 'agents', 'prompts', 'rules', 'hooks'],
  },
};

const DEFAULT_HARNESSES = ['claude', 'copilot', 'codex'];

function skillFiles(root, sel) {
  return sel.skills.map((skill) => ({ kind: 'file', path: `${root}/${skill.name}/SKILL.md`, content: skill.text }));
}

function hookScripts(sel) {
  return sel.hooks.map((script) => ({ kind: 'file', path: `${HOOK_DIR}/${script.name}`, content: script.text }));
}

/**
 * A repository install runs the script by relative path (hooks run in the repository root). A
 * global install needs an absolute path, with forward slashes and quotes so that bash and
 * PowerShell both accept it.
 */
function hookCommand(sel, event, via) {
  if (!sel.global) return `node ${HOOK_DIR}/hook.cjs ${event} --via ${via}`;
  const script = `${sel.home.replace(/\\/g, '/')}/${HOOK_DIR}/hook.cjs`;
  return `node "${script}" ${event} --via ${via} --global`;
}

/** Hook entries for .claude/settings.json (Claude Code format). Copilot reads this file too. */
function claudeHooks(sel) {
  const hooks = {};
  for (const h of HOOK_EVENTS) {
    const group = { hooks: [{ type: 'command', command: hookCommand(sel, h.event, 'claude'), timeout: h.timeout }] };
    hooks[h.claude] = [h.claudeMatcher ? { matcher: h.claudeMatcher, ...group } : group];
  }
  return hooks;
}

/**
 * Hook entries for .codex/hooks.json (Claude Code's schema). Codex runs a hook in the session's
 * working folder, which may be below the repository root, so a repository install finds the
 * script through git on macOS and Linux. commandWindows runs the relative path, which assumes
 * the session starts in the repository root.
 */
function codexHooks(sel) {
  const hooks = {};
  for (const h of HOOK_EVENTS) {
    const command = sel.global
      ? hookCommand(sel, h.event, 'codex')
      : `node "$(git rev-parse --show-toplevel)/${HOOK_DIR}/hook.cjs" ${h.event} --via codex`;
    const handler = { type: 'command', command, commandWindows: hookCommand(sel, h.event, 'codex'), timeout: h.timeout };
    const group = { hooks: [handler] };
    hooks[h.claude] = [h.codexMatcher ? { matcher: h.codexMatcher, ...group } : group];
  }
  return hooks;
}

/** bikram-ai-skills.json in .github/hooks or ~/.copilot/hooks (Copilot format, version 1). The script filters tools itself. */
function copilotHooks(sel) {
  const hooks = {};
  for (const h of HOOK_EVENTS) {
    hooks[h.copilot] = [{ type: 'command', command: hookCommand(sel, h.event, 'copilot'), timeoutSec: h.timeout }];
  }
  return `${JSON.stringify({ version: 1, hooks }, null, 2)}\n`;
}

/** Project memory belongs to a repository, so a global install seeds none. */
function memorySeed(sel) {
  return sel.global ? [] : [{ kind: 'seed', path: MEMORY_PATH, content: sel.lib.memorySeed }];
}

/** The Copilot repo-wide file, with its file table trimmed to the rules actually installed. */
function copilotInstructions(sel) {
  const installed = new Set(sel.rules.map((rule) => `${rule.name}.instructions.md`));
  return sel.lib.copilotInstructions
    .split('\n')
    .filter((line) => {
      const row = /^\| `([\w-]+\.instructions\.md)` \|/.exec(line);
      return !row || installed.has(row[1]);
    })
    .join('\n')
    .trim();
}

module.exports = { HARNESSES, DEFAULT_HARNESSES, HOOK_DIR };
