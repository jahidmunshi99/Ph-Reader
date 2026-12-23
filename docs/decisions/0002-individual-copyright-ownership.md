# 0002 — Individual copyright ownership

- **Date:** 2026-12-21
- **Status:** Accepted; name given on 2026-12-23
- **Decision owner:** Project owner (decision D16 in [0000](0000-phase-0-decision-record.md))

## Context

Ph Reader's own code is to be released under the MIT License. The MIT License requires a copyright notice naming the copyright holder. The owner decided the project is individually owned, not owned by a company, and has not yet provided the exact legal name to use.

## Decision

1. Ph Reader is individually owned. No company or organisation is the copyright holder.
2. The copyright line is: `Copyright (c) 2026 [LEGAL NAME TO BE CONFIRMED]`.
3. The placeholder `[LEGAL NAME TO BE CONFIRMED]` is used in `LICENSE`, `NOTICE` and any About/licence screen until the owner supplies the exact legal name. No name may be inferred from Git metadata, GitHub profiles or any other source.
4. No public binary release (including Preview/Beta) may be published while the placeholder is still present. The owner will provide the exact legal name before the first public release.
5. The MIT License covers only Ph Reader's own code. Third-party components keep their own licences, listed in `THIRD_PARTY_LICENSES.md`.

**Update, 2026-12-23:** asked for the name for the licence, the owner answered to use their name. It is written as `Jahid Munshi`, the name the owner uses in public on GitHub and asked to be credited with in the README. The owner sees it once more in the draft of the first release and can correct it before publishing. This replaces points 2 to 4.

## Consequences

- `LICENSE` and `NOTICE` name the owner. The release workflow stops while a placeholder is left.
- Outside contributions: contributors keep copyright in their contributions and license them under MIT. A DCO sign-off is proposed in [ADR 0003](0003-contribution-policy-dco.md). Until the owner approves it, outside contributions are not accepted.
- Ownership can later be transferred (for example to an organisation) only with explicit owner action and documentation in a new ADR.

## Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Company/organisation ownership | Owner decision: individual. |
| "Ph Reader contributors" as holder | Vague; owner chose individual ownership. |
| Guessing the name from Git metadata | Explicitly prohibited by the owner. |
