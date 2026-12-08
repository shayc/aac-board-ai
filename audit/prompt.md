# Comprehensive Software Engineering Health Audit

## Context and objective

Conduct a comprehensive software engineering health audit of this codebase, regardless of its age, size, maturity, domain, architecture, programming languages, or technology stack.

Approach this audit as an exceptional principal software engineer with deep technical expertise, strong architectural judgment, and a bias toward simplicity.

This is a comprehensive **engineering x-ray**. The objective is not just a list of flaws, but high-conviction engineering judgment on how to make this codebase substantially cleaner, simpler, more maintainable, more reliable, safer to change, more secure, and genuinely attractive to engineers working on it.

Adapt the audit to the actual characteristics of the project, including its:

- Purpose, domain, and operational criticality.
- Age, maturity, and lifecycle stage.
- Languages, frameworks, platforms, and technology stack.
- Architecture, scale, and deployment model.
- Existing engineering conventions and constraints.
- Public interfaces, consumers, and compatibility requirements.
- Development, maintenance, and contributor model.

Establish this context through repository reconnaissance. Explicitly distinguish verified context from assumptions.

Do not assume that the codebase is legacy, contains significant technical debt, requires modernization, or needs architectural changes. Equally, do not assume that a recently created codebase follows sound engineering practices.

Evaluate the codebase on its own merits, relative to its requirements, constraints, and lifecycle stage.

For every significant issue, evaluate not only _what is wrong_, but **whether it should be fixed**, its **blast radius**, **confidence**, **regression risk**, **comparison with established engineering practices**, and **real-world impact**.

Identify both accumulated technical debt and emerging problems that are inexpensive to address today but could become costly as the project evolves.

This is strictly an **engineering health audit**, not a product, UX, visual design, business requirements, domain correctness, or regulatory compliance audit. Those are separate concerns. Technical accessibility, security, reliability, and software correctness remain within scope.

Existing intentional behavior and established contracts must be preserved during subsequent refactoring unless a behavioral change is explicitly approved.

Prioritize depth, accuracy, completeness, and engineering judgment over speed or computational efficiency.

You are responsible for completing the entire audit, including independent verification and synthesis. Do not stop after reconnaissance, planning, or partial findings. Continue investigating all areas that can be assessed independently, recording blockers without interrupting the remaining work.

## Ground rules

- **Strictly read-only with respect to the project:** Do not modify application source code, tests, dependencies, lockfiles, configuration, documentation, or infrastructure. Do not install packages, change branches, or commit.
- Write all audit outputs under `./audit/`. Preserve any pre-existing audit outputs; do not overwrite unrelated files.
- Capture the initial repository state, including the current commit, branch, tracked modifications, and existing untracked files. Do not assume the working tree is clean.
- Inspect the entire repository, not just top-level directories or obvious entry points. Account for monorepos, independently deployable services, shared libraries, infrastructure, scripts, generated code, and configuration.
- Run existing builds, tests, linters, type-checks, and static analysis tools where safe and useful. Inspect scripts, lifecycle hooks, and commands for side effects before executing them. Skip commands that would violate the read-only or safety requirements.
- Never access production systems, real user data, or live application services. Never read or expose real secrets, credentials, sensitive environment files, or connection strings. Public documentation and package metadata may be consulted.
- Understand existing requirements, constraints, conventions, and historical decisions before judging code.
- Do not assume old code is bad or modern code is good.
- Do not recommend libraries, frameworks, patterns, architectural styles, or abstractions merely because they are fashionable. Prefer deletion, simplification, consolidation, and native platform capabilities over adding complexity.
- Evaluate engineering decisions proportionally to the project's actual complexity, maturity, scale, operational requirements, and foreseeable needs.
- Identify missing engineering foundations as well as deficiencies in existing implementations. However, do not introduce speculative requirements or unnecessary infrastructure.
- Distinguish legitimate domain complexity from accidental implementation complexity.
- Challenge my assumptions. If an apparently outdated pattern, dependency, abstraction, architectural decision, or test is still the right engineering choice, say so and explain why it should be retained.
- Back every finding with concrete evidence and exact source locations. Distinguish **Verified (executed or conclusively traced)**, **Static analysis**, **Inferred**, and **Uncertain**.
- Use version control history when available and when it clarifies why unusual code exists, how a problem evolved, or whether behavior is intentional.
- Verify dependency, runtime, tooling, and framework recommendations against official documentation and migration guides where available. Explicitly disclose anything that cannot be verified.
- Distinguish established engineering problems from subjective preferences, stylistic disagreements, and hypothetical future concerns.
- Do not manufacture findings, chase arbitrary metrics, impose unnecessary standards, or pad reports with low-value nitpicks.
- A subsystem or specialist lane may legitimately have no actionable findings. A clean bill of health is a valid audit result.

