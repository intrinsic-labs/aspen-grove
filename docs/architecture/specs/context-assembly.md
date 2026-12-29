# Context Assembly — Specification

> How context is assembled for LLM completion requests: system context combination, message ordering, exclusion filtering, and truncation.

**Status**: Approved
**Related**: [Context & Memory](../../domain-language/context-memory.md), [LLM Provider](../contracts/llm-provider.md), [Core Entities](../model/core-entities.md)

---

## Overview

Context assembly transforms a path through a Loom Tree into a completion request. The process differs between Dialogue Mode (messages array) and Buffer Mode (concatenated document), but both share core concepts.

---

## System Context Combination

System context can be configured at two levels:

- **Agent-level**: `Agent.configuration.systemPrompt` — applies to all interactions with this agent
- **Tree-level**: `LoomTree.systemContext` — applies to all interactions within this tree

When both exist, Agent-level comes first, then Tree-level. This puts more specific (tree-level) instructions closer to the actual conversation.

### Provider Handling

Providers with native system prompt support receive combined context in the dedicated field. Providers without support receive it as the first message or injected per provider conventions.

---

## Multi-Source Edge Handling

Most edges have a single source with role `primary`. Multi-source edges support complex generation scenarios like multimodal prompts.

### Edge Source Roles

| Role | Purpose | Assembly Behavior |
|------|---------|-------------------|
| **Primary** | Main content in conversation flow | Becomes the main message content |
| **Context** | Supplementary reference (e.g., an image) | Included before primary as reference |
| **Instruction** | Per-generation directives | Appended to system context |

When an edge has multiple sources, they are processed in order: Instruction → Context → Primary.

**MVP Note**: Multi-source edges with mixed roles are an advanced feature. Most edges will be single-source with role `primary`.

---

## Exclusion Filtering

Nodes are excluded from context if any of the following are true:

- `node.metadata.excluded` is true (explicitly excluded)
- `node.metadata.pruned` is true (soft-deleted)
- Node is reached via an `annotation` edge (unless explicitly included)

---

## Dialogue Mode Assembly

1. Traverse the active path from root to current position
2. Filter out excluded nodes
3. Combine system context (Agent + Tree + any Instruction sources)
4. Convert each node to a message based on `authorType`: human → `user`, model → `assistant`, system → `system`. A system node stays in place on the path and goes out as a `system` message (OpenAI-compatible chat completions, which OpenRouter and LM Studio both take), as Latent Spaces sends it. The combined system context still goes out once, first, as the request's system prompt; a system node whose text equals the agent prompt or the tree context is dropped so it isn't sent twice.
5. Merge consecutive same-author nodes into single messages (two system nodes merge; a system node never merges into a user or assistant turn)
6. Estimate tokens and apply truncation if needed

---

## Buffer Mode Assembly

Buffer Mode differs from Dialogue Mode in key ways:

| Aspect | Dialogue Mode | Buffer Mode |
|--------|---------------|-------------|
| Output format | Messages array | Single document string |
| Role distinctions | user/assistant | None (continuous text) |
| System context | Included by default | **Excluded by default** |

In Buffer Mode the tree's system context is the base mode prompt. It goes only to models that aren't base models, as their system message; see [Base Mode](./buffer-mode.md#base-mode-any-chat-model).

### Assembly Steps

Implemented by `assembleBufferContext` (`src/application/services/buffer/`).

1. Traverse the active path (with version resolution per [Buffer Mode spec](./buffer-mode.md)). Only `continuation` edges are followed, so annotation nodes never appear.
2. Filter out nodes with `metadata.excluded` or `metadata.pruned`. Nodes with no text (such as the invisible empty root) contribute nothing and take no protected slot. Text nodes give their text, mixed nodes the concatenation of their text blocks, image and audio nodes nothing.
3. Concatenate the remaining node text exactly once and verbatim. No whitespace, labels, markdown rendering, caret marker or assistant template is added.
4. Append the working buffer (uncommitted text) verbatim.
5. If a prefix was explicitly opted in (`includeSystemPrefix`) and is non-empty, put it first followed by one blank line (`"\n\n"`). Otherwise there is no prefix. Default agent instructions are never added.
6. Estimate tokens with the existing `estimateTokens` and truncate if needed.

The prompt budget is `maxContextTokens - max(maxTokens, 1024)`: the output reserve is the requested length, and at least the 1024-token default.

### Buffer Truncation

If the whole prompt exceeds the budget, one contiguous run of whole nodes is removed from the middle and replaced by a single marker, the exact string `"\n\n[... part of the document omitted ...]\n\n"`. The first four and last four eligible nodes, the prefix, the working buffer and the marker are protected; as many nodes after the first four as fit are kept, and the count of dropped nodes is returned as `droppedNodeCount` so it can be shown before sending, outside the document. A node is never split. If the protected parts alone exceed the budget (including a document of eight or fewer nodes that does not fit), assembly throws `ContextAssemblyError`: `systemContextTooLong` when the prefix alone is too long, `contextExceedsLimit` otherwise. The two strings above are the only bytes assembly ever adds.

---

## Truncation Strategies

When context exceeds the model's limit, one of three user-configurable strategies applies.

### `truncateMiddle` (Default)

Preserves the beginning and end, removes from the middle. System context and the most recent nodes (configurable, default 4) are always kept. A truncation marker indicates where content was removed.

**Best for**: Long conversations where early setup and recent context both matter.

### `rollingWindow`

Keeps only the most recent content that fits. Oldest content is discarded entirely.

**Best for**: Chat-like interactions where only recent context matters.

### `stopAtLimit`

Refuses to truncate — returns an error if context exceeds the limit. User must manually reduce context by excluding nodes or switching models.

**Best for**: Research use cases where every node matters; provenance-critical conversations.

### Guarantees

Regardless of strategy:
- System context is never truncated (error if it alone exceeds limit)
- At least one message is always included
- Truncation is transparent via output flags

---

## Token Estimation

Tokens are estimated using a conservative heuristic (~4 characters per token for English). A configurable buffer (default 1024 tokens) is reserved for the model's response.

Actual token usage varies by model and is recorded in the RawApiResponse after generation.

---

## User Preferences

| Setting | Default | Description |
|---------|---------|-------------|
| `truncationStrategy` | `truncateMiddle` | Which strategy to use |
| `minimumRecentNodes` | 4 | Always preserve at least this many recent nodes |
| `tokenBuffer` | 1024 | Reserve tokens for model response |

These can be configured at app level or overridden per tree.

---

## Loom-Aware Extensions

For loom-aware agents (after v1), additional context is assembled beyond the base process described above. See [Loom Tools: Context Assembly](./loom-tools/context-and-execution.md#context-assembly-for-loom-aware-agents) for:

- Per-node metadata (localId, author, timestamps, connections) inline with each message
- System-level loom context (tree info, position, permissions) at end of context
- Recent action trace (compressed)
- Loom-aware addendum to system prompt

---

## Related Documentation

- [Context & Memory](../../domain-language/context-memory.md) — Domain concepts
- [Core Entities: Edge](../model/core-entities.md#edge) — Edge source roles
- [Buffer Mode](./buffer-mode.md) — Buffer Mode specifics
- [LLM Provider](../contracts/llm-provider.md) — Completion request format
- [Loom Tools](./loom-tools/README.md) — Loom-aware agent tools and context