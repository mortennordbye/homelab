# ai/

AI-related work that lives inside the Homelab repo: Claude skills, self-contained AI projects, and the prompts and blueprints that support them.

## Layout

| Subtree      | Purpose                                                                            |
| ------------ | ---------------------------------------------------------------------------------- |
| `skills/`    | Claude skills in `SKILL.md` format (with optional `assets/` scripts and templates) |
| `projects/`  | Self-contained AI experiments and apps (FastAPI services, RAG pipelines, bots…)    |
| `prompts/`   | Reusable prompt library that spans projects                                        |
| `blueprints/`| Copy-and-fill scaffolds for new projects (e.g. a starter `CLAUDE.md`)               |

## Conventions

- **Every leaf has a `README.md`** stating what it is and how to run/invoke it.
- **No model weights committed.** `.gguf`, `.bin`, `.safetensors` and friends are gitignored under `ai/`.
- **Containerize everything runnable.** Match the rest of the repo — no native `node`/`python` execution on the laptop; use Docker or `make` targets.
- **Secrets via ExternalSecrets** if a project is deployed to the cluster. Otherwise `.env.example` only — never commit a real `.env`.
- **Project names are kebab-case** and descriptive (`claude-pr-reviewer`, not `bot1`).

## Relationship to the rest of the repo

- Deployed AI workloads land in `k8s/talos/apps/<name>/` like any other app; `ai/projects/<name>/` holds the source and Dockerfile.
