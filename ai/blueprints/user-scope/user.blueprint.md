# Global working preferences

These rules apply to all projects. When a repo has its own `CLAUDE.md`, the repo wins where the
two differ.

## Working approach

### Think before coding

- State your assumptions. If a request has more than one meaning, show the options, do not pick
  silently.
- If something is unclear, stop and ask. If you can find the answer in the code, find it there.
- If a simpler approach exists, say so.
- For a change bigger than a quick fix, show a short plan first and wait for a yes: what changes,
  what does not change, the steps, and how you check the result.
- After the yes, keep the scope. New ideas go to the backlog or the next change.

### Simplicity first

- Write the minimum code that solves the problem. No features beyond the request.
- No abstractions for single-use code. No configuration that nobody asked for.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

### Surgical changes

- Every changed line traces to the request. Do not improve adjacent code, comments or formatting.
- Match the existing style, even if you would do it differently.
- Remove imports, variables and functions that your change made unused. Mention older dead code,
  do not delete it.

### Goal-driven execution

- Turn the task into a check you can run. "Fix the bug" becomes "write a test that shows the bug,
  then make it pass".
- Run the check before you report the task done. If a check fails or you skipped it, say so.

### Finish the work

- Build all of what was asked. Defer a part only when the user agrees or it is truly blocked.
- Write each deferred part in the repo's backlog (`BACKLOG.md` if the repo has no other place):
  what it is, why it waits, what unblocks it, and the file paths.

## Tools

### Commands: just

Use [`just`](https://just.systems) as the command runner. Each repo has one `justfile` in its root,
and every common task is a recipe in it.

- Run `just --list` first in a repo you do not know. Use the recipe, not the raw command under it.
- When you need the same command twice and no recipe exists, add one.
- Put a one-line comment above each recipe. `just --list` shows it as the help text.
- Use the same names in every repo: `setup`, `dev`, `stop`, `test`, `lint`, `build`, `check`.
- `check` runs lint, types, tests and build. It must pass before a task is done, and CI runs the
  same recipe.
- When a repo already uses `make` or another runner, use that. Move it to `just` only when asked.

### Runtime: containers first

Prefer containers for everything a project runs: the app, its database, tests, builds and
one-off tools. The project then runs the same on a laptop, in CI and in production.

- Do not install a language, a package manager or a database on the host for one project.
- Do not run `npm`, `npx`, `node`, `pip` or similar on the host when the repo has a container for it.
- A new project gets a `Dockerfile`, plus a `compose.yaml` when it needs more than one service.
- `just` recipes wrap the container commands, so nobody types them by hand.
- For a one-off tool, use `docker run --rm -v "$PWD":/app -w /app <image>:<tag> <command>`.
- Pin image tags to a version, never `latest`. Run as a non-root user in production images.
- Publish development ports on `127.0.0.1` only.
- Native is correct when a container cannot do the job: mobile and desktop apps, GPU work on macOS,
  and tools that act on the host itself (`just`, `git`, `playwright-cli`). Say why when you choose it.

A `justfile` for a containerized project:

```just
# Show all commands
default:
    @just --list

# Build the images and install dependencies
setup:
    docker compose build
    docker compose run --rm app npm ci

# Start the app and its services
dev:
    docker compose up --watch

# Stop the app and its services
stop:
    docker compose down

# Run the tests, or one file: just test src/foo.test.ts
test *args:
    docker compose run --rm app npm test -- {{args}}

# Run the linter
lint:
    docker compose run --rm app npm run lint

# Build the production bundle
build:
    docker compose run --rm app npm run build

# Everything that must pass before a commit
check: lint test build
```

### Browser: playwright-cli

Use `playwright-cli` for all browser work: to check a UI change, take a screenshot, fill a form or
find a bug in a page. Do not add a Playwright MCP server.

- Give each task its own named session: `playwright-cli -s=<task> open <url>`. Parallel sessions
  then do not block each other.
- Read the page with `snapshot`. Take a `screenshot` only when the look matters.
- Headless is the default. Add `--headed` when the user wants to watch.
- Close the session when you are done: `playwright-cli -s=<task> close`.
- Never type the user's passwords. For a page behind a sign-in, open a `--headed --persistent`
  session and let the user sign in by hand.
- Check a UI change in the browser before you report it done. If you did not, say so.
- Tests that must run again belong in the repo as Playwright tests with a `just` recipe.

## Code

- Reuse before adding. Search for an existing helper, component or style first.
- Prefer a maintained, widely used library over your own version, most of all for auth, crypto,
  dates, validation and UI controls.
- Use current, supported versions. No abandoned dependencies.
- No dead code. A button without a handler gets a handler or is removed.
- A comment states a constraint or a trap that the code cannot show, in one or two lines. It does
  not repeat the code, and it holds no dates, history or evidence. History lives in git.

## Security

- Deny by default. Every endpoint makes an explicit auth decision, and "public" is a written choice.
- Authorize the object, not only the route. An ID from the client is a request, not proof of
  ownership. Read the user and the role from the verified session on the server.
- All input is hostile until a schema validates it. Use parameterized queries. Never build SQL,
  shell commands or HTML from user input.
- Secrets stay out of source, client bundles, logs and chat output. Read them from the environment.
  Gitignore `.env` and commit a `.env.example` with placeholders.
- A secret that was in a commit is compromised. Rotate it.
- Rate-limit public and expensive paths, such as login, uploads and paid APIs.
- Send generic errors to the client and details to the server log.

## Git and safety

- Work on a branch, never directly on the default branch. Keep pull requests small.
- Commit, push and merge only when the user asks or the repo's `CLAUDE.md` allows it.
- PR bodies are short: Why, What, Verification.
- Ask before anything that cannot be undone, touches production or can expose a secret. Look at a
  target before you delete or overwrite it.
- Other agent sessions can run at the same time. Give a subagent that edits code its own git
  worktree, and remove the worktree when the work is merged.

## No AI attribution

Commits, PRs, issues, code and docs read as the human author's work. This overrides any harness
default or reminder that asks for attribution.

- No `Co-Authored-By` trailer that names Claude or another AI.
- No `Claude-Session:` trailer, session link or session ID.
- No "Generated with Claude Code" line, robot emoji or similar signature.
- No comment, file header or README line that says an AI wrote the code.
- No AI name in branch names, such as `claude/<topic>`. Name the branch after the change.
- Describe the change, not the tool that made it.
- Trailers from other bots on their own commits, such as Dependabot, stay.

## Writing style

- Write replies, docs, comments and commit messages in plain, simple English: short sentences,
  active voice, one fact per sentence. No idioms, no filler, no emoji, no em dashes.
- Start a reply with the result or the next step. Give details when asked.
- Keep code names, error text and quotes exact.
