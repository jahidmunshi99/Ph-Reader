# 0003 — Contribution policy: Developer Certificate of Origin (DCO)

- **Date:** 2026-12-21
- **Status:** **Proposed** — for owner review. Not in effect. Until approved, outside contributions are not accepted.
- **Decision owner:** Project owner (open item O9 in [0000](0000-phase-0-decision-record.md))

## Context

Ph Reader is MIT-licensed and individually owned ([ADR 0002](0002-individual-copyright-ownership.md)). Before accepting outside contributions, the project needs a way for contributors to confirm they have the right to submit their code under the project's licence. The two common options are a **Developer Certificate of Origin (DCO)** sign-off and a **Contributor License Agreement (CLA)**.

## Proposal

Use the **DCO 1.1** (https://developercertificate.org/) for all outside contributions:

1. Every commit includes a `Signed-off-by: Name <email>` line (`git commit -s`), certifying the DCO.
2. Contributions are accepted under the MIT License ("inbound = outbound"). Contributors keep copyright in their contributions.
3. A DCO check runs on pull requests (for example the DCO GitHub App or an equivalent check) once CI exists in Phase 1.
4. Contributors use a real name or a consistent identity they control; anonymous sign-offs are not accepted.
5. `CONTRIBUTING.md` explains the sign-off and links to the DCO text.

## Reasoning

| Criterion | DCO | CLA |
|---|---|---|
| Effort for contributors | Add `-s` to commits | Read and sign a legal agreement |
| Effort for the maintainer | Low; automated check | Draft or adopt an agreement, store signatures, often a service |
| Legal assurance | Contributor certifies origin and right to submit | Stronger: explicit licence or assignment terms |
| Relicensing later | Requires agreement of contributors | Possible if the CLA grants it |
| Fit with MIT, individual owner | Good | Heavier than needed |
| Used by | Linux kernel, Git, GitLab, Docker projects | Apache Software Foundation, Google, Microsoft projects |

A DCO keeps the barrier to contribution low and needs no legal drafting. Its main trade-off: if the project ever wants to relicense (for example to dual-licence commercially), it would need agreement from every contributor. Since Ph Reader intends to stay MIT and free, that trade-off is acceptable.

## Consequences

- The copyright of the project becomes shared across contributors over time; the `LICENSE` notice still names the owner for the original work.
- A future switch to a CLA would apply only to new contributions.
- SignPath Foundation's requirements (defined team roles, MFA, release approval) are compatible with a DCO.

## Not yet done (needs owner approval)

- Updating `CONTRIBUTING.md` from "proposed" to "in effect".
- Enabling the DCO check (after CI exists).