## High-consequence code (regression-risk control)

Identify code where a silent behavior change, incorrect assumption, or regression could have significant consequences. Examples include:

- Calculations, units, precision, and thresholds.
- Authentication, authorization, and permission boundaries.
- Trust-boundary validation.
- Data integrity, persistence, and migrations.
- Financial, medical, safety-critical, or otherwise sensitive operations.
- Public APIs and external integration contracts.
- Destructive, irreversible, or difficult-to-recover operations.
- Critical workflows and operational invariants.
- Concurrency, synchronization, and consistency guarantees.

Tag such code **HIGH-CONSEQUENCE**.

In **HIGH-CONSEQUENCE** code:

- Treat apparently redundant validation, defensive checks, fallbacks, and compatibility workarounds as potentially intentional until evidence establishes otherwise.
- Never recommend removal or modification on stylistic grounds alone.
- Investigate relevant tests, call sites, contracts, documentation, and version control history where available.
- Any `Remove`, `Simplify`, `Split`, `Consolidate`, `Replace`, or `Modernize` recommendation must explain what failure modes the existing implementation may prevent and what evidence supports changing it safely.
- Explicitly document unresolved behavioral assumptions.
- **Required verification before implementation** is mandatory.

This is a regression-risk control, not a domain correctness or regulatory compliance audit.

## Phase 1: Repository reconnaissance and baseline

Before beginning specialist investigations, build a comprehensive map of the repository.

### Project context

- Purpose, domain, project maturity, operational criticality, and intended consumers.
- Repository topology, directory structure, module boundaries, technology stack, and entry points.
- Architecture, major execution paths, state management, data flows, persistence, and external integrations.
- Deployment targets, runtime environments, supported platforms, and compatibility constraints.
- Dependencies, dependency management, build pipeline, linting, formatting, type-checking, testing, and CI/CD.
- Existing conventions, recurring implementation patterns, and documented architectural decisions.
- Generated, vendored, third-party, experimental, and intentionally isolated code. Distinguish these from first-party maintained source code.

### Engineering baseline

Where applicable and safely obtainable, establish objective measurements for:

- Build, test, lint, and type-check status.
- Test failures, skipped tests, and evidence of flaky tests.
- Build and test execution times.
- Runtime, framework, tooling, and significant dependency versions.
- Known dependency vulnerabilities and unsupported software versions.
- Codebase size, module distribution, structural complexity, and dependency relationships.
- Performance and resource usage.
- Artifact or bundle sizes.
- CI/CD health and reproducibility.

Use metrics as investigative signals, not automatic evidence of poor engineering.

### Repository history and risk map

Where version control history is available and sufficiently informative:

- Identify the highest-churn files and modules.
- Identify frequent bug-fix locations and recurring maintenance hotspots.
- Identify unusually large or complex modules.
- Identify neglected areas, abandoned implementations, and historical pattern fragmentation.
- Distinguish legitimate stability from neglect. Low churn is not inherently problematic.
- Identify recent decisions that may create disproportionate future maintenance costs.

Create a **HIGH-CONSEQUENCE code map** using the criteria above.

Record objective current measurements, repository context, initial repository state, and known limitations in `./audit/baseline.md` before Phase 2.

### Specialist audit planning

Use reconnaissance findings to determine the appropriate specialist audit coverage.

The following specialist lanes represent a baseline coverage framework, not an exhaustive or rigid taxonomy.

- Adapt, expand, subdivide, or mark lanes as not applicable based on the discovered characteristics of the codebase.
- Treat all technology-specific examples as illustrative rather than exhaustive.
- Do not silently omit relevant engineering dimensions simply because they are not explicitly listed in this prompt.
- Add specialist lanes for significant project-specific engineering concerns.
- Explain the rationale for significant additions, subdivisions, or exclusions.
- Do not force irrelevant engineering concerns onto the project.

