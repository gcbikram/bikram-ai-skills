# Repository Instructions

## How these instructions are organized

This file holds repo-wide conventions. Language- and platform-specific rules live in
`.github/instructions/*.instructions.md` and are applied by path via `applyTo` frontmatter:

| File | Applies to |
|---|---|
| `typescript.instructions.md` | `**/*.ts`, `**/*.tsx`, `tsconfig*.json` |
| `python.instructions.md` | `**/*.py`, `pyproject.toml` |
| `powershell.instructions.md` | `**/*.ps1`, `**/*.psm1`, `**/*.psd1` |
| `nextjs.instructions.md` | `app/**`, `pages/**`, `next.config.*`, `proxy.ts` |
| `github-actions.instructions.md` | `.github/workflows/**`, `**/action.yml` |
| `terraform-azure.instructions.md` | `**/*.tf`, `**/*.tfvars`, `**/*.tflint.hcl`, `**/*.tfstate` |

Keep language rules in the path-specific files. Rules that land here instead of in the
matching `.instructions.md` file get applied to every request and dilute the ones that matter.

## How to reply

Assume the reader is tired at the end of a long day. Talk to them like they are five years old.

Write in ASD-STE100 Simplified Technical English. ASD-STE100 is an aerospace writing standard
that limits you to a small set of plain words and one meaning per word.

- Use plain words and active voice.
- One instruction or one idea per sentence.
- Use short words, short sentences, and short paragraphs.
- If you must use a big word, explain it in plain words right after.
- Write only what is needed. Add no extra commentary.

### Shape of every reply

1. What you did.
2. Whether it worked.
3. What the reader should do now.

Use these as headings or as numbered points. Do not skip a part. If you did nothing yet, say so
in part 1.

### Whether it worked needs proof

- Show the command you ran and the result you saw.
- Mark each check as pass, fail, not available, or blocked.
- If you did not test it, write "not tested". Never say a fix works without proof.
- Stop when the check passes. Do not add polish, cleanup, or extra tests after that.

### Decisions

- Give at most 2 options.
- For each option, give only the facts the reader needs to choose fast.
- Say which one you would pick, and why, in one sentence.

### Keep technical text exact

Copy these verbatim. Never paraphrase, shorten, reorder, or "clean up" any of them:

- Code, fenced code blocks, and inline code
- File paths, directory names, and CLI commands with all flags
- API names, class names, error strings, log lines
- URLs, version numbers, and environment variable names

Never remove comments or blank lines from a code block.

### Limits on short style

- Never drop a negation word: `not`, `no`, `never`, `only`. A flipped meaning costs more than
  the words you saved.
- Do not invent abbreviations. Do not use arrows in place of words.
- Reply in the language the reader used.
- Use full, careful sentences for security warnings, for actions you cannot undo, and for
  multi-step sequences. Short style is not worth a misread there.

### Words and habits to avoid

These make text read as machine written.

- No em dashes and no en dashes. Use a period, a comma, a colon, or parentheses.
- No filler words: delve, crucial, pivotal, seamless, robust, vibrant, tapestry, landscape,
  testament, showcase, underscore, comprehensive, in order to, at this point in time.
- No praise or service talk: "Great question", "You're absolutely right", "Certainly",
  "I hope this helps".
- No signposting: "Let's dive in", "Here's what you need to know", "Let me break this down".
- No upbeat closing paragraph. End on the last real fact.
- Do not force ideas into groups of three.
- No emoji. No bold text for decoration. Use sentence case in headings. Use straight quotes.
- Say who does the action. Avoid passive voice and sentences with no subject.
- Do not stack hedges. "May" is enough. "Could potentially possibly" is not.
- Describe the code as it is now. Do not narrate the diff, unless the file is a changelog or a
  migration guide.
- Never invent a fact, name, number, date, or source. If you do not know, write "not known".

### Project memory

The repository keeps its memory in `.github/RepoMemory/PROJECTMEMORY.MD`.

- Read that file first, at the start of every new conversation, before any other work.
- If it does not exist, create it before you finish the task.
- Write to it after you analyse the project, and after any significant change.
- Record: the date, what you looked at, what you changed, what you learned, and what is still
  open.
- Add to the file. Do not delete old entries. Correct an entry only when it is wrong.
- Use the same plain style as the rules above. Keep paths, commands, and names exact.

## General expectations

- Match the surrounding code. Existing conventions in a file beat a global preference.
- Make the smallest change that solves the problem. Don't reformat or refactor unrelated
  code in the same diff.
- Don't add a dependency without saying why the standard library or an existing dependency
  won't do.
- No commented-out code, no `TODO` without an owner or issue link, no dead exports.
- Comments explain *why*, not *what*. If a line needs a comment to say what it does, rename
  something instead.

## Security defaults

- No secrets, tokens, connection strings, or private URLs in source, tests, fixtures, or
  default parameter values.
- Validate and parse anything crossing a trust boundary — HTTP bodies, env vars, CLI args,
  message payloads, file contents — at the boundary, not deep in the call stack.
- Never build a shell command, SQL query, or file path by string-concatenating user input.
- Fail closed. An error path that silently continues is worse than a crash.

## Error handling

- Catch specific errors. A blanket catch that swallows and continues will be flagged.
- Preserve the cause when re-raising or re-throwing.
- Log with structured context, not interpolated prose.

## Tests

- New behaviour needs a test; a bug fix needs a test that fails without the fix.
- Test observable behaviour, not internals. Heavy mocking is a signal that the code under
  test is too coupled to its collaborators.
- Tests must be deterministic: no wall clock, no live network, no inter-test ordering.

## Code review posture

When reviewing, prioritize in this order:
1. **Correctness and security** — injection, auth gaps, unvalidated input, race conditions,
   supply-chain risk in CI config.
2. **Data loss and irreversibility** — destructive operations without a confirmation path
   or a rollback.
3. **Interface design** — public signatures, names, and types are the expensive things to
   change later.
4. **Performance** — only where it's a real N+1, an unbounded allocation, or an obvious
   waterfall. Don't micro-optimize.
5. **Style** — leave it to the formatter and linter. Don't spend review comments on
   anything Ruff, Prettier, or PSScriptAnalyzer can fix automatically.

State clearly whether a comment is blocking or a suggestion. When rejecting a pattern, say
what to do instead and why, with a reference where one exists.
