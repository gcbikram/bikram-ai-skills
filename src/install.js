'use strict';

// The installer. Two entry points, install() and uninstall(). Both are safe to run many times:
// they converge the target repository on the selected content and never overwrite a file or
// block that the user has edited since the last install, unless force is set.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { loadLibrary, detectPacks } = require('./content');
const { HARNESSES, DEFAULT_HARNESSES, HOOK_DIR } = require('./harnesses');
const { version: VERSION, name: PACKAGE_NAME } = require('../package.json');

const MANIFEST_FILE = '.ai-skills.json';
// A global install keeps its manifest inside ~/.ai-skills, so the home folder never looks like a
// repository root to the hook (which looks for .ai-skills.json).
const GLOBAL_MANIFEST_FILE = '.ai-skills/manifest.json';
const BLOCK_BEGIN = `<!-- ${PACKAGE_NAME}:begin`;
const BLOCK_END = `<!-- ${PACKAGE_NAME}:end -->`;
const BLOCK_RE = new RegExp(`${escapeRe(BLOCK_BEGIN)}[^\\n]*-->\\n([\\s\\S]*?)\\n?${escapeRe(BLOCK_END)}\\n?`);

/**
 * Installs or updates the library in targetDir.
 *
 * @param {object} options
 * @param {string} [options.targetDir] Repository root to install into. With global: the home folder (default os.homedir()).
 * @param {boolean} [options.global]   Install at user level for every repository, not into one repository.
 * @param {string[]} [options.harnesses] Harness keys. Default: the saved choice, else claude, copilot, codex.
 * @param {string[]} [options.packs]   Packs to install in addition to core. Default: the saved choice, else detect.
 * @param {boolean} [options.all]      Install every pack.
 * @param {boolean} [options.hooks]    Install the guard, session-start and stop hooks. Default: the saved choice, else true.
 * @param {boolean} [options.dryRun]   Report what would change and write nothing.
 * @param {boolean} [options.force]    Overwrite files and blocks the user has edited.
 * @returns {object} A report: selection, plus written, unchanged, skipped, removed, seeded paths.
 */
function install(options) {
  const { global, targetDir, manifestFile } = resolveTarget(options);
  const lib = loadLibrary();
  const manifest = readManifest(targetDir, manifestFile);

  const harnesses = resolveHarnesses(options.harnesses ?? manifest?.harnesses);
  const selection = resolveSelection(lib.catalog, targetDir, options, manifest?.selection, global);
  const hooks = options.hooks ?? manifest?.hooks ?? true;
  const content = { ...selectContent(lib, selection.packs, hooks), global, home: targetDir };
  const outputs = dedupe(harnesses.flatMap((key) => HARNESSES[key].outputs(content)));

  const report = newReport({ global, targetDir, harnesses, selection, hooks, unsupported: unsupportedNotes(harnesses, global) });
  const next = { files: {}, blocks: {}, settings: {} };
  const io = fileOps(targetDir, options.dryRun, report);

  for (const output of outputs) {
    if (output.kind === 'seed') io.seed(output);
    else if (output.kind === 'file') io.file(output, manifest?.files?.[output.path], options.force, next);
    else if (output.kind === 'settings') io.settings(output, manifest?.settings?.[output.path], next);
    else io.block(output, manifest?.blocks?.[output.path], options.force, next);
  }

  for (const [file, hash] of Object.entries(manifest?.files ?? {})) {
    if (!(file in next.files)) io.removeFile(file, hash, options.force, next);
  }
  for (const [file, entry] of Object.entries(manifest?.blocks ?? {})) {
    if (!(file in next.blocks)) io.removeBlock(file, entry, options.force, next);
  }
  for (const [file, entry] of Object.entries(manifest?.settings ?? {})) {
    if (!(file in next.settings)) io.removeSettings(file, entry, next);
  }

  if (!options.dryRun) {
    writeManifest(targetDir, manifestFile, {
      tool: PACKAGE_NAME,
      version: VERSION,
      scope: global ? 'global' : 'repository',
      harnesses,
      selection: { mode: selection.mode, packs: selection.requested },
      hooks,
      files: sortKeys(next.files),
      blocks: sortKeys(next.blocks),
      settings: sortKeys(next.settings),
    });
  }
  return report;
}