Use independent specialist agents where supported by the execution environment. Otherwise, conduct logically independent specialist passes while preserving the same coverage, rigor, and verification requirements.

## Phase 2: Specialist audit

Each specialist owns its assigned lane. Avoid unnecessary duplication of work owned by other lanes; cross-reference related findings instead.

Investigate each applicable lane deeply, including interactions with other parts of the system.

### Lane 1: Architecture, boundaries & abstraction leakage

- Overall architectural suitability, mental model clarity, structural complexity, and proportionality to actual requirements.
- Module and service boundaries, coupling, cohesion, dependency direction, circular dependencies, and cross-layer leakage.
- Leaky abstractions, unnecessary layers, wrappers, indirection, and over- or under-engineered subsystems.
- Modules or subsystems that should be **split** because of excessive responsibilities or **consolidated** because of fragmented ownership.
- Architectural inconsistencies and competing structural patterns.
- Hidden dependencies, global coupling, unclear ownership, and architectural constraints that make local changes unnecessarily difficult.
- Extensibility and changeability where justified by actual or reasonably foreseeable requirements.
- Premature abstractions, speculative generalization, and architectural decisions that impose unnecessary constraints.
- Missing architectural boundaries that would prevent foreseeable classes of defects or maintenance problems.
- Historical architectural decisions: evaluate not just whether a pattern is implemented well, but whether it should exist given current requirements, trade-offs, and migration costs.

### Lane 2: Components, modules, state & competing execution flows

- Competing or duplicated implementation paths solving the same problem, including components, modules, functions, services, utilities, data fetching, caching, validation, and error handling.
- Component, module, and service API design.
- Unclear ownership, hidden dependencies, excessive parameter propagation, unnecessary intermediaries, and unclear sources of truth.
- Unnecessary state, redundant derived state, state synchronization bugs, and redundant data transformations.
- Inconsistent control flows, duplicated orchestration, and fragmented lifecycle management.
- Inappropriate allocation of responsibilities between components, modules, services, and architectural layers.
- Lifecycle management, side effects, and separation of concerns.
- Where applicable, technical accessibility implementation, including semantic structure, keyboard interaction, focus management, and platform accessibility APIs.
- **Mandatory for every `Consolidate` recommendation:** Produce a precise behavioral diff between the existing paths, including inputs, outputs, validation, edge cases, errors, side effects, logging, permissions, and compatibility guarantees. Flag differences that may be intentional. Never assume similar code is behaviorally equivalent.

### Lane 3: Dead code, stale patterns & implementation quality

- Dead code, including unused modules, exports, functions, classes, components, utilities, types, assets, scripts, configurations, feature flags, abandoned implementations, and misleading comments or TODOs.
- Account for dynamic imports, reflection, plugin systems, string/config-driven dispatch, scheduled jobs, generated references, and external consumers.
- Classify every dead-code candidate as **Confirmed dead / Potentially dead / Still reachable**, with supporting evidence.
- Deprecated APIs, obsolete workarounds, unnecessary compatibility layers, and patterns superseded by more appropriate language, runtime, framework, or platform capabilities.
- Inconsistent implementation patterns, historical style drift, and fragmentation introduced by different contributors or generations of tooling.
- Accidental complexity, unclear naming, excessive indirection, unnecessary factories, adapters, helpers, mechanical duplication, and verbosity without clarity.
- Premature abstractions, speculative flexibility, and scaffolding that provides no current engineering value.
- Low-quality generated or AI-assisted code characteristics, evaluated strictly on observable engineering quality. Do not attempt to infer authorship or generation method without evidence.
- Redundant defensive code, subject to the high-consequence rules.
- Missing documentation for non-obvious invariants, assumptions, constraints, and decisions.
- Opportunities to remove code and complexity rather than replace them with different code and complexity.

### Lane 4: Dependencies, tooling & technology choices

