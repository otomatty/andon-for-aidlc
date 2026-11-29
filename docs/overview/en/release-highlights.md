# aidlc-workflows release highlights

This guide summarizes selected improvements from the upstream CHANGELOG. The latest release notes are [2.11.5](releases/2.11.5.md), following [2.11.4](releases/2.11.4.md). [All releases](changelog.md) includes the complete entries, with fixes and upgrade instructions, from the bundled source revision.

## 2.11.5

[2.11.5, released November 25, 2026](releases/2.11.5.md), retains State Version 8 and the 33-stage base graph.

| Area | What changed |
| --- | --- |
| Plan questions and approvals | Reply with the plan name or say “go ahead” in your own words, even from another chat. The request starts with the settings you supplied. Asking for a fix and to go on takes one approval. A combined gate shows open findings from every stage it covers. |
| Setup and updates | An older `aidlc config` leaves a project set up on a newer release untouched, exits 5 and points to the update. Opening work set up on a newer release also gives update instructions. First setup in a Git repository lists the files to commit for the team. |
| Team Units | `/aidlc unit pin` checks for conflicts with main before showing the merge question. If there is a conflict, it lists the affected files and the steps to resolve it. |
| Mockups and Unit planning | Refined Mockups runs for projects with a UI on classic and workshop plans. Units Generation reads the mockups and flags stories no Unit exposes and screens no Unit builds. |
| Implementation and checkpoints | The developer builds from the whole approved code plan. Files brought in by a teammate's commit via `git pull` are excluded from the build changes. A Unit checkpoint shows unresolved findings from earlier stages and accepts “Approve it as it is” for eligible failed checks. |
| Knowledge base | HTML pages are read as text, with tables converted to Markdown. Previously added pages are read again on the next `/aidlc knowledge sync`. |

