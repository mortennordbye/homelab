# user-scope blueprint

A `CLAUDE.md` for the home directory. Claude Code loads `~/.claude/CLAUDE.md` in every session, so
these rules apply in all projects. The file has no placeholders.

It sets the working approach, the tools (`just` for commands, containers for the runtime,
`playwright-cli` for the browser), a short security baseline, git rules, no AI attribution and the writing style. For
the `CLAUDE.md` of one repo, use [`../claude-md/`](../claude-md/) instead.

## Install

Give Claude Code this prompt:

```text
Read https://raw.githubusercontent.com/mortennordbye/homelab/main/ai/blueprints/user-scope/README.md
and follow "Steps for Claude" to install the blueprint in my home directory.
```

## Steps for Claude

1. Download the file with `curl`, so the text stays exact:
   `https://raw.githubusercontent.com/mortennordbye/homelab/main/ai/blueprints/user-scope/user.blueprint.md`
2. Show the user a short summary of the rules, and wait for a yes.
3. If `~/.claude/CLAUDE.md` does not exist, save the file there. If it exists, make a backup beside
   it, then merge. Keep the user's own rules, and ask when a rule conflicts.
4. Check the tools with `just --version`, `docker compose version` and `playwright-cli --version`.
   List what is missing, and install it only after a yes:
   - `just`: `brew install just`, or the [package for the system](https://just.systems/man/en/packages.html)
   - containers: Docker Desktop, Colima or Docker Engine, as the user prefers
   - `playwright-cli`: `npm install -g @playwright/cli@latest`. It needs Node.js on the host.
5. Install the browser skill for all projects: `playwright-cli install --skills --global`
6. Turn off the attribution that Claude Code adds by itself. Merge this into
   `~/.claude/settings.json` and keep all other settings:

   ```json
   {
     "attribution": {
       "commit": "",
       "pr": "",
       "sessionUrl": false
     }
   }
   ```

7. Tell the user to start a new session. `/memory` then lists `~/.claude/CLAUDE.md`.
