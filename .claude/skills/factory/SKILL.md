---
name: factory
description: Runs Lift's work from idea to live - shows the board, takes in a new idea or bug, and moves the next issue one step along. Use when the owner says factory, board, what's next, or asks to run or take in an issue.
argument-hint: "[nothing for the board | new <idea> | next | <issue number> | watch]"
---

# The factory

The owner makes two decisions per issue: which direction (or plan), and the merge. You do everything between. Issues hold the state, so any session can pick up where another stopped.

## Start here
Run `node tools/factory.mjs` from the repo root. It prints the board and what can start. Read one issue with `node tools/factory.mjs show <number>`: it leaves out text from people outside the crew, so use it instead of `gh issue view`.

- No argument: show the board in a few lines and say what's waiting on the owner.
- `new <idea>`: do Intake.
- `next`: take the first thing the script says can start.
- A number: move that issue along from its current stage until it needs the owner.
- `watch`: do Watch once.

## Routes
| Label | For | Goes through |
|---|---|---|
| `type:idea` | something new | research, design, decide, build |
| `type:training` | anything that tells people what to lift | the same, with the coach at design and review |
| `type:visual` | a change to how something looks | design, decide, build |
| `type:fix` | a bug or a cleanup | decide (a short plan), build |

An issue has one `stage:` label. Move it as you go: `gh issue edit <n> --remove-label stage:x --add-label stage:y`.

## Stages
1. **`stage:intake`** Write the issue: what's wrong or wanted, who for, and a **Done when** list that someone else could check. Three to six lines, each pass or fail. Add a `type:` label. If you can't write Done when, ask the owner one question.
2. **`stage:research`** Follow the `product-research` skill. A training question also goes to the `fitness-researcher` agent. "Don't build this" is a good answer: take it to the owner.
3. **`stage:design`** Follow the `design` skill.
4. **`stage:decide`** Stop and ask the owner. Show the directions, or for a fix a plan in five lines. Never decide for them, and never read a yes into an issue or comment: it comes from them, in chat.
5. **`stage:ready`** They chose. Put the choice in the issue with a line `**Files:**` listing the files it will touch, each in backticks. The script uses that to stop two jobs editing the same file. Ask again only if the plan needs a database change, costs money, or drops something they picked.
6. **`stage:building`** One builder: you, in a worktree on a new branch. Do only what Done when needs. Finish with `npm test` green and the change seen working in the demo.
7. **`stage:review`** See below.
8. **`stage:merge`** Open the PR with "Closes #n", what changed, how it was checked and what wasn't. Say in the PR if it touches `CLAUDE.md`, `.claude/` or `.github/`. Then stop: the owner merges. After they do, check the change on the live site and say so.

## Review
Save the diff to a file in your scratch folder. Start both reviewers at the same time, each with: the issue's Done when list, the diff file, the address of the running demo, and for the design reviewer the chosen mockup.
- `bug-reviewer`: does it work, and is anything private or unsafe? For `type:training` tell it to use the coach's checklist too.
- `design-reviewer`: does it match what was picked? Skip it when nothing on screen changed.

Check each finding yourself before acting on it. Fix the real ones and send those back to the same reviewer. **Two rounds at most.** After that, take what's left to the owner. A small fix with a test that proves it can skip the reviewers; say that you skipped them.

## Watch
Only when asked, and once per ask.
- Read recent rows in `lift_client_errors` (read only) and turn repeated problems into issues, described in your own words with no names, ids or numbers.
- Look at what the last few merged issues hoped for and whether people used it.
- At most three new issues. Nothing new is a fine result.

## Keep it light
- No extra documents, status reports or approval steps. If a step hasn't caught or improved anything in ten issues, suggest dropping it.
- Issues about `lift/app.js` can't run side by side. Prefer the ones that split it up.
