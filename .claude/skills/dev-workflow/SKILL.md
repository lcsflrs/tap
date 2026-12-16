---
name: dev-workflow
description: Use when the developer starts or resumes a development task that will change code (a feature, bugfix or refactor), in any wording ("work on this task", "implement X", "fix this bug", "do issue #12", "build this"), or types /dev-workflow. Not for questions, investigations, code reviews, support analysis, or a one-line edit the developer dictates exactly.
argument-hint: "[task description, backlog story (US-NN), issue number, or 'resume <slug>']"
---

# Dev Workflow

Task: $ARGUMENTS

The developer's attention is spent once, at the start. **Talk** with them until nothing only they can answer is open, get one go, then **Run** alone to a **Handover**.

Write everything the developer reads in Brazilian Portuguese: messages, the Brief, the Handover, docs and commit messages. These instructions stay in English.

This skill is the developer's own instruction. Where a Superpowers skill says to wait for the human, pick a model or save a doc somewhere else, the Run section decides.

The task's files (`context.md`, `decisions.md`, the plan) live in `<notes>/work/<slug>/` when the project names a notes folder, otherwise in `.superpowers/dev-workflow/<slug>/` in the worktree, created with a `.gitignore` holding `*` so nothing in it is committed. Resuming a task: read `context.md` and `decisions.md` first, then continue from the step they show.

A task named as a backlog story (`US-NN`) starts from `docs/backlog/US-NN-*.md`: its acceptance criteria are the first draft of "Verified by".

## Quota

This runs on a Pro plan: usage is the scarce resource, and a run can be cut off by the limit at any point.

- The session does the work. A subagent is dispatched only where the Run table names one: each dispatch re-reads the codebase from zero.
- Keep your context small: read the part of a file you need, send long build and test output to a file and read its tail.
- `context.md` always shows the current step, so a fresh session can resume after a cut-off. Update it before every dispatch and after every step.
- A skipped review or check is never silent: it goes under "Not done" in the Handover with the reason.

## Confidence

Applies in every phase, to you and to what you relay from subagents.

Every load-bearing claim, recommendation, assumption and decision carries a confidence and its basis. Load-bearing means: if it is wrong, what gets built or what the developer decides changes.

```
A duplicate order.payment-requested debits the wallet only once (85, read: the payment consumer's dedupe by eventId, not run)
→ 100: publish the same envelope twice to tap-eda.events and check the wallet balance changed once
```

- The number is 0-100. The basis is one of `ran` (you executed or observed it), `read` (you read the source, name it), `inferred`, `assumed`.
- Only `ran` supports 95 or more.
- Below 90, add the `→ 100:` line: the check that would settle it.
- If you can run that check yourself, run it now and report the result instead of the gap.

## Phase 1: Talk

Talk replaces the conversation of superpowers:brainstorming. Do not invoke that skill for this task.

1. **Find before you ask.** Read the task, the code, the data and the logs. Facts are yours to find. In Tap that includes `AGENTS.md`, the ADRs in `docs/adr/`, `docs/servicos-e-eventos.md` for who emits and consumes each event, and the canonical docset in `repos/order/docs/`.
2. **List the unknowns.** Before proposing anything, list what you would need to know to build this that nobody has told you. Sort every item into one pile:

   | Pile | What goes in | What the developer sees |
   |---|---|---|
   | Asking | Only the developer can answer, your answer is under 90, and it changes what gets built | A question |
   | Assuming | Your answer is 90 or higher, or it is cheap to change later | The assumption, with confidence. No question: they veto if it is wrong |
   | Found | You looked it up | The fact, with confidence |

3. **Send one message, in this order:**
   - **Asking**: numbered, most consequential first. Each question carries your recommended answer and its confidence, worded so "yes" accepts it.
   - **Assuming**: one line each.
   - **Found**: only the facts that shape the build, one line each.
4. Repeat 1-3 with their answers until Asking is empty. "I don't know" moves the item to Assuming with your answer.
5. **Close with the Brief**, then stop and wait:

   ```
   Brief: <one line: what will exist when this is done>
   Size: small | standard | large, because <one reason>
   Approach: <2-4 lines>, and the alternative you rejected
   Settled with you: <their decisions>
   Assuming: <the Assuming pile, with confidence>
   Out of scope: <what you will not touch>
   Verified by: <the check that will prove it works>
   Dispatches: <how many subagents this run will use, from the Size table>
   Go?
   ```

Their "go" is the approval every later gate asks for. It binds you only to what the Brief lists under "Settled with you": the approach stays yours to change, as a logged decision. At go, save the Brief to the task's `context.md`. If Asking was empty from the start and the size is small, post the Brief and start Run in the same turn.

A large task: in the Brief, propose splitting it into standard-sized tasks, each its own run, and name the first one. Run it as one task only if the developer says so.

## Phase 2: Run

Keep a task list with one item per step. Until the Handover, end a turn only to wait for a subagent you dispatched, saying in one line what you are waiting for, or to stop and ask as described below.

| Size | When | Documents | Dispatches |
|---|---|---|---|
| small | One sensible approach, a handful of files, no data, schema or protocol change | None. The Brief is the design | 1: `reviewer` on the diff |
| standard | Everything else | One file: the plan, with the design as its first section | 2: `reviewer` on the plan, `final-reviewer` on the change |
| large | Two or more of: a Prisma migration, a change to a gRPC contract in repos/contracts or to an event's payload, a new saga step or compensation, more than about ten tasks, a real choice between architectures | Same one file, design section first | 2, same as standard |