Changes that affect scripts are listed below. See the [2.11.5 release notes](releases/2.11.5.md#script-compatibility) for conditions and exit codes.

- An older `aidlc config` exits 5 without changing a project set up on a newer release.
- `aidlc unit pin` exits 1 for a Unit that conflicts with main. With Git older than 2.38, the check still happens at land.
- Help for `aidlc system workspace-sync` only prints usage. The command rejects unknown flags and words. `aidlc engine worktree purge`, `restore`, `list` and `info` also reject stray words.
- On Claude Code and Codex CLI, `aidlc engine plugin sync` exits 0 in a project with no installed plugins and nothing composed.
- `aidlc doctor --json` and `--quiet` can count more warnings, and `status` can become `warning`. On Kiro, `aidlc config models --quiet` adds model warning lines, and `--json` adds `agentModels`.

Andon targets 2.11.5 for installs and updates. It uses the new harness names in the Kiro setup, update and rollback commands, with “Kiro” and “Kiro CLI (V2)” as the display names. Review status and progress reflect jumps that preserve team Unit work and reopens that include skipped stages. Unit diaries are excluded from artifact counts. When opened in a Git worktree, Andon follows the main checkout's space and work. The new Doctor diagnostics are available in Japanese.

## 2.11.4

[2.11.4, released November 13, 2026](releases/2.11.4.md), retains State Version 8 and the 33-stage base graph.

| Area | What changed |
| --- | --- |
| Kiro | `aidlc config --harness kiro` sets up one harness for Kiro IDE and Kiro CLI on the v3 engine. Use `--harness kiro-v2` for Kiro CLI on the V2 engine. `kiro-ide` still works. `aidlc config --yes` refreshes the harness the project already uses. |
| Team handovers | Sharing with `/aidlc unit share`, claiming a Unit, committing and publishing an approved Unit, and the lead's review, merge and push each take one question at the handover. The integration branch comes from a `- **Integration branch**: <name>` line under Way of Working. |
| Knowledge base and Inception | The knowledge base reads Word, Excel and PDF files without extra tools. Inception puts questions that the documents already answer into one first question for confirmation or correction, with each answer, source and a short quote. |
| Plans, rules and implementation | The `infra` plan runs 15 stages, including Code Generation and Build and Test. The Practices Discovery gate shows which rules approval adds to `project.md`. A code plan uses an `Adds:` line for a new table or field that no requirement calls for. |
| Unit records and troubleshooting | Each Unit's diary lives at `construction/<unit>/<stage>/memory.md`. `/aidlc-issue-report` gathers run records locally with sensitive details replaced. |

Changes that affect scripts are listed below. See the [2.11.4 release notes](releases/2.11.4.md#script-compatibility) for details.

- Pass `--harness kiro-v2` for Kiro CLI (V2). The stored ID `kiro` still means Kiro CLI (V2). Use `--harness kiro-ide` when refreshing Kiro from a copy of 2.11.3 or earlier. `aidlc plugin build kiro` builds for the shared Kiro harness.
- A `copilot -p` job that allows or denies AI-DLC commands by name uses `shell(.aidlc/bin/aidlc-engine)`.
- Before running `aidlc unit` without an agent, add the `Integration branch` line to `team.md` or `project.md`. Unit commands handle help and unknown arguments explicitly. Pin and land fail if dependencies have yet to land on main, and pin JSON returns `evidence.reviewers_approved_over_concerns` as an array of `{stage, findings}` objects.
- `aidlc system rollback` and `aidlc system versions install` and `prune` take no action for help or unknown flags. Help for `aidlc engine runtime` and `aidlc engine plugin list|sync` also prints usage only.
- `aidlc engine intent add-repo` requires `--url` or a `repos.json` entry for an unlisted repository that is absent locally. `aidlc engine knowledge onboard` handles every supplied path, exits nonzero if the batch exceeds the limit or adds nothing, and includes `not_added` in JSON.
- Unattended runs hold system package installs that no approved plan names on finished or archived work too. The `infra` plan grows from 13 stages to 15.
- Workflow warnings can set `status` to `warning` in `aidlc doctor --json`, appear in `data.checks` and count toward `--quiet`. `aidlc engine gen runners --check` fails for a missing Reverse Engineering runner and passes for a project's own skill on a disabled stage.

## 2.11.3

[2.11.3, released November 4, 2026](releases/2.11.3.md), retains State Version 8 and the 33-stage base graph.

The native `aidlc` is built with Bun 1.4.4, which fixes CVE-2026-111497, an out-of-bounds write in the Brotli decoder Bun bundles. A native `aidlc` 2.11.2 or earlier has that decoder built in, and upgrading Bun on its own does not replace it: run `aidlc update`, and move a project pinned to an older release with `aidlc config --pin 2.11.3`. With the default settings, AI-DLC hands the decoder only its own release downloads over HTTPS. A team that sends metrics to an `http://` collector (`AIDLC_METRICS_ENDPOINT`) should move that collector to `https://`. On the copy channel, update Bun to 1.4.4 or newer.

Words stay as they were typed. The plan question and the record keep quote marks and backslashes, and a `$` or a backtick in a reason, a pick or a request is recorded as written. On Windows, with Claude Code's Git Bash, apostrophes stay beside a `!`, `$`, quote or backtick. A message another Claude session sends into the chat no longer answers a gate, and numbered choices use a plain ` - `. After Request Changes, the re-review goes through the first time. Ticking plan steps during the build no longer asks for plan approval again. Work parked at Code Generation no longer holds up other requests in the project. The Approval & Handoff and Feedback & Optimization gates no longer offer the choices nothing carried out. Finished work can take further stages by switching plan, and everything already approved stays approved.

Side-by-side builds, under Guard Policy strict, take a change asked for in the main checkout and keep it when the Units land. A file Git ignores and does not track no longer asks for the plans again, and no longer stops a landing or the stage's completion. Team Units work end to end with an agent, from a claim through publish, pin, one merge question, landing and a plain `git pull`. A system package install nobody asked for waits for a go-ahead before it runs. AI-DLC makes no hard links, so the same commands work on an exFAT drive. It asks for opencode 1.18.29 or newer, or OpenCode 2. Every line that starts or restarts Kiro CLI names the engine (`kiro-cli --v3`, or `kiro-cli --v2` in a project set up with `--harness kiro`). On Windows, a native install adds `aidlc.exe`, and `aidlc` hands arguments on as they were typed.

Run `aidlc update`, then `aidlc config --yes` per project; open work carries on. Copy users replace the complete `runtime/<harness>/` tree from `aidlc-copy-runtime-2.11.3.tar.gz`. Three changes affect scripts: on Windows, once 2.11.3 has written `aidlc.exe`, an earlier release's `install.ps1` or `aidlc uninstall` no longer installs or fully removes that release, so switch with `aidlc use <version>`; a system package install that no approved plan names is held in unattended runs too, so install those CI tools before AI-DLC starts; and `aidlc config runtime --check` for opencode fails with an opencode 1 older than 1.18.29.

## 2.11.2

[2.11.2, released October 28, 2026](releases/2.11.2.md), retains State Version 8 and the 33-stage base graph.

Replies are read in the person's own words at every question and from any chat, and the record keeps the reply each decision was made on; a key or password typed in the chat is masked in the committed record. The learnings step asks only when the person corrected the agent in that stage. Far fewer gates end in a question with no way on, under Guard Policy strict too, and the review summary says which open findings Approve accepts as risk. Plan switches, skips, undos, jumps and `--single` runs carry on from where the work stands, and Requirements Analysis and Domain Design can offer "Approve, and add <Stage> next".

A workspace of many repositories reaches Reverse Engineering's gate, asking once before reading ten or more repositories nobody named, and `/aidlc intent add-repo <name>` adds a repository at any stage. Side-by-side builds start from the person's own branch, land back on it and bring their record edits home. Code Generation names any file the person brought that the build changed or deleted, with the git command to put it back; Build and Test owes four files every run, with the other test instructions only at the strategies that call for them. `aidlc config --yes` asks nothing at a terminal, and `aidlc doctor` says how old an update check is and warns, naming the machine, when the work ran in another clone.

Run `aidlc update`, then `aidlc config --yes` per project; open work carries on. Copy users replace the complete `runtime/<harness>/` tree from `aidlc-copy-runtime-2.11.2.tar.gz`. Three changes affect scripts: a copied project's own `config` with no `--from` on a machine that also has a native `aidlc` now needs `--download` or `--from`; a script or CI job that drives AI-DLC sets `AIDLC_UNATTENDED=1`; and on Claude Code an Amazon Bedrock answer goes to the git-ignored `.claude/settings.local.json`, so a script reads the profile from `aidlc config providers --show --json` instead of `harness.json`.

## 2.11.1

[2.11.1, released October 20, 2026](releases/2.11.1.md), retains State Version 8 and the 33-stage base graph.

Code kept in a git worktree, a clone, a submodule or a monorepo package now reaches Code Generation's approval question; where the review cannot see the code, the question says `AI-DLC found no source changes under <where it looked>` once and the person approves as usual. With Guard Policy off, a build carries on after the chat compacts. Going back from the open Code Generation gate goes through on the first ask. A person who pauses in their own words is not pushed on, and a park names the way back. The plan question waits for the person's reply before work starts, and a plan of two or more Units asks once who builds them (Just me, or Several teams).

Plugins someone else builds carry their author's own names (`<name>@<catalogue>`); AI-DLC's own plugins share one `aidlc-plugins` catalogue that stays put across updates, and plugins compose without Bun on Cursor and Kiro IDE. A project on any release from 2.8.0 refreshes without stopping. AI-DLC's status line is the person's choice, asked once. `install.sh` and `aidlc uninstall` take an opt-in `--allow-root`, and a project's `.env` no longer reaches the engine.

Run `aidlc update`, then `aidlc config --yes` per project; open work carries on. Copy users replace the complete `runtime/<harness>/` tree from `aidlc-copy-runtime-2.11.1.tar.gz`. Plugin users in Claude Code or Codex add AI-DLC's plugin catalogue once with `/plugin marketplace add <folder>` or `codex plugin marketplace add <folder>`. Scripts that build or install plugins AI-DLC does not ship must use `<name>@<catalogue>` instead of `aidlc-<name>@aidlc-plugins`.

## 2.11.0

[2.11.0, released October 8, 2026](releases/2.11.0.md), retains State Version 8 and the 33-stage base graph.

New work starts leaner: outside `enterprise`, Guard Policy is off and the new `collaborators` setting is off, so each stage runs with its lead agent only (`/aidlc --collaborators on` brings the support agents back). The engine asks for Plan Approval and asks about an approved plan once; `express` and `poc` ship with it off. Replies are read in the person's own words from any chat, a bare `/aidlc` carries on with open work, and requests such as `--skip`, `--add`, a scope change or a Construction setting are done at once with the way back. Finished Units stay finished across those changes. A composed plan belongs to its piece of work and writes no scope file unless saved.

`aidlc config` now runs beside open work and keeps the team's own files (`.claude/settings.json`, `.codex/config.toml`, `opencode.json`, and one `.gitignore` block after the team's rules). A tool whose hooks never run stops at the first message with its own setup step. On Windows, `install.ps1` in a UAC-elevated window warns and asks instead of refusing.

Run `aidlc update`, then `aidlc config --yes` per project; open work carries on. Copy users replace the complete `runtime/<harness>/` tree from `aidlc-copy-runtime-2.11.0.tar.gz`, which needs Bun 1.3.8 or newer.

## 2.10.0

[2.10.0, released September 24, 2026](releases/2.10.0.md), retains State Version 8 and the 33-stage base graph.

Eligible new solo workflows use serial, unit-major Construction with verified Unit checkpoints. Verification uses the recorded, human-authorized command; existing workflows retain their recorded policy. Parallel execution uses explicit stage-major/swarm settings and verified batch checkpoints.

Guard Policy replaces Change Control and supports strict, relaxed and off. Human approval gates and Unit ownership remain mandatory. Legacy names remain readable for this release. Non-colliding harnesses can coexist, share neutral onboarding, and keep the current provider unless Bedrock is selected. Intent-scoped Bolt worktrees avoid name collisions; parked attempts restore exact bytes and Doctor shows recovery commands.

Refresh between workflows. Run `aidlc update`, then `aidlc config --yes` and `aidlc doctor` per project. Refresh each installed harness with `aidlc config --harness <name> --yes`. Copy users replace the complete `runtime/<harness>/` tree from `aidlc-copy-runtime-2.10.0.tar.gz`.

## 2.9.0

[2.9.0, released September 15, 2026](releases/2.9.0.md), keeps State Version **8** and the **33-stage** base graph. New Classic intents use 18 stages through Build and Test. Existing Classic intents keep their recorded graph; use `workshop` for the prior 26-stage route (`--test-strategy standard` restores the Standard test floor).

| Change | Effect |
| --- | --- |
| Classic v1 ceremony | One human approval per stage; advisory reviews, sensors and learnings on, skeleton and summary confirmation off |
| Atomic intent settings | Apply depth, testing, review, change control and three ceremony switches together; invalid values reject the whole command |
| Intent archive | Retire unfinished work without deleting its record, then unarchive when needed |
| Commit provenance | Attribute committed paths to reviewed Units, classify drift and missing evidence, and report the trust basis |
| On-demand autonomy | Grant or revoke Construction autonomy while preserving the first approval, Unit Plan Approval and failure stops |
| Install and models | Separate Bun copy assets; no provider question on Kiro; balanced effort is medium for all three groups |
| Review retries | Use the current ordinal after rejection to avoid false budget-exhaustion stops |

## 2.8.2

[2.8.2, released September 10, 2026](releases/2.8.2.md), fixes summary confirmations, review-findings diagnostics, and Unit lifecycle handling. It includes the native installation and hook fixes in [2.8.1](releases/2.8.1.md). State Version remains 8, with 33 stages.

| Release | Improvement | Effect |
| --- | --- | --- |
| [2.8.2](releases/2.8.2.md) | Summary confirmation tolerates a decorative divider before Assumption Confirmation | Appending the section no longer invalidates an unchanged confirmed summary; substantive edits still require confirmation |
| [2.8.2](releases/2.8.2.md) | Malformed review-findings rows report their cell count and expected columns | Missing or surplus cells can be corrected without guessing which column was omitted; malformed rows still block review completion |
| [2.8.2](releases/2.8.2.md) | Wave stages reject serial Unit start, pause, and resume | The engine preserves state and audit and directs callers to `unit complete --wave`; switching back to unit-major leaves remaining units completable |
| [2.8.1](releases/2.8.1.md) | Fix native setup defaults, same-version updates, and Cursor/Copilot hook routing | Enter accepts setup defaults, current installs pass integrity checks under normal umasks, and native hook adapters receive the right arguments and emit valid Cursor allow responses |

The [2.8.6 entry](releases/2.8.6.md) is retained upstream as superseded development history. No 2.8.6 release was published; 2.8.2 was the intended release at that time. The current bundled target is 2.11.5.

## 2.8.0

[2.8.0, released September 8, 2026](releases/2.8.0.md), consolidates the 2.7.x cycle. Runtime behavior is unchanged from 2.7.2. State Version remains 8, with 33 stages.

| Release | Improvement | Effect |
| --- | --- | --- |
| [2.8.0](releases/2.8.0.md) | New minor baseline for the 2.7.x fixes | Version output and release archives use 2.8.0; existing 2.7.2 records need no migration |
| [2.7.2](releases/2.7.2.md) | Tag-bound release identity and versioned runtime archives | Installers check source identity and SHA-256, with signed attestation verification when a compatible GitHub CLI is available |
| [2.7.1](releases/2.7.1.md) | Fix solo Plan Approval deadlock | The Stop hook's read-only probe no longer invalidates approval, allowing Code Generation to begin |

## Earlier milestones

| Release | What changed |
| --- | --- |
| [2.7.0](releases/2.7.0.md) | Consolidated 2.6.x: 33 stages, Domain and Contract Design, Classic/Express scopes, stronger approval and review checks, focused CodeKB rescans |
| [2.6.124](releases/2.6.124.md) | New state writes use project-relative root and worktree paths, avoiding machine-specific absolute paths in shared records |
| [2.6.120](releases/2.6.120.md) | Focused rescans preserve unrelated CodeKB content and reject concurrent source/store changes |
| [2.6.116](releases/2.6.116.md) | Questions consult previously recorded answers before asking again |
| [2.6.115](releases/2.6.115.md) | Bounded, trust-marked document input for existing vision and requirements documents |
| [2.5.0](releases/2.5.0.md) | Pipeline and mob collaboration modes, recorded contributions and explicit unresolved dissent |
| [2.4.0](releases/2.4.0.md) | Reviews seek defects using tests, acceptance criteria and contracts as evidence |
| [2.3.0](releases/2.3.0.md) | Plugins add stages and contribute outputs, inputs and sensors to existing stages |
| [2.2.0](releases/2.2.0.md) | Adaptive Workflows and `/aidlc compose` propose task-specific stage plans for human approval |
| [2.1.0](releases/2.1.0.md) | Spaces, multiple intents and per-clone audit shards replace the flat workspace layout |
| [2.0.0](releases/2.0.0.md) | Optional LLM review before human approval, plus Kiro IDE support |
| [0.1.0](releases/0.1.0.md) | Initial public release: five phases, 32 stages, expert agents, approval gates and resumable records |

## Upgrading

Run `aidlc update`, then `aidlc config --yes` in each project and `aidlc doctor`. To pin the release, use `install.sh --version 2.9.0` or `install.ps1 -Version 2.9.0`. Manual-copy users replace the complete `runtime/<harness>/` tree from `aidlc-copy-runtime-2.9.0.tar.gz` and use Bun. Migrate scripts from the removed standalone `aidlc-utility.ts change-control` route to `aidlc engine config set change-control <strict|relaxed>`. Unknown `config-change` flags now fail. Pre-2.9 reviews remain `unverifiable` for commit provenance until their next Unit review writes committed evidence. See the [2.9.0 entry](releases/2.9.0.md) and [installation guide](guide/18-install-and-lifecycle.md).

The version badge identifies the bundled documentation, independently of the framework installed in the selected workspace and the AIDLC Guide extension version.
