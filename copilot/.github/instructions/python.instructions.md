---
applyTo: "**/*.py,**/*.pyi,**/pyproject.toml"
---

# Python Guidelines

## Purpose
Rules for writing and reviewing Python. Derived from PEP 8 / PEP 20, Brett Slatkin's
*Effective Python* (3rd ed.), Luciano Ramalho's *Fluent Python*, Hynek Schlawack's packaging
and production-workflow writing, Raymond Hettinger's talks, Ruff's and mypy's shipped rule
sets, and long-standing Stack Overflow consensus on the classic footguns.

## Tooling

- **uv** for interpreter installs, virtualenvs, dependency resolution, locking, and running
  (`uv run`, `uv sync`). It replaces pip + venv + pyenv + pip-tools + Poetry.
- **Ruff** for both linting and formatting. It replaces Black, isort, flake8, pyupgrade, and
  most plugin ecosystems in one binary. Use `ruff format`, not Black, in new projects.
- **mypy --strict** (or ty/Pyright) in CI. Type-check the whole package, not just new files.
- **pytest**, not `unittest`. Plain `assert`, fixtures over `setUp`, `parametrize` over loops.
- `pyproject.toml` is the single config file for all of the above. No `setup.py`, no
  `requirements.txt` alongside a lockfile, no per-tool dotfiles.
- Commit the lockfile. Pre-commit hooks running Ruff and mypy so CI isn't the first feedback.
- Caveat worth knowing: parts of the community are wary of uv and Ruff because Astral is
  VC-backed and both tools are Rust, not Python. The tools are permissively licensed and
  widely adopted; the concern is governance, not quality. Don't let it block adoption, but
  don't be surprised when a reviewer raises it.

## Types

- Annotate all public functions, methods, and module-level constants. Internal helpers can
  be looser but the boundary of a module should be typed.
- Modern syntax: `list[str]`, `dict[str, int]`, `X | None`. Not `List`, `Dict`, `Optional`
  from `typing` in new code.
- `Sequence`/`Iterable`/`Mapping` for parameters, concrete types for returns.
- Use `Protocol` for structural typing instead of ABCs when you only need a shape.
- No bare `Any`. If you must, alias it with a name that explains the gap.
- `TypedDict`/`dataclass`/`pydantic` model instead of passing bare dicts between layers.

## The classic footguns — flag these in review

- **Mutable default arguments.** `def f(items=[])` evaluates the list once at definition
  time and shares it across every call. Use `None` and assign inside. Same for
  `dict`, `set`, and for non-deterministic defaults like `datetime.now()`.
- **Bare `except:`** catches `KeyboardInterrupt` and `SystemExit`. Catch the specific
  exception. `except Exception:` is the widest acceptable form, and only when you re-raise
  or log with `exc_info=True`.
- Losing the cause: use `raise NewError(...) from err`.
- Mutable class attributes shared across instances.
- Late-binding closures in loops (`lambda: i`) — bind with a default arg or `functools.partial`.
- Comparing with `==` against `None`, `True`, `False` — use `is`.
- `from module import *`.
- Import-time side effects: network calls, file writes, or config loading at module scope.

## Style and idiom

- f-strings for formatting — **except** in logging calls. Use
  `logger.info("user %s failed", user_id)` so the string is only built if the record is
  emitted and structured-logging handlers can see the arguments.
- `logging`, never `print`, in library and application code. Configure handlers only in the
  entry point.
- `pathlib.Path` over `os.path` string surgery.
- Context managers for anything with a lifecycle. Write your own with
  `contextlib.contextmanager` rather than try/finally blocks scattered around.
- EAFP over LBYL where the race matters (`try: open(...)` beats `if os.path.exists(...)`).
- Comprehensions when they fit on a line or two and have at most one condition. Beyond that
  a `for` loop is more readable — nested comprehensions with multiple `for` clauses are a
  common review objection.
- Generators for large or streaming data; don't materialize a list you'll iterate once.
- `enumerate`, `zip`, `itertools` instead of index arithmetic.
- `dataclasses` (or attrs) for data containers. `__slots__` or `frozen=True` where it helps.
- Prefer composition and plain functions to deep class hierarchies. A class with one method
  and no state should be a function.

## Structure

- Small modules with clear responsibilities. `utils.py` accumulating unrelated helpers is a
  smell.
- Dependency injection over module-level globals and singletons — it's what makes the code
  testable.
- Keep I/O at the edges; keep the core pure. This is the single biggest determinant of how
  painful the tests will be.
- `if __name__ == "__main__":` guard on anything runnable; put the real work in a function.

## Concurrency

- `asyncio` for I/O-bound work, threads for blocking I/O you can't make async,
  `multiprocessing`/`concurrent.futures` for CPU-bound.
- Never block the event loop with sync I/O or CPU work — use `asyncio.to_thread` or an executor.
- Don't mix sync and async versions of the same API without a clear reason.

## Security

- No `eval`, `exec`, or `pickle` on untrusted input.
- `subprocess` with an argument list, never `shell=True` with interpolated input.
- Secrets from environment or a secret manager, never in source or defaults.
- Validate and parse external input at the boundary (pydantic or explicit checks) rather
  than trusting dict keys deep in the call stack.
- Pin and lock dependencies; run `pip-audit` or equivalent in CI.

## Testing

- Test behaviour, not implementation. Heavy mocking usually means the design has a coupling
  problem — the mock is a hint, not a solution.
- Fixtures for setup, `parametrize` for cases, `pytest.raises` for error paths.
- Deterministic tests: no real clock, no real network, no ordering dependence.

## Review checklist

1. Mutable default args, bare `except`, or `print` in library code?
2. Are public signatures typed, in modern syntax?
3. Is external input validated at the boundary?
4. Any f-string inside a logging call?
5. Is I/O separated from logic enough to test without mocks?
6. Does it pass `ruff check`, `ruff format --check`, and `mypy --strict`?
