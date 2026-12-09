---
applyTo: "**/*.rs,**/Cargo.toml,**/Cargo.lock,**/rust-toolchain.toml,**/clippy.toml,**/deny.toml"
---

# Rust Guidelines

## Purpose

Rules for writing and reviewing Rust. Derived from the Rust Book, the Rust API Guidelines,
clippy, Jon Gjengset's *Rust for Rustaceans*, David Tolnay's `thiserror` and `anyhow` docs,
Luca Palmieri's *Zero To Production in Rust*, and the Rust rules in the ECC repository
(`affaan-m/ECC`).

The developer is learning Rust and knows C#, TypeScript, and Python. When you explain a
finding, relate it to a concept from those languages.

## Baseline

- Look up the current stable toolchain and edition. Do not write them from memory.
- CI runs `cargo fmt --check`, `cargo clippy --all-targets --all-features -- -D warnings`,
  `cargo test`, and `cargo deny check` or `cargo audit`.

## Ownership

- Borrow by default. Take ownership only to store or consume.
- Parameters: `&str`, `&[T]`, `impl AsRef<Path>`. Returns: owned types.
- A `clone()` added only to satisfy the borrow checker needs a stated reason.

## Errors

- Libraries: typed errors with `thiserror`.
- Applications: `anyhow` with `.context(...)` on I/O boundaries.
- No `unwrap()` on input you do not control. `expect("reason")` for true invariants only.
- Do not expose internal errors to end users or HTTP clients.

## Types and modules

- Newtypes for IDs and validated values. Parse at the boundary.
- Enums for state. Match exhaustively; no `_` arm on business enums.
- Organise modules by domain. Private by default, `pub(crate)` for internal sharing, `pub` only
  for the real API, re-exported from `lib.rs`.
- A trait with one implementation and no test need adds nothing. Use the struct.

## Async and unsafe

- Never block inside async code. Use `spawn_blocking`.
- Do not hold a `std::sync::Mutex` guard across `.await`.
- `unsafe` only with a measured reason, inside a small module, with a `// SAFETY:` comment on
  every block.

## Testing

- Unit tests in `#[cfg(test)] mod tests`. Integration tests in `tests/`.
- Keep doc examples compiling.
- `proptest` for parsers and invariants, `rstest` for table cases, `#[tokio::test]` for async.

## Review checklist

1. Any panic path on external input?
2. Any `unsafe` without a `// SAFETY:` comment?
3. Any blocking call or `Mutex` guard across `.await` in async code?
4. Any needless `clone()` or stringly typed ID?
5. Is the `pub` surface as small as it can be?
6. Do `cargo fmt --check`, `cargo clippy -- -D warnings`, and `cargo test` pass?