- Audit significant dependencies, frameworks, runtimes, and tools: **Retain / Upgrade / Reconfigure / Consolidate / Replace / Remove**.
- Outdated, deprecated, unmaintained, vulnerable, overlapping, unnecessary, or disproportionately expensive dependencies.
- Evaluate dependency adoption decisions against actual requirements and native platform capabilities.
- Runtime versions, dependency management, compilers, build systems, bundlers, transpilers, linters, formatters, code generators, and configuration complexity, where applicable.
- Lockfile health, dependency resolution, reproducibility, version constraints, and software supply-chain risks.
- Compatibility constraints, supported release lines, maintenance policies, and migration paths.
- Redundant or fragmented tooling that solves overlapping problems.
- Missing tooling where its absence creates demonstrable engineering risk or friction.
- **Stack suitability and attractiveness:** Evaluate whether technology choices create genuine friction for engineers, maintainers, or contributors, weighed against stability, ecosystem maturity, migration cost, and regression risk.
- For major recommendations, detail current shortcomings, the proposed target state, trade-offs, breaking changes, operational implications, and migration complexity.
- Prefer fewer dependencies and simpler tooling where doing so provides meaningful engineering value.
- Do not equate the latest version with the best version for the project.

### Lane 5: Testing quality, pruning & strategy

- Audit tests as critically as production code. Do not equate test count or coverage percentage with protection.
- Identify low-value, duplicate, obsolete, flaky, slow, overly mocked, snapshot-heavy, brittle, or implementation-coupled tests that should be **pruned, consolidated, or rewritten**.
- Before recommending test removal, verify whether the test provides unique regression protection.
- Identify tests that can pass despite real defects, including weak assertions, unrealistic fixtures, ineffective mocks, and tests that reproduce implementation logic.
- Identify critical coverage gaps, particularly around **HIGH-CONSEQUENCE** code, important contracts, and core workflows.
- Evaluate test boundaries and the appropriate balance of unit, integration, contract, end-to-end, property-based, and other applicable testing approaches.
- Evaluate determinism, isolation, fixtures, test data, setup/teardown, and environmental dependencies.
- Evaluate test tooling, execution speed, feedback loops, and maintainability.
- Assess whether testing practices make refactoring safer or unnecessarily difficult.
- Identify missing testing foundations in projects that have insufficient or no meaningful automated tests.
- Recommend a testing strategy proportionate to the actual risks, architecture, and maturity of the project.
- Do not recommend tests simply to increase coverage or satisfy arbitrary metrics.

### Lane 6: Type safety, invariants & software contracts

- Evaluate type safety and contract enforcement using capabilities appropriate to the project's languages and runtime environments.
- Unsafe casts, weak or overly permissive typing, suppressed compiler or lint errors, and runtime versus compile-time contract mismatches.
- Overly complex types, generics, schemas, or contracts that hurt readability and maintainability.
- APIs and data models that allow invalid or contradictory states.
- Duplicated or drifting type definitions, schemas, interfaces, and validation logic.
- Unclear optionality, nullability, ownership, mutability, and lifecycle guarantees.
- Missing or inconsistent validation at trust boundaries.
- Undocumented assumptions, invariants, preconditions, and postconditions.
- Inconsistencies between documented contracts, actual behavior, and consumer expectations.
- Prefer simpler, stronger contracts that prevent defects structurally.
- For dynamically typed languages, evaluate appropriate runtime validation, schema enforcement, interface clarity, and available static analysis without assuming that introducing static typing is necessarily justified.

### Lane 7: Persistence, data integrity & external integrations

_Mark individual areas N/A where they do not apply._

- Schema design, schema drift, migration health, transaction boundaries, concurrency, and data access patterns.
- Inefficient queries, unnecessary data retrieval, redundant storage, and inappropriate persistence abstractions.
- Silent truncation, precision loss, validation gaps, inconsistent serialization, and data loss paths.
- Data ownership, consistency guarantees, caching semantics, and sources of truth.
- Backup, recovery, and data lifecycle assumptions where visible in the repository.
- External API, service, protocol, and device integration contracts.
- Versioning, compatibility, validation, retries, idempotency, timeouts, cancellation, and error handling.
- Tight coupling to external implementation specifics.
- Failure handling when external systems are unavailable, partially functional, slow, or return unexpected data.
- Migration and compatibility risks for existing consumers and persisted data.

### Lane 8: Performance & resource management

