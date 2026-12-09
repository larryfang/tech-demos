---
name: digest-check
description: Verify Agent Skill files against published SHA-256 digests (sha256:{hex}) before a host loads them.
---

# Digest check

Each skill entry lists every file with `uri`, `size`, and `digest`. Digests are SHA-256 of the **raw bytes**, formatted `sha256:` plus 64 lowercase hex characters (SEP-2640).

When a host reads a file (`resources/read` / `SkillsClient.read`):

1. The file must appear in the entry (`unlisted` is a hard fail).
2. Byte length must equal `size`.
3. SHA-256 of those bytes must equal `digest`.
4. For `SKILL.md`, parsed YAML frontmatter must match the entry field-for-field.

A mismatch means **do not load the skill**. This lab’s **Tamper** button mutates a working copy so you can watch verification fail without rewriting the published folder.

See [references/HASH.md](references/HASH.md) for the hash format.
