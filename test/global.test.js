'use strict';

// The global (user-level) install: paths per harness, the manifest location, uninstall, and the
// rule that a global hook steps aside in a repository with its own install.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { install, uninstall } = require('../src/install');

const exists = (...parts) => fs.existsSync(path.join(...parts));
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');
const tempDir = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `ai-${name}-`));

function runHook(script, args, payload, { caller, cwd }) {
  const env = { ...process.env };
  for (const key of ['CLAUDE_PROJECT_DIR', 'COPILOT_PROJECT_DIR', 'COPILOT_HOOK_DIR', 'COPILOT_HOOK_DEPTH']) delete env[key];
  if (caller === 'claude') env.CLAUDE_PROJECT_DIR = cwd;
  // The variables Copilot CLI 1.0.123 really sets for a hook, CLAUDE_PROJECT_DIR included.
  if (caller === 'copilot') Object.assign(env, { CLAUDE_PROJECT_DIR: cwd, COPILOT_PROJECT_DIR: cwd, COPILOT_HOOK_DEPTH: '1' });
  const result = spawnSync(process.execPath, [script, ...args], { input: JSON.stringify(payload), env, cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : null;
}

const FORCE_PUSH = (cwd) => ({ tool_name: 'Bash', tool_input: { command: 'git push --force' }, toolName: 'bash', toolArgs: { command: 'git push --force' }, cwd });
const denied = (out) => Boolean(out && (out.permissionDecision === 'deny' || out.hookSpecificOutput?.permissionDecision === 'deny'));

test('global install writes each harness to its user-level folder', () => {
  const home = tempDir('home');
  const report = install({ global: true, targetDir: home, harnesses: ['claude', 'copilot', 'codex', 'cursor', 'gemini'] });

  assert.match(report.selection.note, /global install/);
  assert.ok(exists(home, '.claude/skills/plan-before-build/SKILL.md'));
  assert.ok(exists(home, '.claude/agents/researcher.md'));
  assert.ok(exists(home, '.claude/commands/plan.md'));
  assert.match(read(home, '.claude/CLAUDE.md'), /bikram-ai-skills:begin/);
  assert.match(read(home, '.copilot/copilot-instructions.md'), /bikram-ai-skills:begin/);
  assert.ok(exists(home, '.copilot/instructions/typescript.instructions.md'));
  assert.ok(exists(home, '.copilot/skills/verify-before-done/SKILL.md'));
  assert.ok(exists(home, '.copilot/agents/researcher.agent.md'));
  assert.ok(exists(home, '.agents/skills/plan-before-build/SKILL.md'));
  assert.match(read(home, '.codex/AGENTS.md'), /bikram-ai-skills:begin/);
  assert.match(read(home, '.gemini/GEMINI.md'), /bikram-ai-skills:begin/);

  // Nothing repository-shaped in the home folder.
  for (const repoPath of ['.github', 'CLAUDE.md', 'AGENTS.md', 'GEMINI.md', '.cursor', '.ai-skills.json']) {
    assert.ok(!exists(home, repoPath), `${repoPath} should not be written by a global install`);
  }
  assert.ok(exists(home, '.ai-skills/manifest.json'));
  assert.equal(JSON.parse(read(home, '.ai-skills/manifest.json')).scope, 'global');
  assert.ok(report.unsupported.some((note) => /Cursor/.test(note) && /user-level/.test(note)));
  assert.ok(report.unsupported.some((note) => /GitHub Copilot: no prompts/.test(note)));
});

test('global hooks run the script by absolute path', () => {
  const home = tempDir('home');
  install({ global: true, targetDir: home, harnesses: ['claude', 'copilot'] });
  const script = `${home.replace(/\\/g, '/')}/.ai-skills/hooks/hook.cjs`;

  const claude = JSON.parse(read(home, '.claude/settings.json'));
  assert.equal(claude.hooks.PreToolUse[0].hooks[0].command, `node "${script}" pre-tool-use --via claude --global`);
  const copilot = JSON.parse(read(home, '.copilot/hooks/bikram-ai-skills.json'));
  assert.equal(copilot.hooks.preToolUse[0].command, `node "${script}" pre-tool-use --via copilot --global`);
});

test('global uninstall removes everything and keeps other user settings', () => {
  const home = tempDir('home');
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(home, '.claude/settings.json'), JSON.stringify({ model: 'opus' }));
  install({ global: true, targetDir: home, harnesses: ['claude', 'copilot', 'codex', 'gemini'] });

  const report = uninstall({ global: true, targetDir: home });
  assert.ok(report.removed.length > 10);
  assert.deepEqual(JSON.parse(read(home, '.claude/settings.json')), { model: 'opus' });
  assert.deepEqual(fs.readdirSync(home), ['.claude']);
  assert.deepEqual(fs.readdirSync(path.join(home, '.claude')), ['settings.json']);
});

test('update --global keeps the saved choices', () => {
  const home = tempDir('home');
  install({ global: true, targetDir: home, harnesses: ['gemini'], packs: ['rust'] });
  const report = install({ global: true, targetDir: home });
  assert.deepEqual(report.harnesses, ['gemini']);
  assert.ok(report.selection.packs.includes('rust'));
  assert.ok(!report.selection.packs.includes('dotnet'));
});

test('a global hook acts outside an installed repository and steps aside inside one', () => {
  const home = tempDir('home');
  install({ global: true, targetDir: home, harnesses: ['claude', 'copilot'] });
  const globalHook = path.join(home, '.ai-skills/hooks/hook.cjs');
  const asGlobal = (via, caller, cwd) => runHook(globalHook, ['pre-tool-use', '--via', via, '--global'], FORCE_PUSH(cwd), { caller, cwd });

  // A repository with no install of its own: the global hooks guard it.
  const plain = tempDir('repo');
  fs.mkdirSync(path.join(plain, '.git'));
  assert.ok(denied(asGlobal('claude', 'claude', plain)), 'Claude Code, global config');
  assert.ok(denied(asGlobal('copilot', 'copilot', plain)), 'Copilot, global config');
  // Outside any repository (the home folder itself) too.
  assert.ok(denied(asGlobal('claude', 'claude', home)));

  // A repository with its own install: the repository copy acts, the global copy stays quiet.
  const repo = tempDir('repo');
  fs.mkdirSync(path.join(repo, '.git'));
  install({ targetDir: repo, harnesses: ['claude', 'copilot'], packs: [] });
  assert.equal(asGlobal('claude', 'claude', repo), null);
  assert.equal(asGlobal('copilot', 'copilot', repo), null);
  const repoHook = path.join(repo, '.ai-skills/hooks/hook.cjs');
  assert.ok(denied(runHook(repoHook, ['pre-tool-use', '--via', 'copilot'], FORCE_PUSH(repo), { caller: 'copilot', cwd: repo })));
  assert.ok(denied(runHook(repoHook, ['pre-tool-use', '--via', 'claude'], FORCE_PUSH(repo), { caller: 'claude', cwd: repo })));
});

test('Copilot in a repository with only the Claude install: the repository copy acts once', () => {
  const home = tempDir('home');
  install({ global: true, targetDir: home, harnesses: ['copilot'] });
  const repo = tempDir('repo');
  fs.mkdirSync(path.join(repo, '.git'));
  install({ targetDir: repo, harnesses: ['claude'], packs: [] });

  const globalOut = runHook(path.join(home, '.ai-skills/hooks/hook.cjs'), ['pre-tool-use', '--via', 'copilot', '--global'], FORCE_PUSH(repo), { caller: 'copilot', cwd: repo });
  const repoOut = runHook(path.join(repo, '.ai-skills/hooks/hook.cjs'), ['pre-tool-use', '--via', 'claude'], FORCE_PUSH(repo), { caller: 'copilot', cwd: repo });
  assert.equal(globalOut, null);
  assert.ok(denied(repoOut));
  assert.equal(repoOut.permissionDecision, 'deny', 'Copilot reads the top-level key');
});

test('global Codex hooks use the absolute path and step aside for a repository Codex install', () => {
  const home = tempDir('home');
  install({ global: true, targetDir: home, harnesses: ['codex'] });
  const script = `${home.replace(/\\/g, '/')}/.ai-skills/hooks/hook.cjs`;
  const config = JSON.parse(read(home, '.codex/hooks.json'));
  const handler = config.hooks.PreToolUse[0].hooks[0];
  assert.equal(handler.command, `node "${script}" pre-tool-use --via codex --global`);
  assert.equal(handler.commandWindows, handler.command);

  const globalHook = path.join(home, '.ai-skills/hooks/hook.cjs');
  const asGlobal = (cwd) => runHook(globalHook, ['pre-tool-use', '--via', 'codex', '--global'], FORCE_PUSH(cwd), { cwd });
  const plain = tempDir('repo');
  fs.mkdirSync(path.join(plain, '.git'));
  assert.ok(denied(asGlobal(plain)));

  const repo = tempDir('repo');
  fs.mkdirSync(path.join(repo, '.git'));
  install({ targetDir: repo, harnesses: ['codex'], packs: [] });
  assert.equal(asGlobal(repo), null);
  // A repository with only Claude Code hooks does not silence the global Codex hook.
  const claudeOnly = tempDir('repo');
  fs.mkdirSync(path.join(claudeOnly, '.git'));
  install({ targetDir: claudeOnly, harnesses: ['claude'], packs: [] });
  assert.ok(denied(asGlobal(claudeOnly)));
});
