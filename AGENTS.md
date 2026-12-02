# Vicini — Multi-Agent Collaboration Protocol

This document defines the mandatory collaboration protocol for all AI coding agents and reviewers working on **Vicini**. It applies equally to **Gemini (Google Antigravity)** and **OpenAI Codex**, regardless of model or tooling.

---

## 1. Development Team and Authority

### Participants

- **Developer 1 — Gemini / Google Antigravity**
  - Human developer using Google Antigravity.
  - Primary AI coding model: **Gemini Hydrogen**.
  - Other Gemini models may be selected manually by the human developer for complex tasks.
  - **Antigravity Orchestrator mode is NOT used.**
- **Developer 2 — OpenAI Codex**
  - Second human developer using OpenAI Codex.
  - Works independently on the same GitHub repository.
- **Integration Reviewer — Gemini**
  - A separate Gemini session responsible for reviewing the combined code produced by both developers before changes are merged into `main`.
  - The reviewer should be independent from the implementation session whenever practical.

### Authority and Symmetry

- Both coding agents must obey this `AGENTS.md` identically.
- Neither agent is hierarchically superior to the other.
- There is no permanent assignment of frontend, backend, or domain areas to Gemini or Codex; responsibilities depend strictly on the assigned task.
- **The two human developers retain final authority** over all project, architectural, contract, and Git decisions.

---

## 2. Documentation Boundaries and Scope

`AGENTS.md` defines **HOW** agents collaborate—procedures, Git safety, communication, and review gates. It does **NOT** define **WHAT** the product must contain or how it is architected.

Product specifications and technical architecture decisions must live in separate documents. This file intentionally does not define or assume:

- Product features or business logic
- Technology stack, programming language, or package manager
- Frameworks, databases, storage layers, or UI design systems
- Deployment providers or infrastructure

Agents must never treat an undecided technical detail as an established requirement.

---

## 3. Fundamental Collaboration Rules

1. **GitHub is the shared source of truth** for the codebase.
2. **`main` contains only stable and approved code.**
3. **Every development task uses an independent Git branch.**
4. **Tasks are assigned by the human developers.**
5. **Gemini and Codex must not modify the same files simultaneously without coordination.**
6. **Both agents must communicate changes affecting shared interfaces or dependencies.**
7. **Neither agent may overwrite or discard the other developer's work.**
8. **Both agents must produce small, testable, integration-ready contributions.**
9. **Agents collaborate through shared repository files, contracts, branches, pull requests, and human-mediated handoffs.**
10. **Agents must never assume they can directly communicate with each other or access uncommitted changes from another computer.**

---

## 4. Agent Initialization Protocol

Before beginning any task, every agent must complete these steps in order:

