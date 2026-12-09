#!/usr/bin/env node
'use strict';

const { parseArgs } = require('node:util');
const { install, uninstall, describe, UsageError, MANIFEST_FILE, GLOBAL_MANIFEST_FILE } = require('../src/install');
const { name, version } = require('../package.json');

const HELP = `${name} ${version}

Install skills, agents, prompts, rules and guard hooks for your AI coding agents, into one
repository or at user level for every repository (--global).

Usage
  npx ${name} <command> [options]

Commands
  install     Install or update. Detects the repo's stacks unless --packs or --all is given.
  update      Re-run install with the choices saved in ${MANIFEST_FILE} (global: ~/${GLOBAL_MANIFEST_FILE}).
  uninstall   Remove what was installed. Edited files and project memory are kept.
  list        Show harnesses, packs, agents, and what this repo would get.

Options
  -t, --harness <list>  claude, copilot, codex, cursor, gemini (comma separated).
                        Default: the saved choice, else claude,copilot,codex.
  -p, --packs <list>    Packs to add to core, for example dotnet,rust,terraform-azure.
  -a, --all             Install every pack.
      --no-hooks        Do not install the hooks (guard, session start, stop checkpoint).
      --hooks           Install the hooks again after --no-hooks.
  -g, --global          Install at user level (~/.claude, ~/.copilot, ~/.agents, ~/.codex,
                        ~/.gemini) for every repository. Takes every pack unless --packs is given.
                        Works with update, uninstall and list too.
  -d, --dir <path>      Repository root. Default: the current directory. With --global: the
                        home folder to use. Default: your home folder.
  -n, --dry-run         Show what would change. Write nothing.
  -f, --force           Overwrite files and blocks you edited since the last install.
      --help            Show this help.
      --version         Show the version.

Examples
  npx ${name} install
  npx ${name} install --harness claude,copilot --packs dotnet,terraform-azure
  npx ${name} update --dry-run
  npx ${name} install --global --harness claude,copilot
`;

function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      harness: { type: 'string', short: 't' },
      packs: { type: 'string', short: 'p' },
      all: { type: 'boolean', short: 'a' },
      hooks: { type: 'boolean' },
      'no-hooks': { type: 'boolean' },
      global: { type: 'boolean', short: 'g' },
      dir: { type: 'string', short: 'd' },
      'dry-run': { type: 'boolean', short: 'n' },
      force: { type: 'boolean', short: 'f' },
      help: { type: 'boolean' },
      version: { type: 'boolean' },
    },
  });

  if (values.version) return print(version);
  const command = positionals[0];
  if (values.help || !command) return print(HELP);

  const list = (text) => (text ? text.split(',').map((s) => s.trim()).filter(Boolean) : undefined);
  const options = {
    global: values.global,
    targetDir: values.dir,
    harnesses: list(values.harness),
    packs: list(values.packs),
    all: values.all,
    hooks: values['no-hooks'] ? false : values.hooks ? true : undefined,
    dryRun: values['dry-run'],
    force: values.force,
  };

  switch (command) {
    case 'install':
      return printReport(install(options), options.dryRun);
    case 'update':
      return printReport(install({ global: options.global, targetDir: options.targetDir, hooks: options.hooks, dryRun: options.dryRun, force: options.force }), options.dryRun);
    case 'uninstall':
      return printReport(uninstall(options), options.dryRun);
    case 'list':
      return printDescription(describe(options));
    default:
      throw new UsageError(`Unknown command "${command}". Run with --help.`);
  }
}

function printReport(report, dryRun) {
  const verb = dryRun ? 'Would write' : 'Wrote';
  if (report.global) print(`Scope: global, in ${report.targetDir}`);
  if (report.harnesses) {
    print(`Harnesses: ${report.harnesses.join(', ')}`);
    print(`Packs: ${report.selection.packs.join(', ')}${report.selection.note ? ` (${report.selection.note})` : ''}`);
    print(`Hooks: ${report.hooks ? 'on' : 'off'}`);
  }
  section(`${verb} (${report.written.length})`, report.written);
  section(`Created project memory`, report.seeded);
  section(`${dryRun ? 'Would remove' : 'Removed'} (${report.removed.length})`, report.removed);
  section(`Skipped (${report.skipped.length}), use --force to overwrite`, report.skipped.map((s) => `${s.path}: ${s.reason}`));
  section('Not supported', report.unsupported ?? []);
  print(`Unchanged: ${report.unchanged.length}`);
  if (dryRun) print('Dry run: nothing was written.');
}

function printDescription(info) {
  print('Harnesses');
  for (const h of info.harnesses) print(`  ${h.key.padEnd(10)} ${h.label}${h.default ? ' (default)' : ''}`);
  print('Packs');
  for (const p of info.packs) print(`  ${p.key.padEnd(16)} ${p.description}`);
  print(`Agents: ${info.agents.join(', ')}`);
  print(`Prompts: ${info.prompts.join(', ')}`);
  if (info.global) print('Scope: global (install takes every pack unless --packs is given)');
  else print(`Detected in this repo: ${info.detected.join(', ') || 'nothing (install would add every pack)'}`);
  if (info.installed) {
    print(`Installed: version ${info.installed.version}, harnesses ${info.installed.harnesses.join(', ')}, packs mode ${info.installed.selection.mode}, hooks ${info.installed.hooks === false ? 'off' : 'on'}`);
  }
}

function section(title, lines) {
  if (!lines.length) return;
  print(title);
  for (const line of lines) print(`  ${line}`);
}

function print(text) {
  process.stdout.write(`${text}\n`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  const known = error instanceof UsageError || error.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION';
  process.stderr.write(`${known ? error.message : error.stack}\n`);
  process.exitCode = known ? 2 : 1;
}