/** Removes everything a previous install wrote, except edited files and project memory. */
function uninstall(options) {
  const { global, targetDir, manifestFile } = resolveTarget(options);
  const manifest = readManifest(targetDir, manifestFile);
  const report = newReport({ global, targetDir });
  if (!manifest) {
    report.skipped.push({ path: manifestFile, reason: 'not found, nothing to uninstall' });
    return report;
  }

  const kept = { files: {}, blocks: {}, settings: {} };
  const io = fileOps(targetDir, options.dryRun, report);
  for (const [file, hash] of Object.entries(manifest.files ?? {})) io.removeFile(file, hash, options.force, kept);
  for (const [file, entry] of Object.entries(manifest.blocks ?? {})) io.removeBlock(file, entry, options.force, kept);
  for (const [file, entry] of Object.entries(manifest.settings ?? {})) io.removeSettings(file, entry, kept);

  if (!options.dryRun) {
    const nothingKept = [kept.files, kept.blocks, kept.settings].every((group) => !Object.keys(group).length);
    if (nothingKept) {
      fs.rmSync(path.join(targetDir, manifestFile), { force: true });
      pruneEmptyDirs(path.dirname(path.join(targetDir, manifestFile)), targetDir);
    } else writeManifest(targetDir, manifestFile, { ...manifest, ...kept });
  }
  return report;
}