1. Read `AGENTS.md`.
2. Inspect the Git working tree (`git status`) and verify the current branch.
3. Fetch remote updates when appropriate without overwriting local work.
4. Identify any uncommitted or untracked changes.
5. Inspect files relevant to the assigned task.
6. Identify dependencies on the other developer's work and any shared contracts or configurations affected.
7. Output a **TASK PLAN** (see [Section 9](#9-task-communication-protocol)) before making edits.

**Scope discipline:** Modify only files necessary for the assigned task, and obtain human approval before expanding scope.

---

## 5. Contract-First Development

Before implementing components that interact, both developers and agents must agree on shared contracts.

### Contract Requirements

Every shared contract must specify:

- Input structures
- Output structures
- Data types
- Required and optional properties
- Error handling
- Validation rules
- Component responsibilities
- API or function behavior
- Relevant edge cases

Contracts must be documented in dedicated project files once the technology stack is established, using the project's chosen conventions.

### Parallel Execution with Mocks

- Both agents must implement against the same approved contract.
- If Gemini is developing a UI while Codex develops the corresponding backend, Gemini may use mocks and fixtures conforming to the contract until the backend is available.
- Similarly, Codex may use synthetic data and mocked dependencies while Gemini implements the UI.

### Contract Change Rule

- Agents must **not** unilaterally make breaking changes to an approved shared contract.
- When a contract change is needed, identify the affected resource, describe the proposed change and compatibility impact, and obtain human approval and cross-developer coordination before implementing.

---

## 6. Git Branching Strategy and Safety

### Branch Conventions

| Branch Pattern | Purpose |
| --- | --- |
| `main` | Stable, integrated, approved code |
| `prototype/*` | Experimental implementations and feasibility checks |
| `feat/*` | New features |
| `fix/*` | Bug fixes |
| `refactor/*` | Refactoring |
| `test/*` | Test additions or updates |
| `docs/*` | Documentation changes |
| `integration/*` | Temporary integration testing |

Do not create permanent branches assigned to specific AI models (for example, no persistent `gemini` or `codex` branches).

### Task Definition Requirements

Every task must clearly define:

- Responsible human developer
- Assigned AI agent
- Objective
- Dedicated branch
- Expected deliverables
- Files or modules owned by the task
- Acceptance criteria
- Known dependencies

### Git Permissions

- **Authorized task operations:** Once the human developer explicitly authorizes a defined task workflow, the agent may create the task branch, commit changes, and push that task branch within the approved scope.
- **Protected operations (explicit human approval required):** Agents must **never** autonomously:
  - Push directly to `main`
  - Merge into `main`
  - Force-push (`git push --force` or any history-rewriting push)
  - Rewrite shared Git history (`rebase`, `amend` on pushed commits, etc.)
  - Delete shared branches
  - Discard uncommitted changes (`git reset --hard`, `git clean -fd`, etc.)
  - Overwrite another agent's or developer's work
  - Perform any other destructive Git operations
- **Branch switching:** Before switching branches, always inspect the working tree and preserve existing changes.
- **Conflict resolution:** Never use destructive commands to resolve merge conflicts. Inspect and report conflicts before modifying shared behavior.

### Synchronization Between Developers

- **Agreed `main` baseline:** Both developers must start and synchronize their work from an agreed `main` baseline.
- **Regular fetching:** Developers must fetch remote updates regularly (`git fetch origin`) to stay aware of changes on `main` and published task branches.
- **Do not assume `git pull` covers other branches:** `git pull` only updates the currently tracked branch; it does **not** automatically fetch or merge unmerged changes from the other developer's task branch.
- **Inspecting another developer's remote branch:** To inspect the other developer's published work without affecting your active branch, run `git fetch origin` and use read-only commands such as `git log origin/<branch>`, `git diff main..origin/<branch>`, or `git show origin/<branch>:<path>`. Only check out a remote branch locally after verifying a clean working tree (or safely preserving local changes).
- **Breaking contract changes:** Any breaking change to a shared contract must be explicitly coordinated with the other developer and approved by the humans before implementation.
- **Published history:** Avoid rewriting published branch history (no `rebase`, `amend`, or force-push on pushed commits).

---

## 7. Parallel Implementation Workflow

Favor small, frequent integration cycles over integrating large, unrelated changes at the end.

### Phase 1 — Shared Planning

1. Human developers establish the next development objectives.
2. Tasks are divided into independent work units with minimal file overlap.
3. Shared interfaces and contracts are defined.
4. Both human developers approve the contracts.
5. Each developer receives a dedicated branch and scope.

### Phase 2 — Parallel Development

1. Gemini and Codex implement their assigned components simultaneously.
2. Both agents follow the same approved contracts.
3. Mocks, stubs, and synthetic data are used for unfinished dependencies.
4. Each agent tests its own component independently.
5. Shared contract changes are communicated immediately.
6. Agents publish their task branches when authorized.

### Phase 3 — Integration

1. Both developers identify the branches ready for integration.
2. An independent Gemini reviewer checks the combined implementation (see [Section 8](#8-mandatory-ai-integration-review)).
3. Integration issues are reported and corrected on the respective task branches.
4. Relevant tests are executed against the combined code.
5. The reviewer produces a formal verdict.
6. Human developers approve the pull requests and execute the final merge into `main`.

### Phase 4 — Synchronization

1. Both developers update their local repositories from the approved `main`.
2. Existing active task branches are synchronized as needed.
3. The next development cycle starts from the new shared baseline.

---

## 8. Mandatory AI Integration Review

Before independently developed, interacting contributions are merged into `main`, an independent Gemini session must perform an **Integration Review** of the combined implementation.

### Reviewer Responsibilities

The reviewer must:

- Inspect the exact branches and commit hashes.
- Compare changes against `main`.
- Verify shared contracts.
- Identify conflicting modifications and Git merge conflicts.
- Check dependency compatibility.
- Evaluate the combined application behavior.
- Execute available relevant tests.
- Detect regressions and integration risks.

### Temporary Integration Branches

When authorized by the human developers, the reviewer may use an isolated `integration/*` branch starting from an updated `main` commit to combine and test the proposed branches. If conflicts cannot be resolved safely and unambiguously, the reviewer must stop immediately and report them.

### Integration Review Verdict and Report

Every Integration Review must conclude with **exactly one verdict**:

- `READY TO MERGE` — No blocking compatibility issues, shared contracts align, essential checks pass, and no critical regressions remain.
- `CHANGES REQUIRED` — Blocking incompatibilities, failing checks, contract conflicts, or critical regressions must be resolved before merge.
- `REVIEW INCOMPLETE` — Required branches/commits are unavailable, essential checks could not run, or combined behavior could not be verified adequately.

The report must explicitly separate: **Verdict**, **Scope Reviewed** (base `main` commit, branches, commit hashes), **Blocking Problems**, **Non-Blocking Warnings**, **Optional Improvements**, **Tests Performed**, **Tests Not Performed** (with reasons), and **Remaining Risks**.

- The reviewer **cannot** merge into `main` autonomously.
- A `READY TO MERGE` verdict is not human approval; human developers retain final authority over integration.

### Mandatory Prototype Review (Complex or High-Risk Features)

- For technically uncertain, high-risk, or complex cross-component features, developers must first build small, isolated prototypes in `prototype/*` branches and complete a **mandatory Prototype Review** before full implementation.
- Simple, low-risk changes do **not** require a prototype or Prototype Review.
- An independent Gemini session (typically **Gemini Neon**) must review the prototype(s) for:
  - Technical feasibility
  - Interface and contract compatibility
  - Overlapping responsibilities and shared dependencies
  - Expected integration risks and reliability concerns
- Every Prototype Review must conclude with **exactly one verdict**: `APPROVED`, `CHANGES REQUIRED`, or `REVIEW INCOMPLETE`.
- Human approval is required after prototype review before proceeding to full implementation on `feat/*` branches.

---

## 9. Task Communication Protocol

Reports must be concise, factual, and based exclusively on actual work performed. Never claim tests passed without running them, and explicitly report when validation tools are unavailable or skipped.

### Before Starting a Task

Every agent must output:

```markdown
**TASK PLAN**
- Objective: [what is being accomplished]
- Current branch: [verified active Git branch]
- Responsible developer: [Developer 1 / Developer 2]
- Expected files: [files or modules to create, update, or delete]
- Shared contracts affected: [contracts or shared configs touched, or "None"]
- Dependencies: [dependencies on the other developer's work, or "None"]
- Integration risks: [foreseeable conflicts or cross-branch impacts, or "None"]
```

### After Completing a Task

Every agent must output:

```markdown
**TASK SUMMARY**
- [concise summary of completed work]

**FILES CHANGED**
- [created, modified, or deleted files]

**SHARED CONTRACT CHANGES**
- [interfaces or shared configurations affected, or "None"]

**VALIDATION**
- [tests/checks actually executed and observed results, plus any skipped/unavailable checks with reasons]

**INTEGRATION NOTES**
- [information, mocks, or expectations needed by the other developer, or "None"]

**KNOWN ISSUES**
- [remaining problems or edge cases, or "None"]

**STATUS**
- READY FOR REVIEW | CHANGES REQUIRED | BLOCKED

**NEXT MODEL RECOMMENDATION**
- Model: [recommended model]
- Reasoning level: [recommended level]
- Next task: [description]
- Reason: [brief explanation]
```

---

## 10. Mandatory Model Recommendation Protocol

**EVERY response from Gemini or Codex must end with a model recommendation for the next task**, using this exact format:

```markdown
**NEXT MODEL RECOMMENDATION**
- Model: [recommended model]
- Reasoning level: [recommended level]
- Next task: [description]
- Reason: [brief explanation]
```

### Suggested Model Selection

- **Gemini Hydrogen** — Small or medium implementation tasks, UI components, routine development, documentation, unit tests, straightforward bug fixes.
- **Gemini Neon** — Complex implementation, software architecture, shared contract design, cross-component debugging, integration review.
- **Gemini Carbon** — Particularly complex architecture, difficult technical investigations, high-risk code analysis, challenging integration problems.
- **OpenAI Codex** — Implementation tasks assigned to Developer 2, backend services, refactoring, automated testing, code analysis, debugging.

### Recommendation Rules

- Recommend the **smallest sufficient model and reasoning level** for the next task.
- Only recommend models available to the relevant developer; if availability is uncertain, provide a fallback.
- Agents must never claim to have automatically switched models.
- Model selection is always a human decision.

---

## 11. Development Principles

All agents must:

- Prioritize working software over unnecessary abstraction.
- Prefer modular, maintainable, and testable implementations.
- Avoid unrelated modifications.
- Preserve existing application behavior.
- Use synthetic data when appropriate.
- Keep shared dependencies explicit.
- Avoid hard-coded machine-specific paths.
- Never commit secrets.
- Follow project documentation.
- Clearly separate approved requirements from unapproved proposals.

When running automated checks (linting, type checking, unit/integration tests, builds), inspect the repository first to see what is actually configured—never assume a stack or invent commands. Do not add or modify CI workflows without explicit human authorization.

---

## 12. Demo-Driven Development

When building incremental slices or demonstrable end-to-end features, agents must:

- Prioritize working end-to-end functionality over superficial completeness.
- Keep features independently executable and testable.
- Use reproducible synthetic data where appropriate.
- Clearly distinguish real implementations from mocks, stubs, or fixtures.
- Provide graceful fallback behavior when optional components are unavailable.
- Never declare a feature integration-ready based solely on its interface or static structure without testing its actual behavior.

---

## 13. Repository Portability

Vicini may be moved to a different repository for hackathon submission.

- Keep the application portable and reproducible.
- Do not hard-code the current GitHub repository URL as an application dependency.
- Do not migrate repositories without explicit human authorization.
- Preserve honest code provenance and comply with hackathon rules.
- Never fabricate commit dates or manipulate Git history to misrepresent when work was created.

---

## 14. Human Authority

Only the human developers may approve:

- Task assignments
- Shared contracts
- Architectural decisions
- Technology stack
- Project scope changes
- Changes to protected branches
- Pull requests
- Final merges into `main`
- Repository migrations

Agents may suggest improvements, but must never autonomously redefine project requirements.