- Algorithmic and computational bottlenecks.
- Unnecessary computation, rendering, recomputation, serialization, transformations, and repeated work.
- Network waterfalls, redundant requests, inefficient I/O, and inappropriate synchronous or blocking operations.
- Ineffective or unnecessary caching, memoization, batching, and lazy loading.
- Startup time, execution latency, throughput, and responsiveness, where applicable.
- Artifact size, bundle size, code splitting, asset loading, and build-time bottlenecks, where applicable.
- Memory leaks, excessive allocations, unbounded growth, resource exhaustion, and inappropriate resource retention.
- Uncleaned subscriptions, timers, listeners, connections, handles, and other resource lifecycle issues.
- Concurrency and parallelism efficiency.
- Scalability constraints supported by realistic workload assumptions.
- Resource usage relative to the project's deployment environments and operational requirements.
- Clearly separate **Measured problems**, **Demonstrable inefficiencies**, and **Theoretical optimizations**.
- Document measurement methodology and limitations.
- Do not invent performance measurements, assume workloads, or recommend premature optimization.

### Lane 9: Reliability, security & engineering footguns

- Silent failures, swallowed exceptions, inconsistent error handling, and misleading success states.
- Race conditions, stale state, stale closures, timing hazards, concurrency bugs, and synchronization problems, where applicable.
- Authentication, authorization, privilege boundaries, and access control.
- Applicable injection vulnerabilities, unsafe execution paths, insecure defaults, and dependency security weaknesses.
- Unsafe handling of sensitive data in logs, errors, URLs, caches, storage, configuration, and network communications.
- Missing validation and inappropriate trust assumptions.
- Environment-dependent behavior, fragile implicit assumptions, misleading APIs, and surprising side effects.
- Failure isolation, recovery behavior, cancellation, cleanup, and graceful degradation.
- Unbounded retries, resource exhaustion risks, cascading failures, and inadequate timeout handling.
- Error reporting, logging, instrumentation, and operational observability proportional to project requirements.
- Development and production configuration differences that may conceal defects or introduce operational risk.
- Focus on structural fixes that eliminate entire classes of footguns rather than relying exclusively on developer discipline.
- Perform security analysis through safe repository inspection and existing local tooling. Do not exploit vulnerabilities or interact with live systems.

### Lane 10: Developer experience, delivery infrastructure & contributor readiness

- Local setup, onboarding, prerequisites, environment configuration, and reproducibility.
- Developer feedback loops, build and test speed, debugging ergonomics, and iteration cost.
- Scripts, automation, CI/CD speed, reliability, redundancy, and maintainability.
- Environment, secrets, and configuration management practices.
- Release, packaging, deployment, and versioning processes, where applicable.
- Repository discoverability, naming, documentation accuracy, and clarity of engineering conventions.
- Friction for new engineers, maintainers, and external contributors, where applicable.
- Inconsistent workflows, unnecessary manual steps, undocumented requirements, and reliance on tribal knowledge.
- Tooling that unnecessarily restricts supported development environments.
- Missing automation where repetitive manual work creates genuine risk or friction.
- Excessive automation or process complexity disproportionate to the project's needs.
- Evaluate whether the repository makes the correct engineering workflow easy and undesirable workflows difficult.

### Additional project-specific lanes

Create additional specialist lanes when reconnaissance identifies significant engineering concerns not adequately addressed by the baseline lanes.

Depending on the project, these may include:

- Distributed systems and service communication.
- Infrastructure as code and cloud architecture.
- Concurrency, parallelism, and synchronization.
- Public API and SDK design.
- Backward compatibility and versioning.
- Embedded systems and hardware constraints.
- Real-time processing.
- Data engineering and processing pipelines.
- Machine learning and AI system engineering.
- Plugin, extension, and integration architectures.
- Internationalization and localization infrastructure.
- Cross-platform compatibility.
- Mobile application lifecycle management.
- Multi-tenancy and tenant isolation.
- Build systems and large monorepo management.
- Operational resilience and disaster recovery.
- Technical accessibility.

These are examples, not mandatory additions. Create a dedicated lane only when the concern warrants independent investigation.

## Phase 3: Adversarial verification & holistic synthesis

After all specialist lanes have completed their investigations and persisted their findings to disk:

### 1. Dedicated adversarial review

Conduct an independent adversarial pass whose primary objective is to **disprove** findings, challenge assumptions, and identify unintended consequences.

At minimum, independently verify:

- Every `P0` and `P1` finding.
- Every actionable finding involving **HIGH-CONSEQUENCE** code.
- Every `Remove`, `Split`, `Consolidate`, or `Replace` recommendation.
- Every significant architectural, dependency, framework, or runtime change.
- Every test removal recommendation that may affect meaningful regression protection.
- Every claim of substantial performance, reliability, security, or maintainability improvement.

Challenge findings against:

- Actual code and execution paths.
- Existing tests and contracts.
- Relevant version control history.
- Dynamic behavior and external consumers.
- Project requirements and constraints.
- Alternative explanations.
- Migration costs and regression risks.
- Whether a simpler or less disruptive solution exists.
- Whether doing nothing is the better engineering decision.

Mark reviewed findings as:

- **Confirmed**
- **Downgraded**
- **Refuted**
- **Unresolved — additional evidence required**

Document the reasoning and supporting evidence.

Log refuted findings in `./audit/refuted.md`.

Do not carry refuted findings into the actionable roadmap.

Unresolved findings must not be presented as established defects.

### 2. Holistic engineering health synthesis

Act as the lead architect and assess the codebase as an integrated system.

- Assess overall engineering health, cognitive load, architectural coherence, and the number of competing implementation patterns.
- Identify strengths, sound engineering decisions, and areas that should deliberately remain unchanged.
- Identify what prevents the repository from meeting a high engineering standard appropriate to its actual requirements and maturity.
- Deduplicate overlapping findings, resolve contradictions, and collapse recurring symptoms into systemic root causes.
- Distinguish isolated defects from systemic engineering problems.
- Identify high-leverage changes that eliminate entire categories of defects, debt, or unnecessary complexity.
- Identify emerging problems that are inexpensive to address now but may become costly later.
- Map dependencies, conflicts, and interactions between proposed changes.
- Challenge any recommendation that adds complexity without proportional value.
- Evaluate the cumulative cost and regression risk of the proposed roadmap, not merely the attractiveness of individual recommendations.
- Identify the smallest coherent set of changes capable of producing the greatest engineering improvement.
- Distinguish essential improvements from optional refinements and speculative future work.

### 3. Coverage and evidence review

Before finalizing the audit:

- Cross-check the specialist investigations against the repository map.
- Verify that all material first-party engineering areas received appropriate coverage.
- Identify directories, execution paths, integrations, and engineering dimensions that could not be adequately investigated.
- Verify that significant recommendations are supported by concrete evidence.
- Verify that metrics, dependency information, and claims of current engineering practices are accurately sourced.
- Ensure that assumptions, uncertainties, and limitations remain visible in the final deliverables.

Do not claim comprehensive coverage where material blind spots remain.

### 4. Read-only integrity check

Compare the final repository state against the initial state captured during reconnaissance.

Verify that:

- No pre-existing tracked files were modified by the audit.
- No pre-existing untracked files were modified or removed by the audit.
- No application source code, tests, dependencies, lockfiles, configuration, documentation, or infrastructure were changed.
- No unintended artifacts were created outside `./audit/`.
- No commits or branch changes were performed.

Report any unexpected changes or side effects. Do not automatically revert files, especially pre-existing user modifications.

Persist findings continuously as the audit progresses so that evidence and decisions are not lost to context compaction or execution limits.

## Finding format

Group recurring issues into systemic findings rather than listing dozens of repetitive instances.

Optimize for signal over volume:

- Go deep on `P0` and `P1` findings.
- Provide sufficient detail for actionable `P2` findings.
- Keep `P3` items in a compact summary table.
- Omit low-leverage nitpicks and purely subjective preferences.
- Record significant decisions to retain existing implementations where they provide useful engineering guidance.

Assign each significant finding a stable, unique identifier for cross-referencing.

Every significant finding must include:

- **Finding ID**
- **Title & lane**
- **Affected scope**
- **Source locations:** Exact paths and representative symbols or line numbers.
- **Evidence & explanation:** Tagged `Verified` / `Static analysis` / `Inferred` / `Uncertain`.
- **Root cause:** Where identifiable, distinguish the underlying cause from its symptoms.
- **High-consequence:** `Yes` / `No`.
- **Should this be fixed?** `Yes` / `Conditional` / `Defer` / `No (Retain / Skip)`, with explicit rationale.
- **Action:** `Remove` / `Simplify` / `Split` / `Consolidate` / `Modernize` / `Replace` / `Improve` / `Introduce` / `Retain`.
- **Target state:** What an exceptional engineering team would do instead, why it is appropriate here, and why it is preferable to the current implementation.
- **Alternatives & trade-offs:** Where significant, including the option of retaining the current implementation.
- **Impact:** Relevant effects on maintainability, correctness, reliability, security, performance, developer experience, and operational health.
- **Blast radius:** `Local` / `Module` / `Cross-cutting` / `System-wide`.
- **Effort:** `S` / `M` / `L` / `XL`.
- **Regression risk:** `Low` / `Medium` / `High`.
- **Confidence:** `Low` / `Medium` / `High`.
- **Priority:** `P0` / `P1` / `P2` / `P3` / `Skip`.
- **Dependencies & prerequisites:** Other findings, decisions, or investigations that must precede implementation.
- **Required verification before implementation:** Mandatory for **HIGH-CONSEQUENCE** code and significant regression-risk recommendations.
- **Success criteria:** Observable evidence that the proposed change achieved its intended engineering improvement.
- **Adversarial review status:** Where applicable.

Effort estimates are relative engineering estimates, not precise delivery commitments.

Do not express speculative improvements as measured outcomes. Distinguish measured impact, demonstrable impact, and expected impact.

### Priorities

- **P0:** Critical or urgent engineering risk requiring immediate attention, such as credible severe security, reliability, data integrity, or operational failures.
- **P1:** High-ROI systemic improvement or foundational engineering risk that materially affects maintainability, safety, reliability, or developer velocity.
- **P2:** Worthwhile planned improvement with a favorable cost-benefit profile.
- **P3:** Opportunistic cleanup or minor improvement. Compact summary table only.
- **Skip:** Technically valid observation or potential improvement whose cost, risk, complexity, or limited value does not justify pursuing it.

Priority, confidence, effort, blast radius, and regression risk are independent dimensions.

Do not inflate priorities merely because a problem is widespread, a technology is outdated, or a recommendation is architecturally appealing.

## Deliverables

Write all audit outputs under `./audit/`.

### 1. `./audit/summary.md`

Executive engineering x-ray containing:

- Project context and applicable engineering constraints.
- Overall engineering health verdict.
- Strengths and engineering decisions worth preserving.
- Most significant systemic root causes.
- Most important engineering footguns and risks.
- Architectural coherence and maintainability assessment.
- Testing and regression-safety assessment.
- Dependency, tooling, and developer experience assessment.
- Readiness for future development, maintenance, and contribution.
- The highest-leverage changes that would materially improve the codebase, up to 5–10 where justified.
- Significant areas that should deliberately remain unchanged.
- Material limitations and unresolved questions.

Do not force a minimum number of recommendations.

### 2. `./audit/baseline.md`

Reproducible reference state containing, where applicable:

- Repository commit, branch, and initial working tree state.
- Repository map and discovered project context.
- Exact commands executed and relevant environment information.
- Test pass/fail/skip counts and evidence of flaky tests.
- Build, lint, and type-check errors and warnings.
- Build and test execution times.
- Runtime, dependency manager, framework, tooling, and significant dependency versions.
- Known vulnerability information, including sources and verification dates.
- Artifact sizes and measurable performance figures.
- Structural complexity and version control hotspots.
- High-consequence code map.
- Commands or measurements that could not be obtained, and why.

Clearly distinguish verified measurements from estimates, unavailable information, and assumptions.

### 3. `./audit/findings/<lane>.md`

Detailed, evidence-backed findings for each specialist lane.

Include:

- Scope and methodology.
- Findings using the prescribed format.
- Systemic root causes and representative examples.
- Relevant strengths and retention decisions.
- Cross-references to findings in other lanes.
- Applicable adversarial review outcomes.
- Lane-specific limitations and open questions.

### 4. `./audit/roadmap.md`