/** What the library offers and what this repository would get by default. */
function describe(options) {
  const { global, targetDir, manifestFile } = resolveTarget(options);
  const lib = loadLibrary();
  const manifest = readManifest(targetDir, manifestFile);
  return {
    harnesses: Object.entries(HARNESSES).map(([key, h]) => ({ key, label: h.label, default: DEFAULT_HARNESSES.includes(key) })),
    packs: Object.entries(lib.catalog.packs).map(([key, p]) => ({ key, description: p.description, skills: p.skills, rules: p.rules })),
    agents: lib.agents.map((a) => a.name),
    prompts: lib.prompts.map((p) => p.name),
    global,
    detected: global ? [] : detectPacks(lib.catalog, targetDir),
    installed: manifest ? { harnesses: manifest.harnesses, selection: manifest.selection, hooks: manifest.hooks, version: manifest.version } : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Selection

function resolveTarget(options) {
  const global = Boolean(options.global);
  const targetDir = path.resolve(options.targetDir ?? (global ? os.homedir() : process.cwd()));
  return { global, targetDir, manifestFile: global ? GLOBAL_MANIFEST_FILE : MANIFEST_FILE };
}

function resolveHarnesses(requested) {
  const keys = requested?.length ? requested : DEFAULT_HARNESSES;
  const unknown = keys.filter((key) => !HARNESSES[key]);
  if (unknown.length) {
    throw new UsageError(`Unknown harness: ${unknown.join(', ')}. Choose from: ${Object.keys(HARNESSES).join(', ')}.`);
  }
  return [...new Set(keys)];
}

function resolveSelection(catalog, targetDir, options, saved, global) {
  const all = Object.keys(catalog.packs);
  const core = all.filter((key) => catalog.packs[key].always);

  let mode;
  let requested = [];
  if (options.all) mode = 'all';
  else if (options.packs?.length) [mode, requested] = ['packs', options.packs];
  else if (saved) [mode, requested] = [saved.mode, saved.packs ?? []];
  else mode = 'auto';

  const unknown = requested.filter((key) => !catalog.packs[key]);
  if (unknown.length) throw new UsageError(`Unknown pack: ${unknown.join(', ')}. Choose from: ${all.join(', ')}.`);

  let packs;
  let note;
  if (mode === 'all') packs = all;
  else if (mode === 'packs') packs = [...core, ...requested];
  else if (global) {
    // There is no repository to scan, so a global install takes every pack unless told otherwise.
    packs = all;
    note = 'global install: every pack, choose with --packs';
  } else {
    const detected = detectPacks(catalog, targetDir);
    packs = detected.length ? [...core, ...detected] : all;
    note = detected.length ? `detected: ${detected.join(', ')}` : 'no stack detected, so every pack is installed';
  }
  return { mode, requested, packs: [...new Set(packs)], note };
}

function selectContent(lib, packs, hooks) {
  const wanted = (field) => new Set(packs.flatMap((key) => lib.catalog.packs[key][field]));
  const pick = (items, names, kind) => {
    const missing = [...names].filter((name) => !items.some((item) => item.name === name));
    if (missing.length) throw new Error(`catalog.json names a ${kind} that does not exist: ${missing.join(', ')}`);
    return items.filter((item) => names.has(item.name));
  };
  return {
    lib,
    skills: pick(lib.skills, wanted('skills'), 'skill'),
    rules: pick(lib.rules, wanted('rules'), 'rule'),
    prompts: lib.prompts,
    agents: lib.agents,
    hooks: hooks ? lib.hooks : [],
  };
}

function unsupportedNotes(harnesses, global) {
  const level = global ? 'user-level' : 'repo-level';
  return harnesses
    .map((key) => [HARNESSES[key].label, HARNESSES[key].unsupported(global)])
    .filter(([, missing]) => missing.length)
    .map(([label, missing]) => `${label}: no ${missing.join(', ')} (no matching ${level} surface)`);
}

function dedupe(outputs) {
  const byPath = new Map();
  for (const output of outputs) {
    const existing = byPath.get(output.path);
    if (existing && (existing.kind !== output.kind || JSON.stringify(existing.content) !== JSON.stringify(output.content))) {
      throw new Error(`Two harnesses produce different content for ${output.path}`);
    }
    byPath.set(output.path, output);
  }
  return [...byPath.values()];
}

// ---------------------------------------------------------------------------------------------
// File operations. Every write goes through here so dry runs and reports stay correct.

function fileOps(targetDir, dryRun, report) {
  const abs = (rel) => path.join(targetDir, rel);
  const read = (rel) => (fs.existsSync(abs(rel)) ? normalize(fs.readFileSync(abs(rel), 'utf8')) : null);
  const write = (rel, text) => {
    if (dryRun) return;
    fs.mkdirSync(path.dirname(abs(rel)), { recursive: true });
    fs.writeFileSync(abs(rel), text);
  };
  // null: no file. undefined: not valid JSON.
  const readJson = (rel) => {
    const text = read(rel);
    if (text === null) return null;
    try {
      const value = text.trim() ? JSON.parse(text) : {};
      return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
    } catch {
      return undefined;
    }
  };
  const remove = (rel) => {
    if (dryRun) return;
    fs.rmSync(abs(rel), { force: true });
    pruneEmptyDirs(path.dirname(abs(rel)), targetDir);
  };

  return {
    seed({ path: rel, content }) {
      if (read(rel) !== null) return;
      write(rel, content);
      report.seeded.push(rel);
    },

    file({ path: rel, content }, savedHash, force, next) {
      const current = read(rel);
      const desired = normalize(content);
      if (current === desired) {
        report.unchanged.push(rel);
        next.files[rel] = hash(desired);
        return;
      }
      const ours = current === null || (savedHash && hash(current) === savedHash);
      if (!ours && !force) {
        report.skipped.push({ path: rel, reason: savedHash ? 'edited since install' : 'exists and is not managed' });
        if (savedHash) next.files[rel] = savedHash;
        return;
      }
      write(rel, desired);
      report.written.push(rel);
      next.files[rel] = hash(desired);
    },

    block({ path: rel, content }, saved, force, next) {
      const current = read(rel);
      const desired = normalize(content).trim();
      const match = current === null ? null : BLOCK_RE.exec(current);
      const createdFile = saved ? saved.createdFile : current === null;

      if (match && match[1].trim() === desired) {
        report.unchanged.push(rel);
        next.blocks[rel] = { hash: hash(desired), createdFile };
        return;
      }
      if (match && !force && (!saved || hash(match[1].trim()) !== saved.hash)) {
        report.skipped.push({ path: rel, reason: 'managed block edited since install' });
        if (saved) next.blocks[rel] = saved;
        return;
      }
      const block = renderBlock(desired);
      const updated = match
        ? current.replace(BLOCK_RE, block)
        : current === null || !current.trim() ? block : `${current.replace(/\n*$/, '')}\n\n${block}`;
      write(rel, updated);
      report.written.push(rel);
      next.blocks[rel] = { hash: hash(desired), createdFile };
    },

    removeFile(rel, savedHash, force, kept) {
      const current = read(rel);
      if (current === null) return;
      if (hash(current) !== savedHash && !force) {
        report.skipped.push({ path: rel, reason: 'edited since install, kept' });
        kept.files[rel] = savedHash;
        return;
      }
      remove(rel);
      report.removed.push(rel);
    },

    settings({ path: rel, content }, saved, next) {
      const current = readJson(rel);
      if (current === undefined) {
        report.skipped.push({ path: rel, reason: 'not valid JSON, hooks not added' });
        if (saved) next.settings[rel] = saved;
        return;
      }
      const createdFile = saved ? saved.createdFile : current === null;
      next.settings[rel] = { createdFile };
      const merged = mergeHooks(current ?? {}, content);
      if (current && JSON.stringify(current) === JSON.stringify(merged)) {
        report.unchanged.push(rel);
        return;
      }
      write(rel, `${JSON.stringify(merged, null, 2)}\n`);
      report.written.push(rel);
    },

    removeSettings(rel, saved, kept) {
      const current = readJson(rel);
      if (current === null) return;
      if (current === undefined) {
        report.skipped.push({ path: rel, reason: 'not valid JSON, hook entries kept' });
        kept.settings[rel] = saved;
        return;
      }
      const rest = mergeHooks(current, {});
      if (JSON.stringify(rest) === JSON.stringify(current)) return;
      if (!Object.keys(rest).length && saved.createdFile) remove(rel);
      else write(rel, `${JSON.stringify(rest, null, 2)}\n`);
      report.removed.push(`${rel} (hook entries)`);
    },

    removeBlock(rel, saved, force, kept) {
      const current = read(rel);
      const match = current === null ? null : BLOCK_RE.exec(current);
      if (!match) return;
      if (hash(match[1].trim()) !== saved.hash && !force) {
        report.skipped.push({ path: rel, reason: 'managed block edited since install, kept' });
        kept.blocks[rel] = saved;
        return;
      }
      const rest = current.replace(BLOCK_RE, '').replace(/\n{3,}/g, '\n\n').trim();
      if (!rest && saved.createdFile) remove(rel);
      else write(rel, `${rest}\n`);
      report.removed.push(rel);
    },
  };
}

/**
 * Replaces this tool's hook entries in a Claude Code settings object and keeps every other entry.
 * An entry is ours when one of its commands runs a script in HOOK_DIR.
 */
function mergeHooks(settings, ours) {
  const isOurs = (group) => (group?.hooks ?? []).some((h) => String(h?.command ?? '').includes(`${HOOK_DIR}/`));
  const existing = settings.hooks && typeof settings.hooks === 'object' ? settings.hooks : {};
  const hooks = {};
  for (const event of new Set([...Object.keys(existing), ...Object.keys(ours)])) {
    const list = [...(Array.isArray(existing[event]) ? existing[event].filter((g) => !isOurs(g)) : []), ...(ours[event] ?? [])];
    if (list.length) hooks[event] = list;
  }
  const result = { ...settings };
  if (Object.keys(hooks).length) result.hooks = hooks;
  else delete result.hooks;
  return result;
}

function renderBlock(content) {
  return `${BLOCK_BEGIN} managed by ${PACKAGE_NAME}; edit the library, then run "npx ${PACKAGE_NAME} update" -->\n${content}\n${BLOCK_END}\n`;
}

function pruneEmptyDirs(dir, stopAt) {
  let current = dir;
  while (current.startsWith(stopAt) && current !== stopAt) {
    if (fs.readdirSync(current).length) return;
    fs.rmdirSync(current);
    current = path.dirname(current);
  }
}

// ---------------------------------------------------------------------------------------------
// Manifest and helpers

function readManifest(targetDir, manifestFile) {
  const file = path.join(targetDir, manifestFile);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function writeManifest(targetDir, manifestFile, manifest) {
  const file = path.join(targetDir, manifestFile);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

function newReport(extra) {
  return { ...extra, written: [], unchanged: [], skipped: [], removed: [], seeded: [] };
}

function normalize(text) {
  return text.replace(/\r\n/g, '\n');
}

function hash(text) {
  return crypto.createHash('sha256').update(normalize(text)).digest('hex').slice(0, 16);
}

function sortKeys(object) {
  return Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));
}

function escapeRe(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

class UsageError extends Error {}

module.exports = { install, uninstall, describe, UsageError, MANIFEST_FILE, GLOBAL_MANIFEST_FILE };
