'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { install, uninstall, MANIFEST_FILE } = require('../src/install');

function tempRepo(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-skills-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const exists = (dir, rel) => fs.existsSync(path.join(dir, rel));
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8');

test('detects stacks and installs only core plus detected packs', () => {
  const dir = tempRepo({ 'src/App/App.csproj': '<Project />', 'infra/main.tf': '' });
  const report = install({ targetDir: dir });

  assert.deepEqual(report.selection.packs.sort(), ['core', 'dotnet', 'terraform-azure']);
  assert.ok(exists(dir, '.claude/skills/dotnet-standards/SKILL.md'));
  assert.ok(exists(dir, '.claude/skills/software-design-standards/SKILL.md'));
  assert.ok(!exists(dir, '.claude/skills/rust-standards/SKILL.md'));
  assert.ok(exists(dir, '.github/instructions/dotnet.instructions.md'));
  assert.ok(!exists(dir, '.github/instructions/rust.instructions.md'));
  assert.ok(exists(dir, '.agents/skills/terraform-azure-standards/SKILL.md'));
  assert.ok(exists(dir, '.claude/agents/design-reviewer.md'));
  assert.ok(exists(dir, '.github/agents/design-reviewer.agent.md'));
  assert.ok(exists(dir, '.claude/commands/verify.md'));
  assert.ok(exists(dir, '.github/RepoMemory/PROJECTMEMORY.MD'));
  assert.ok(exists(dir, MANIFEST_FILE));
});

test('an empty repository gets every pack', () => {
  const dir = tempRepo();
  const report = install({ targetDir: dir, harnesses: ['claude'] });
  assert.match(report.selection.note, /every pack/);
  assert.ok(exists(dir, '.claude/skills/rust-standards/SKILL.md'));
  assert.ok(!exists(dir, '.github/instructions'));
});

test('copilot agents keep only name and description; claude agents keep tools', () => {
  const dir = tempRepo();
  install({ targetDir: dir, harnesses: ['claude', 'copilot'] });
  assert.doesNotMatch(read(dir, '.github/agents/verifier.agent.md'), /^tools:/m);
  assert.match(read(dir, '.claude/agents/verifier.md'), /^tools: Read, Grep, Glob, Bash$/m);
});

test('copilot instructions list only installed rule files', () => {
  const dir = tempRepo({ 'Cargo.toml': '' });
  install({ targetDir: dir, harnesses: ['copilot'] });
  const text = read(dir, '.github/copilot-instructions.md');
  assert.match(text, /`rust\.instructions\.md`/);
  assert.doesNotMatch(text, /`dotnet\.instructions\.md`/);
});

test('second run changes nothing', () => {
  const dir = tempRepo();
  install({ targetDir: dir });
  const again = install({ targetDir: dir });
  assert.equal(again.written.length, 0);
  assert.equal(again.skipped.length, 0);
});

test('keeps user content around the managed block and never overwrites unmanaged files', () => {
  const dir = tempRepo({
    'CLAUDE.md': '# My project\n\nMy own notes.\n',
    '.claude/skills/rust-standards/SKILL.md': 'my own rust skill\n',
  });
  const report = install({ targetDir: dir, harnesses: ['claude'], all: true });
  const claudeMd = read(dir, 'CLAUDE.md');
  assert.match(claudeMd, /^# My project\n\nMy own notes\.\n\n<!-- bikram-ai-skills:begin/);
  assert.equal(read(dir, '.claude/skills/rust-standards/SKILL.md'), 'my own rust skill\n');
  assert.ok(report.skipped.some((s) => s.path === '.claude/skills/rust-standards/SKILL.md'));
});

test('edited files survive update and uninstall unless forced', () => {
  const dir = tempRepo();
  install({ targetDir: dir, harnesses: ['claude'] });
  const skill = '.claude/skills/verify-before-done/SKILL.md';
  fs.appendFileSync(path.join(dir, skill), '\nlocal change\n');

  const update = install({ targetDir: dir });
  assert.ok(update.skipped.some((s) => s.path === skill));
  assert.match(read(dir, skill), /local change/);

  uninstall({ targetDir: dir });
  assert.ok(exists(dir, skill));
  assert.ok(!exists(dir, '.claude/agents/verifier.md'));
  assert.ok(!exists(dir, 'CLAUDE.md'));
  assert.ok(exists(dir, '.github/RepoMemory/PROJECTMEMORY.MD'), 'project memory is never removed');
});

test('narrowing the selection removes files that are no longer selected', () => {
  const dir = tempRepo();
  install({ targetDir: dir, harnesses: ['claude'], all: true });
  const report = install({ targetDir: dir, packs: ['python'] });
  assert.ok(report.removed.includes('.claude/skills/rust-standards/SKILL.md'));
  assert.ok(exists(dir, '.claude/skills/python-standards/SKILL.md'));
});

test('CRLF checkouts are not treated as edits', () => {
  const dir = tempRepo();
  install({ targetDir: dir, harnesses: ['claude'] });
  const skill = path.join(dir, '.claude/skills/verify-before-done/SKILL.md');
  fs.writeFileSync(skill, fs.readFileSync(skill, 'utf8').replace(/\n/g, '\r\n'));
  const again = install({ targetDir: dir });
  assert.equal(again.skipped.length, 0);
});

test('dry run writes nothing', () => {
  const dir = tempRepo();
  const report = install({ targetDir: dir, dryRun: true });
  assert.ok(report.written.length > 0);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('rejects unknown harness and pack names', () => {
  const dir = tempRepo();
  assert.throws(() => install({ targetDir: dir, harnesses: ['vim'] }), /Unknown harness/);
  assert.throws(() => install({ targetDir: dir, packs: ['cobol'] }), /Unknown pack/);
});
