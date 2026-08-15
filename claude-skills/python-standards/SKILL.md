---
name: python-standards
description: Community-grounded rules for writing and reviewing Python — the uv/Ruff/mypy toolchain, modern typing, the classic footguns (mutable defaults, bare except, late-binding closures), idiomatic structure, testability, and security. Use this whenever the user writes, refactors, debugs, or reviews Python, sets up a project or pyproject.toml, picks between packaging tools, or asks whether something is "Pythonic" — even when they only asked why their code is slow or failing.
---

# Python Standards

## Who this is drawn from

- **Brett Slatkin** — *Effective Python* (3rd ed., ~125 items). The best single source for
  "what a professional does differently".
- **Luciano Ramalho** — *Fluent Python* (2nd ed.). The data model, and why non-Pythonic code
  from other languages looks the way it does.
- **Hynek Schlawack** — packaging, production Docker with uv, and the "design pressure"
  writing on coupling and types. Author of attrs and structlog.
- **Raymond Hettinger** — core dev; the source of most of the idiom guidance people quote.
- **Simon Willison, Jacob Kaplan-Moss, Glyph Lefkowitz** — the ecosystem/governance voices
  worth reading when a tooling choice is contested.
- **Talk Python To Me** (Michael Kennedy), **Python Bytes**, **The Real Python Podcast**
  (Christopher Bailey) — where the current consensus surfaces first.
- **Ruff and mypy rule sets** — the machine-enforceable version of all of the above.

## Toolchain (2026 default)

- **uv** — interpreter installs, venvs, resolution, locking, running. Replaces pip + venv +
  pyenv + pip-tools + Poetry.
- **Ruff** — lint *and* format. Replaces Black, isort, flake8, pyupgrade and most plugins.
- **mypy --strict** (or ty / Pyright) in CI, across the whole package.
- **pytest** — plain `assert`, fixtures, `parametrize`. Not `unittest`.
- `pyproject.toml` as the single config. Commit the lockfile. Pre-commit hooks so CI isn't
  the first feedback.

**State the dissent when it's relevant**: some well-regarded people in the community
(Kaplan-Moss's Mastodon thread is the canonical discussion) are wary of uv and Ruff because
Astral is VC-backed and the tools are Rust rather than Python — a governance concern about
a critical piece of onboarding infrastructure, not a quality one. The licences are
permissive and adoption is broad; Willison and Schlawack both landed on net-positive. Recommend
the stack, don't be surprised when a reviewer raises it.

## Workflow

1. Check the toolchain and config before the code — a missing mypy setting explains a lot.
2. Scan for the classic footguns (below). They're mechanical and high-yield.
3. Look at boundaries: is external input parsed, is I/O separated from logic?
4. Then idiom and readability. Leave formatting entirely to Ruff.

## The classic footguns — check these every time

- **Mutable default arguments.** `def f(items=[])` evaluates once at *definition* time and
  shares the object across all calls. Use `None` and assign inside. Same for `dict`, `set`,
  and non-deterministic defaults like `datetime.now()`, which freeze at import.
- **Bare `except:`** swallows `KeyboardInterrupt` and `SystemExit`. Catch the specific
  exception; `except Exception:` is the widest acceptable form and only with a re-raise or
  `logging.exception`.
- Losing the cause — use `raise NewError(...) from err`.
- Mutable class attributes shared across instances.
- Late-binding closures in loops — bind with a default arg or `functools.partial`.
- `==` against `None`/`True`/`False` instead of `is`.
- `from module import *`.
- Import-time side effects: network calls, config loading, file writes at module scope.
- f-strings inside logging calls. Use `logger.info("user %s failed", uid)` so the string is
  only built when the record is emitted and structured handlers can see the arguments.

## Typing

Annotate public functions, methods, and module constants. Modern syntax only:
`list[str]`, `dict[str, int]`, `X | None` — not `List`, `Dict`, `Optional` in new code.
`Sequence`/`Iterable`/`Mapping` for parameters, concrete types for returns. `Protocol` for
structural typing when you only need a shape. No bare `Any` — if unavoidable, alias it with
a name that documents the gap. Pass typed objects (dataclass, TypedDict, pydantic model)
between layers, not bare dicts.

## Idiom

`pathlib` over `os.path`. Context managers for anything with a lifecycle — write your own
with `contextlib.contextmanager` instead of scattering try/finally. EAFP over LBYL where a
race is possible. `enumerate`/`zip`/`itertools` over index arithmetic. Generators for large
or streaming data. Comprehensions when they're one condition and one or two lines — nested
multi-`for` comprehensions are the most common readability objection on r/Python and are
usually clearer as a loop. `dataclasses` (or attrs) for containers; `frozen=True` and
`__slots__` where they help. A class with one method and no state should be a function.

## Structure and testability

Keep I/O at the edges and the core pure — this determines how painful the tests will be more
than anything else. Dependency injection over module-level globals and singletons. Small
modules with real responsibilities (`utils.py` accumulating unrelated helpers is a smell).
`if __name__ == "__main__":` guard with the work in a function.

Test behaviour, not implementation. Heavy mocking is a *diagnosis* — it means the code is
coupled to its collaborators — not a solution. Deterministic tests: no wall clock, no live
network, no ordering dependence.

## Concurrency

`asyncio` for I/O-bound, threads for blocking I/O you can't make async,
`multiprocessing`/`concurrent.futures` for CPU-bound. Never block the event loop —
`asyncio.to_thread` or an executor. Don't maintain sync and async twins of an API without a
reason.

## Security

No `eval`, `exec`, or `pickle` on untrusted input. `subprocess` with an argument list, never
`shell=True` with interpolation. Secrets from the environment or a secret manager, never in
source or defaults. Validate external input at the boundary. Lock dependencies and run
`pip-audit` in CI.

## Review output

**Blocking**: mutable defaults, bare except, injection risk, unvalidated external input,
secrets in source. **Should fix**: missing types on public API, logging f-strings, I/O
tangled into logic. **Optional**: idiom and naming. Never spend a comment on anything
`ruff format` fixes. Show the corrected code.
