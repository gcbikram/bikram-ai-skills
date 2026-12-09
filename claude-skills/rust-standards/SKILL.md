---
name: rust-standards
description: Community-grounded rules for writing and reviewing Rust, including ownership and borrowing, error handling with thiserror and anyhow, enums and newtypes, traits, async with Tokio, unsafe, crate layout, clippy, and cargo tests. Use this whenever the user writes, refactors, reviews, or debugs Rust or a Cargo.toml, fights the borrow checker, asks "is this idiomatic Rust", or is learning Rust coming from C#, TypeScript, or Python, even if they do not ask for a review by name.
---

# Rust standards

Rules for idiomatic Rust, read through `software-design-standards`. Rust rewards the same
habits: a small public API, types that make illegal states impossible, and errors that callers
can act on.

The user is new to Rust and comes from C#, TypeScript, and Python. When you explain a finding,
map it to the concept they already know (for example, `Result` is like a checked return value,
traits are like interfaces with no inheritance).

## Who this is drawn from

- **The Rust project**: *The Rust Programming Language* (the Book), the *Rust API Guidelines*,
  and clippy's lint set.
- **Jon Gjengset**: *Rust for Rustaceans*. The next step after the Book.
- **David Tolnay**: author of `serde`, `thiserror`, and `anyhow`. Their docs define error style.
- **Luca Palmieri**: *Zero To Production in Rust*. Web services, testing, and telemetry.
- **Mara Bos**: *Rust Atomics and Locks*. Concurrency below `Mutex`.
- **Andrew Gallant (BurntSushi)**: *Using unwrap() in Rust is Okay*. The balanced view on panics.

The ECC repository (`affaan-m/ECC`, `skills/rust-patterns`, `rules/rust`) was also read. Its
ownership, error, unsafe, and dependency-audit rules are kept here.

## Workflow

1. Read `Cargo.toml`: edition, features, dependencies. Check for a `[lints]` table.
2. Find the public API (`pub` items re-exported from `lib.rs`). That is the expensive part.
3. Scan for panics in library code: `unwrap`, `expect`, indexing, `panic!`.
4. Scan for `clone()` and `Arc<Mutex<_>>` that exist only to quiet the borrow checker.
5. Leave formatting to `cargo fmt` and lints to `cargo clippy`.

## Project baseline

- Latest stable toolchain and the current edition. Look both up; do not write them from memory.
  Pin with `rust-toolchain.toml` in team projects.
- `cargo fmt --check` and `cargo clippy --all-targets --all-features -- -D warnings` in CI.
- `cargo deny check` (licences, advisories, duplicates) or `cargo audit` in CI.
- Commit `Cargo.lock` for binaries and services. For libraries, follow current Cargo guidance
  for your case.

## Rules

**Ownership**
- Borrow by default. Take ownership only to store or consume.
- Accept `&str`, `&[T]`, and `impl AsRef<Path>` in parameters. Return owned types.
- A `clone()` to satisfy the borrow checker needs a reason. Often the data structure is wrong.
- `Rc<RefCell<_>>` and `Arc<Mutex<_>>` are a design choice, not a fix for a compile error.

**Errors**
- Libraries: typed errors with `thiserror`, one enum per meaningful boundary.
- Applications: `anyhow` (or `eyre`) with `.context("what we were doing")` on every `?` that
  crosses an I/O boundary.
- No `unwrap()` on input you do not control. `expect("why this cannot fail")` is fine for true
  invariants. Tests may `unwrap()`.
- Never expose internal error detail across a trust boundary (HTTP responses, CLI output for
  end users).

**Types**
- Newtypes for IDs and validated values (`struct TenantId(Uuid)`), so they cannot be swapped.
- Parse at the boundary: `Email::parse(&str) -> Result<Email, _>`, then pass `Email`.
- Enums for state machines. Match exhaustively; avoid `_` on business enums so a new variant
  is a compile error.
- Builders only when there are many optional fields. Otherwise a plain constructor.

**Traits and generics**
- Accept generics (`impl Trait`) in parameters, return concrete types.
- `dyn Trait` when you need a heterogeneous collection or to cut compile time.
- A trait with one implementation and no test need is a shallow module. Use the struct.

**Modules and visibility**
- Organise by domain, not by kind (`billing/`, not `models/` and `services/`).
- Private by default. `pub(crate)` for internal sharing. `pub` only for the real API.
- Re-export the public API from `lib.rs` so callers see one flat, deliberate surface.

**Async**
- Tokio unless the project chose otherwise.
- Never block in async code. Use `tokio::task::spawn_blocking` for CPU or blocking I/O.
- Do not hold a `std::sync::Mutex` guard across `.await`.
- Prefer channels and ownership transfer over shared mutable state.

**Unsafe**
- Only with a measured reason (FFI, a proven performance need).
- Every `unsafe` block has a `// SAFETY:` comment listing the invariants it relies on.
- Keep it inside a small module with a safe public API.

**Azure**
- The Azure SDK for Rust exists but is younger than the .NET, Python, and JS SDKs. Check its
  current status and the services it covers before you choose Rust for an Azure workload.

**Testing**
- Unit tests in `#[cfg(test)] mod tests` next to the code. Integration tests in `tests/`.
- Doc examples are tests. Keep them compiling.
- `proptest` for parsers and invariants. `rstest` for table cases. `#[tokio::test]` for async.
- `cargo llvm-cov` for coverage when needed.

## Where practitioners disagree

1. **`unwrap()`.** Strict rule sets ban it outside tests. BurntSushi argues panics are correct
   for bugs (broken invariants) and wrong for expected errors. Resolution: `expect` with a
   reason for invariants, `Result` for anything a caller or user could cause.
2. **`anyhow` versus `thiserror`.** Not a real conflict: `thiserror` for library boundaries,
   `anyhow` at the application edge. Flag `anyhow::Error` in a library's public API.
3. **Async.** Some practitioners argue async Rust adds too much complexity for most programs.
   For a CLI or a batch job, plain threads or blocking code is often simpler. Use async for
   network services with many concurrent connections.
4. **Clippy pedantic.** `clippy::pedantic` is noisy. Treat it as team preference, not a review
   blocker.

## Review output

Group findings as **Blocking** (panic on external input, unsound `unsafe`, blocking in async,
internal errors leaked to users) / **Should fix** (needless clone, stringly typed IDs, `_` arm
on a business enum, wide `pub` surface) / **Optional** (clippy-level style). Give corrected code
and, for a learner, one sentence on the concept behind the fix.
