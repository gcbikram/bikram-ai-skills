---
name: dotnet-standards
description: Community-grounded rules for writing and reviewing C# and .NET, including ASP.NET Core, async and cancellation, nullable reference types, dependency injection, options, EF Core, Azure SDK and managed identity, and xUnit tests. Use this whenever the user writes, refactors, reviews, or debugs C#, a .csproj, Directory.Build.props, appsettings, or an ASP.NET Core or Azure Functions app, asks "is this idiomatic C#", or argues about repositories, MediatR, or interfaces, even if they do not ask for a review by name.
---

# .NET standards

Rules for modern C# and .NET, read through `software-design-standards`: deep modules, simple
interfaces, and no ceremony that hides nothing.

## Who this is drawn from

- **Microsoft**: the .NET runtime and ASP.NET Core docs, the *Framework Design Guidelines*
  (Cwalina, Barton, Abrams), and the Roslyn analyzers that encode them.
- **David Fowler**: `AspNetCoreDiagnosticScenarios` on GitHub. The reference for async
  mistakes in ASP.NET Core.
- **Stephen Cleary**: *Concurrency in C# Cookbook* and his async blog posts.
- **Andrew Lock**: *ASP.NET Core in Action* and his blog on configuration, options, and hosting.
- **Mark Seemann and Steven van Deursen**: *Dependency Injection Principles, Practices, and
  Patterns*.
- **Jimmy Bogard**: vertical slice architecture.

The ECC repository (`affaan-m/ECC`, `skills/dotnet-patterns`, `rules/csharp`) was also read.
Its async, options, and security rules are kept. Its generic `IRepository<T>` pattern is not.
See the disagreements.

## Workflow

1. Read the `.csproj` and `Directory.Build.props` first. Check `TargetFramework`, `Nullable`,
   `ImplicitUsings`, `TreatWarningsAsErrors`, and `AnalysisLevel`.
2. Find the trust boundaries: endpoints, message handlers, config, Azure SDK calls.
3. Scan for async hazards: `.Result`, `.Wait()`, `async void`, missing `CancellationToken`.
4. Then look at design: is each type deep, or a pass-through between layers?
5. Leave formatting to `dotnet format` and `.editorconfig`.

## Project baseline

- Current LTS target framework. Look up the current .NET release before you write a
  `TargetFramework`. Do not write a version from memory.
- `<Nullable>enable</Nullable>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` in
  `Directory.Build.props`, so every project gets them.
- Central package management (`Directory.Packages.props`) when the solution has more than one
  project.
- `.editorconfig` owns style. `dotnet format --verify-no-changes` runs in CI.

## Rules

**Types**
- `sealed` by default. Unsealing is a design decision.
- `record` for immutable data and DTOs. `class` for things with identity and behaviour.
- `required` and `init` for construction rules. No public setters on domain types.
- Nullable warnings are bugs. Fix the flow; do not silence with `!` except in tests.
- No `dynamic` in application code.

**Async**
- Async all the way. Never `.Result`, `.Wait()`, or `GetAwaiter().GetResult()` in request code.
- No `async void` except event handlers.
- Every public async method takes a `CancellationToken` and passes it on.
- `Task.WhenAll` for independent calls. Do not `await` them one after another.
- `ConfigureAwait(false)` belongs in libraries. ASP.NET Core apps do not need it.
- Do not fire and forget from a request. Use a `BackgroundService` or a queue.

**Dependency injection**
- Constructor injection. Primary constructors are fine for services.
- Register lifetimes on purpose. Never inject a scoped service into a singleton.
- A constructor with many dependencies means the class does too much. Split by what it hides.
- An interface earns its place at a real boundary: an external system, a second
  implementation, or a needed test seam. A one-to-one `IFoo` for every `Foo` adds nothing.

**Configuration**
- Options pattern with `ValidateDataAnnotations()` (or a validator) and `ValidateOnStart()`.
  A missing setting must fail at startup, not at the first request.
- No secrets in `appsettings*.json`. Local: user secrets. Azure: Key Vault references or
  managed identity, so no secret exists.

**Errors**
- Throw for exceptional cases. Return a result type for expected business outcomes only when
  callers branch on them.
- `ProblemDetails` for HTTP errors. Never return stack traces, SQL, or paths to a client.
- Never `catch (Exception) { }`. Catch specific types, or log and rethrow with `throw;`.

**Logging**
- Structured logging with message templates: `LogInformation("Order {OrderId} placed", id)`.
  No string interpolation in log calls.
- Use `LoggerMessage` source generators on hot paths.

**ASP.NET Core**
- Minimal APIs with route groups, or controllers. Match the codebase.
- `TypedResults` so the OpenAPI document is correct.
- Authorization policies on the endpoint or group, not checks inside handlers.
- Health checks and OpenTelemetry from day one.

**Data access**
- EF Core `DbContext` is already a unit of work and a repository. Use it directly in the
  feature or query handler.
- Add your own abstraction only when it hides something real: a complex aggregate load, a
  second store, or a domain rule.
- `AsNoTracking()` for reads. Project to DTOs with `Select` instead of loading whole graphs.
- Parameterised queries only. `FromSqlInterpolated` is safe; `FromSqlRaw` with concatenation
  is not.

**Azure**
- `DefaultAzureCredential` (or a narrower credential in production) with managed identity. No
  connection strings with keys.
- Register Azure SDK clients once with `Microsoft.Extensions.Azure` (`AddAzureClients`). They
  are thread-safe and meant to be singletons.
- Do not wrap an Azure SDK client in a class that only forwards calls. Wrap it when the wrapper
  hides a decision (retry policy, naming, serialisation, a domain operation).

**Testing**
- xUnit. `WebApplicationFactory` for HTTP-level tests through the real middleware.
- Testcontainers or the Azure emulators (Azurite, the Cosmos DB emulator) for integration tests.
- Mock only at real boundaries. Heavy mocking of your own classes means the design is coupled.

## Where practitioners disagree

1. **Repository over EF Core.** Microsoft's own docs note that `DbContext` implements the unit
   of work and repository patterns. Many practitioners (Bogard among them) call a generic
   repository on top of it an extra shallow layer. Others want it for testability and to keep
   EF out of the domain. Resolution: no generic `IRepository<T>`. A specific, deep repository
   for a complex aggregate is fine.
2. **MediatR and vertical slices.** Popular for organising features. Critics say it hides the
   call graph behind reflection. MediatR and AutoMapper moved to a commercial licence in 2025.
   Do not add MediatR to a new project without a clear reason. A plain handler class per
   feature gives most of the benefit.
3. **Assertion and mock libraries.** FluentAssertions changed to a commercial licence with
   version 8; AwesomeAssertions is the community fork. Moq had the 2023 SponsorLink incident;
   NSubstitute is the common alternative. Check the licence before you add a test dependency.
4. **Result types versus exceptions.** Result types make outcomes explicit; the framework and
   most libraries use exceptions. Do not mix both styles in one layer.
5. **Minimal APIs versus controllers.** Both are supported. Consistency in a codebase beats the
   choice.

## Review output

Group findings as **Blocking** (sync-over-async, missing cancellation on I/O, secret in config,
SQL built from strings, scoped service in a singleton) / **Should fix** (shallow interface,
missing options validation, interpolated log message) / **Optional** (style the analyzers could
own). Give corrected code, not only the objection.
