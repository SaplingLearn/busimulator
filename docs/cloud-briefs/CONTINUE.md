# Going on with a job that was begun on another computer

The branch exists on origin with the work so far; the builder was stopped only because that computer was overloaded. You take over.
1. `git fetch origin && git checkout -b <branch> origin/<branch>`, then `git merge origin/campus-round-six` if it is not in yet. Where a conflict is in a generated file (public/models, public/data, except ground.json and other sources), take campus-round-six's and bake again. In source files keep BOTH intentions: campus-round-six holds a teammate's newer work (insides, furnished rooms, a town round the map, cover, sports fields, new river bridges), which must not be undone.
2. Read the log and diff of the branch, its survey note in refs/survey, and the notes named in the brief. Do not start over; do not repeat research that is written down.
3. Everything else as in README.md: finish, look at it, test only what your change touches (README.md), write docs/reports/<branch>.md, commit sources only, push only this branch.
Paths like `work/<name>` in older notes are on the other computer and not available.
