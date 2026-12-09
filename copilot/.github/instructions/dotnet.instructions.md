---
applyTo: "**/*.cs,**/*.csx,**/*.csproj,**/*.sln,**/*.slnx,**/Directory.Build.props,**/Directory.Packages.props,**/appsettings*.json"
---

# C# and .NET Guidelines

## Purpose

Rules for writing and reviewing C# and .NET. Derived from the Microsoft .NET and ASP.NET Core
docs, the *Framework Design Guidelines*, David Fowler's `AspNetCoreDiagnosticScenarios`,
Stephen Cleary on async, Andrew Lock on ASP.NET Core, Seemann and van Deursen on dependency
injection, and the C# rules in the ECC repository (`affaan-m/ECC`).

## Project baseline

- Look up the current LTS `TargetFramework`. Do not write a version from memory.
- `Nullable` enabled and `TreatWarningsAsErrors` true, set in `Directory.Build.props`.
- Central package management in `Directory.Packages.props` for multi-project solutions.
- `.editorconfig` owns style. CI runs `dotnet format --verify-no-changes`.

## Types

- `sealed` by default.
- `record` for immutable data and DTOs. `class` for identity and behaviour.
- `required` and `init` instead of public setters on domain types.
- Fix nullable warnings in the flow. No `!` outside tests.
- No `dynamic` in application code.

## Async

- Never `.Result`, `.Wait()`, or `GetAwaiter().GetResult()` in request code.
- No `async void` except event handlers.
- Every public async method takes and forwards a `CancellationToken`.
- `Task.WhenAll` for independent calls.
- No fire-and-forget from a request. Use a `BackgroundService` or a queue.

## Dependency injection and configuration

- Constructor injection. Register lifetimes on purpose. Never inject scoped into singleton.
- Add an interface only at a real boundary: an external system, a second implementation, or a
  needed test seam. Do not create an `IFoo` for every `Foo`.
- Options pattern with validation and `ValidateOnStart()`.
- No secrets in `appsettings*.json`. User secrets locally; managed identity or Key Vault
  references in Azure.

## Errors and logging

- `ProblemDetails` for HTTP errors. No stack traces, SQL, or paths in responses.
- Never `catch (Exception) { }`. Catch specific types, or log and `throw;`.
- Structured message templates: `LogInformation("Order {OrderId} placed", id)`. No
  interpolated strings in log calls.

## Data access

- Use EF Core `DbContext` directly in the handler. No generic `IRepository<T>` on top of it.
- A specific repository is fine when it hides a complex aggregate load or a second store.
- `AsNoTracking()` and `Select` projections for reads.
- Parameterised SQL only. No `FromSqlRaw` with concatenated input.

## Azure

- `DefaultAzureCredential` or a narrower credential with managed identity. No keys in
  connection strings.
- Register Azure SDK clients once as singletons with `AddAzureClients`.
- Do not wrap an Azure SDK client in a class that only forwards calls.

## Testing

- xUnit. `WebApplicationFactory` for HTTP tests through real middleware.
- Testcontainers or Azure emulators for integration tests.
- Mock only real boundaries.
- Check the licence before adding a test library. FluentAssertions 8 and later is commercial;
  MediatR and AutoMapper moved to commercial licences in 2025.

## Review checklist

1. Any sync-over-async, `async void`, or missing `CancellationToken` on I/O?
2. Any secret in config or code, or a key-based connection string?
3. Any SQL built from strings?
4. Any scoped service captured by a singleton?
5. Any interface or wrapper that only forwards calls?
6. Are options validated at startup?
7. Do `dotnet build -warnaserror`, `dotnet format --verify-no-changes`, and `dotnet test` pass?
