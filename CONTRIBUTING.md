# Contributing to Ph Reader

## Project Principles

Contributions should improve reliability, privacy, accessibility,
maintainability, and PDF compatibility.

## Before Contributing

1.  Read `README.md` and `AGENTS.md`.
2.  Read the relevant architecture and feature documentation.
3.  Check existing issues and pull requests.
4.  Open an issue for major design or dependency changes before
    implementation.

## Development Workflow

1.  Fork the repository.
2.  Create a focused feature or fix branch.
3.  Install dependencies using the documented package manager.
4.  Implement a small, scoped change.
5.  Add or update tests.
6.  Run lint, tests, and platform builds where applicable.
7.  Update documentation.
8.  Submit a pull request with a clear description.

## Pull Request Requirements

Include: - Problem statement - Proposed solution - Files/modules
changed - Tests executed and results - Screenshots for UI changes -
Platform impact - PDF compatibility limitations - Dependency and license
changes

## Code Standards

-   Use JavaScript (ES2022+) for React code. TypeScript is not
    accepted. Add JSDoc types for public functions and IPC contracts.
-   Use Rust for native operations.
-   Follow existing formatting and naming conventions.
-   Document source files and public APIs.
-   Handle errors explicitly.
-   Avoid unnecessary dependencies.
-   Do not commit personal or client documents.

## Licensing

By contributing, you agree that your contribution is submitted under the
repository's MIT license, subject to the project's contribution terms.
Proposed contribution terms: a Developer Certificate of Origin (DCO)
sign-off on every commit (`git commit -s`), with contributions accepted
under the MIT License. See `docs/decisions/0003-contribution-policy-dco.md`.
This policy is **proposed and not yet in effect**; outside contributions
are not accepted until the project owner approves it.
Do not submit code or assets you do not have permission to contribute.