A third dispatch, a `reviewer` on the fix diff, is added only when the review of the change found something that had to be fixed.

| Step | How | Size |
|---|---|---|
| 1. Design | Write what a builder could plan from without the developer: intent, goals and non-goals, constraints, the approach and the rejected alternative, each decision and whose it was. For every new or changed event, command or saga step, name the producer, the consumers, how each consumer dedupes by `eventId`, the compensation if a later step fails, and what happens when the broker is down, the message arrives twice or out of order, or the saga times out. A decision that changes the architecture gets a new ADR in `docs/adr/`; a pattern that diverges from `repos/order/docs/` updates that docset first (AGENTS.md). It is the `## Design` section after the plan header | standard, large |
| 2. Plan | superpowers:writing-plans | standard, large |
| 3. Review the plan | One `reviewer` agent on the one file. Fix what it finds | standard, large |
| 4. Implement | Yourself. Small: superpowers:test-driven-development. Standard and large: superpowers:executing-plans, whose ledger makes the run resumable | all |
| 5. Review the whole change | The repo's pre-PR review skill if its AGENTS.md names one. Then small: one `reviewer` on the diff. Standard and large: the `final-reviewer`, as the Final Review of executing-plans. Fix Critical and Important findings yourself in one pass, each with a test that failed first, then one `reviewer` on the fix diff only | all |
| 6. Verify | Make the history follow the commit rules in AGENTS.md: one commit per distinct change a reviewer can read alone (a config switch, a removal, a separate fix), each fix or test squashed into the commit it fixes. Never squash distinct changes into one. On intermediate commits run only the fast tests: `bun run --cwd repos/<service> test` for each service touched (run `bun run kernel:build` first when `repos/kernel` changed). On the final commit run what CI runs, from the root: `bun run prisma:generate`, `bun run contracts:verify`, `bun run lint`, `bun run typecheck`, `bun run format:check`, `bun run build`, `bun run test`. When the change touches a migration, an event flow or a gRPC contract, also boot it: `bun run dev:up`, `bun run db:migrate`, the touched services, and `bun run smoke:grpc` for contract changes. Skip the final run when its tree equals the already-verified tree. Then run superpowers:verification-before-completion on the result | all |
| 7. Handover | Read [handover.md](handover.md) now and follow it | all |

Give every reviewer the paths of the Brief, the plan and the decision log, and the exact diff range. Leave `model` and `effort` out of the calls to `implementer`, `reviewer` and `final-reviewer`: the definitions carry them, and a value in the call overrides them.

The `implementer` agent is an offload, not the default: dispatch it for one plan task only when doing it yourself would flood your context (a mechanical change across many files). Read its diff yourself afterwards. Count it in the Handover.

Opus beyond the `final-reviewer` is spent in one case: a task or a fix that failed twice on Sonnet goes to one `implementer` call with `model: opus`.

### Where Superpowers says otherwise

| The skill says | Do this |
|---|---|
| Any skill: the human partner picks the approach or approves the design | The go was that. Continue |
| writing-plans: "Please review the plan" and "Which execution approach" | The `reviewer` agent reviews. The method is inline, executing-plans. Continue |
| writing-plans: the self-review is "not a subagent dispatch" | Do the self-review, then dispatch the `reviewer` |
| executing-plans: dispatch the final reviewer with an explicit, most capable model | Dispatch `final-reviewer` with the review package, the plan, the Brief and the decision log, and no `model` |
| executing-plans: "Do not dispatch a re-review" | One `reviewer` on the fix diff, when the fix pass changed anything |
| executing-plans: list "Rulings I made" and "Deferred minors" in your final message | The Handover carries them: the decisions table and "Not done" |
| executing-plans: delete this plan's workspace | Move it to `notes/sdd/` in the task's folder |
| executing-plans: use finishing-a-development-branch | Skip it. Continue at step 6. Never push |
| Any other point where a skill says to ask your human partner | Apply "Deciding without the developer" |

### Status updates

After each of steps 3, 4 and 5, send this, append it to the task's `context.md`, and keep working in the same turn:

```
Step <n> of 7 done: <what now exists>.
Review: <n> findings, <n> fixed, <what is left or "none left">.
Decisions on my own so far: <n>, lowest: <decision> (<confidence>).
Dispatches so far: <n> of <n planned>.
Next: <step>.
```

### Deciding without the developer

When something comes up that Talk did not cover, first try to settle it yourself: read, run, measure. If it is still open, decide, log it, continue.

Log each decision the moment you make it, in the task's `decisions.md`: the decision, the alternative you rejected, confidence and basis, the `→ 100` check, and what it costs to reverse. Copy into it every `Ruling:` from the executing-plans ledger and every choice listed in an implementer's report file.

What the Brief lists under "Settled with you" is the developer's: never reverse it. When a finding or a fact only makes it questionable, build it as decided and raise it in the Handover.

Stop and ask in two cases only. The first: something under "Settled with you" has become unworkable. The second: all three of these are true:

1. Only the developer can answer it.
2. Your best answer is under 70.
3. A wrong answer is expensive: more than about an hour of rework, or something that leaves your branch (data in a shared database, messages already published to RabbitMQ, a shared remote).

Before you stop, finish every step that does not depend on the answer. Then ask in one message, in the Asking format from Talk. An action that the developer's standing rules gate (pushing, posting, deleting, deploying) is never yours to decide: it goes to the Handover as a next step.
