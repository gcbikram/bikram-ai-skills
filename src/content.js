'use strict';

// Reads the library's own content (skills, rules, prompts, agents, repo-wide instructions)
// and decides which packs a target repository needs. Callers never see source paths.

const fs = require('node:fs');
const path = require('node:path');

const LIBRARY_ROOT = path.resolve(__dirname, '..');
const SOURCES = {
  catalog: path.join(LIBRARY_ROOT, 'catalog.json'),
  skills: path.join(LIBRARY_ROOT, 'claude-skills'),
  agents: path.join(LIBRARY_ROOT, 'agents'),
  hooks: path.join(LIBRARY_ROOT, 'hooks'),
  copilotRoot: path.join(LIBRARY_ROOT, 'copilot', '.github'),
};

// Section of copilot-instructions.md that only makes sense to Copilot (it lists Copilot files).
const COPILOT_ONLY_SECTION = 'How these instructions are organized';

const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'bin', 'obj', 'target', 'dist', 'build', '.next', '.terraform',
  '.venv', 'venv', '__pycache__', '.claude', '.agents', '.cursor', '.codex', '.ai-skills',
]);
const DETECT_MAX_DEPTH = 5;

function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

/** Splits `---` frontmatter into a flat key/value object and the body. */
function parseFrontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!match) return { data: {}, body: text };
  const data = {};
  for (const line of match[1].split('\n')) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    data[kv[1]] = kv[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return { data, body: match[2] };
}

/** Renders a flat object as frontmatter. Values that YAML could misread are quoted. */
function renderFrontmatter(data, body) {
  const lines = Object.entries(data)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}: ${needsQuotes(value) ? JSON.stringify(value) : value}`);
  return `---\n${lines.join('\n')}\n---\n\n${body.replace(/^\n+/, '')}`;
}

function needsQuotes(value) {
  return /^[\s*&!|>'"%@`{[\]#,-]|: | #|^\s|\s$/.test(value);
}

function listDirs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
}

function listFiles(dir, suffix) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith(suffix)).sort();
}

function removeSection(markdown, heading) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => line === `## ${heading}`);
  if (start === -1) return markdown;
  let end = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  if (end === -1) end = lines.length;
  return [...lines.slice(0, start), ...lines.slice(end)].join('\n');
}

/** Loads every piece of content once. The result is plain data for the harness adapters. */
function loadLibrary() {
  const catalog = JSON.parse(readText(SOURCES.catalog));

  const skills = listDirs(SOURCES.skills).map((name) => ({
    name,
    text: readText(path.join(SOURCES.skills, name, 'SKILL.md')),
  }));

  const rules = listFiles(path.join(SOURCES.copilotRoot, 'instructions'), '.instructions.md').map((file) => {
    const text = readText(path.join(SOURCES.copilotRoot, 'instructions', file));
    return { name: file.replace(/\.instructions\.md$/, ''), text, ...parseFrontmatter(text) };
  });

  const prompts = listFiles(path.join(SOURCES.copilotRoot, 'prompts'), '.prompt.md').map((file) => {
    const text = readText(path.join(SOURCES.copilotRoot, 'prompts', file));
    return { name: file.replace(/\.prompt\.md$/, ''), text, ...parseFrontmatter(text) };
  });

  const agents = listFiles(SOURCES.agents, '.md').map((file) => {
    const parsed = parseFrontmatter(readText(path.join(SOURCES.agents, file)));
    return { name: parsed.data.name || file.replace(/\.md$/, ''), ...parsed };
  });

  const hooks = listFiles(SOURCES.hooks, '.cjs').map((file) => ({ name: file, text: readText(path.join(SOURCES.hooks, file)) }));

  const copilotInstructions = readText(path.join(SOURCES.copilotRoot, 'copilot-instructions.md'));
  const portableInstructions = removeSection(copilotInstructions, COPILOT_ONLY_SECTION)
    .replace(/^# Repository Instructions\n+/, '')
    .trim();

  const memorySeed = readText(path.join(SOURCES.copilotRoot, 'RepoMemory', 'PROJECTMEMORY.MD'));

  return { catalog, skills, rules, prompts, agents, hooks, copilotInstructions, portableInstructions, memorySeed };
}

/** Walks the target repo (bounded depth) and returns the names of packs whose markers it finds. */
function detectPacks(catalog, targetDir) {
  const seen = { files: new Set(), extensions: new Set() };
  walk(targetDir, 0, seen);

  return Object.entries(catalog.packs)
    .filter(([, pack]) => pack.detect)
    .filter(([, pack]) => {
      const { files = [], extensions = [], paths = [] } = pack.detect;
      return files.some((f) => seen.files.has(f))
        || extensions.some((e) => seen.extensions.has(e))
        || paths.some((p) => fs.existsSync(path.join(targetDir, p)));
    })
    .map(([name]) => name);
}

function walk(dir, depth, seen) {
  if (depth > DETECT_MAX_DEPTH) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), depth + 1, seen);
    } else {
      seen.files.add(entry.name);
      seen.extensions.add(path.extname(entry.name).toLowerCase());
    }
  }
}

module.exports = { loadLibrary, detectPacks, parseFrontmatter, renderFrontmatter, LIBRARY_ROOT };