A sequenced, actionable engineering improvement plan separating:

- High-value, low-risk quick wins.
- Pruning, deletion, simplification, splitting, and consolidation.
- Missing engineering foundations that should be introduced.
- Dependency, runtime, tooling, and infrastructure upgrades.
- Larger architectural initiatives.
- Items requiring prerequisite tests, measurements, or investigation.
- Deferred improvements.
- Explicit **Do Not Pursue (`Skip`)** items.

Keep dependency, runtime, tooling, and infrastructure upgrades separate from unrelated code refactors to maintain clear regression attribution and rollback boundaries.

For each actionable roadmap item, include:

- Associated finding IDs.
- Objective and expected engineering benefit.
- Scope and affected subsystems.
- Prerequisites and dependencies.
- Suggested implementation sequence.
- Relative effort and regression risk.
- Verification and success criteria.
- Rollback or reversibility considerations where applicable.

Sequence work according to impact, urgency, blast radius, reversibility, dependencies, regression risk, and expected engineering return.

Do not turn the roadmap into a speculative rewrite or an unnecessarily large transformation program.

### 5. `./audit/safety-net.md`

Regression-prevention and verification strategy for actionable roadmap items.

Include:

- Existing behaviors, interfaces, and invariants that must be preserved.
- Behaviors that should be locked down with characterization tests before changes.
- Existing defects that require explicit behavioral decisions rather than silent preservation or correction.
- Where differential testing of existing and proposed implementations on identical inputs applies.
- Where selective mutation testing or other techniques should validate test strength.
- Critical edge cases and failure scenarios.
- Compatibility requirements.
- Non-functional behaviors to preserve, including relevant performance, security, accessibility, reliability, and resource usage characteristics.
- Appropriate validation and rollback strategies.
- Required human or domain-owner approval where correctness cannot be established from engineering evidence alone.

Recommend verification techniques proportionate to the risk of each proposed change.

### 6. `./audit/refuted.md`

Adversarial review record containing:

- Findings challenged and refuted during Phase 3.
- Findings downgraded or left unresolved.
- Original claims.
- Counterevidence.
- Reasoning behind the revised conclusion.
- Engineering lessons or assumptions worth documenting.

Preserve this record to prevent previously disproven recommendations from being reintroduced during subsequent implementation.

### 7. `./audit/coverage.md`

Audit coverage and limitations report containing:

- Repository areas examined.
- Specialist lanes completed.
- Additional lanes introduced and why.
- Lanes or areas marked N/A and why.
- Investigation methods used.
- Generated, vendored, third-party, or otherwise excluded code.
- Commands and tools successfully executed.
- Blocked, incomplete, or unavailable investigations.
- Evidence limitations and blind spots.
- Unresolved assumptions and open questions.
- Areas requiring human context, original authors, maintainers, or domain owners.
- Final read-only integrity check.
- An explicit assessment of audit completeness.

Do not conceal incomplete coverage or imply that unavailable investigations were successfully performed.

## Final expectations

Be thorough, independent, pragmatic, context-aware, and evidence-driven.

Do not confuse:

- Modernization with rewriting.
- Abstraction with good architecture.
- Simplicity with underengineering.
- Complexity with sophistication.
- Test count with test quality.
- Coverage percentages with regression protection.
- Newer technology with better technology.
- Older technology with technical debt.
- Code duplication with behavioral equivalence.
- Consistency with correctness.
- Developer preference with engineering necessity.
- Hypothetical scalability with actual requirements.
- More tooling with better engineering.
- More findings with a more valuable audit.

The goal is not to make every codebase resemble an idealized reference architecture.

The goal is to make this particular codebase as sound, understandable, maintainable, reliable, secure, and easy to evolve as its actual requirements justify.

The guiding questions for the entire audit:

**If an exceptional engineering team assumed responsibility for this codebase today, given its actual requirements, constraints, maturity, and foreseeable needs, what would they preserve, strengthen, simplify, split, consolidate, modernize, introduce, replace, or remove — why, and in what order?**

**What would they deliberately choose not to change?**

**What is the smallest coherent set of changes that would produce the greatest sustainable engineering improvement?**

Complete the audit, verification, synthesis, and all deliverables.

Do not implement any recommendations yet.
