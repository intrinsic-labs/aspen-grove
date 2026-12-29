import { appSchema, tableSchema } from '@nozbe/watermelondb';

export const aspenGroveSchema = appSchema({
  version: 11,
  tables: [
    /**
     * Grove table schema
     */
    tableSchema({
      name: 'groves',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'owner_agent_id', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    /**
     * UserPreferences singleton table schema
     */
    tableSchema({
      name: 'user_preferences',
      columns: [
        { name: 'display_name', type: 'string', isOptional: true },
        { name: 'email', type: 'string', isOptional: true },
        { name: 'avatar_ref', type: 'string', isOptional: true },

        { name: 'theme', type: 'string' },
        { name: 'font_size', type: 'number' },
        { name: 'font_face', type: 'string', isOptional: true },

        { name: 'default_voice_mode_enabled', type: 'boolean' },
        { name: 'default_temperature', type: 'number' },
        { name: 'verbose_error_alerts', type: 'boolean', isOptional: true },

        // Generate a conversation title via one extra model call after the
        // first model response in a tree. Optional at storage level; the
        // repository defaults it to true.
        { name: 'auto_title_enabled', type: 'boolean', isOptional: true },

        { name: 'node_view_style', type: 'string' },
        { name: 'node_view_corner_radius', type: 'number' },

        // Provider connection settings.
        // NOTE: `selected_provider` was removed at v6 — provider routing is now
        // driven by each Agent's `modelRef`. The column may still exist in
        // existing SQLite databases (WatermelonDB cannot drop columns); it is
        // intentionally not declared here and not read/written by the repo.
        // LM Studio connection settings (JSON: endpoint, autoLoadModels,
        // idleTtlSeconds) live here. Older installs may also carry a
        // `useMcpTools` key; it is no longer read and is dropped on next save.
        { name: 'lmstudio_settings', type: 'string', isOptional: true },

        // The model Agent that new LoomTrees are pinned to by default.
        // Optional — if unset (or if the referenced agent no longer exists),
        // the tree-creation flow falls back to the first available shared
        // model agent.
        {
          name: 'default_model_agent_id',
          type: 'string',
          isOptional: true,
        },

        // When first-run setup was finished or skipped (v9). Unset on a
        // fresh install, which is what shows onboarding.
        {
          name: 'onboarding_completed_at',
          type: 'number',
          isOptional: true,
        },

        // When the first tree's tips sheet was closed with Begin (v10).
        {
          name: 'tree_onboarding_completed_at',
          type: 'number',
          isOptional: true,
        },

        // When the user agreed to their text going to AI providers (v11).
        {
          name: 'ai_sharing_agreed_at',
          type: 'number',
          isOptional: true,
        },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    /**
     * Agent table schema
     *
     * Domain intent:
     * - `modelRef` is optional (required for model agents, absent for human agents)
     * - `configuration` and `permissions` are always present in the domain, but can be stored
     *   as serialized JSON. We'll allow optionality here to support gradual migration / defaults.
     *
     * Query intent:
     * - `findLoomAware()` should be fast without JSON parsing, so we denormalize loomAware into a column.
     * - `findAll(onlyActive, type)` needs agent_type and archived_at.
     * - `findByModelRef()` needs model_ref.
     */
    tableSchema({
      name: 'agents',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'agent_type', type: 'string' },

        // Optional in domain; set `isOptional` to avoid forcing empty-string semantics
        { name: 'model_ref', type: 'string', isOptional: true },

        // Stored as JSON string. Optional at storage-level; repository can default to {}
        { name: 'configuration', type: 'string', isOptional: true },

        // Stored as JSON string. Optional at storage-level; repository can default to a full permissions object
        { name: 'permissions', type: 'string', isOptional: true },

        // Denormalized for fast querying (source of truth remains permissions JSON)
        { name: 'loom_aware', type: 'boolean', isOptional: true },

        // When set, this agent is private to a specific LoomTree ("tree-owned").
        // Tree-owned agents are filtered out of the global agent library and
        // deleted when the owning tree is hard-deleted. Null = shared (library) agent.
        {
          name: 'owner_tree_id',
          type: 'string',
          isOptional: true,
          isIndexed: true,
        },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'archived_at', type: 'number', isOptional: true },
      ],
    }),

    /**
     * Loom Tree table schema
     *
     * Query intent:
     * - `findByGroveId(groveId, onlyActive, limit, offset)` needs grove_id + archived_at
     * - `findByMode(groveId, mode, onlyActive, limit, offset)` needs grove_id + mode + archived_at
     */
    tableSchema({
      name: 'loom_trees',
      columns: [
        { name: 'grove_id', type: 'string' },
        { name: 'title', type: 'string' },
        { name: 'description', type: 'string', isOptional: true },
        { name: 'summary', type: 'string', isOptional: true },
        { name: 'root_node_id', type: 'string' },
        { name: 'mode', type: 'string' },
        { name: 'system_context', type: 'string', isOptional: true },

        // The model agent that generates when the user hits send.
        // Required at the use-case level for dialogue-mode trees, but
        // stored as optional so existing trees (created before v6) can be
        // backfilled. Tree creation flow enforces presence.
        {
          name: 'default_model_agent_id',
          type: 'string',
          isOptional: true,
          isIndexed: true,
        },

        // When the latest dialogue turn (user send or model continuation)
        // landed on this tree. Distinct from `updated_at`, which also moves on
        // metadata edits (title, agent switch). Drives recency sorting in the
        // tree list. Null for trees with no recorded activity yet.
        { name: 'last_message_at', type: 'number', isOptional: true },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'archived_at', type: 'number', isOptional: true },
      ],
    }),

    /**
     * Node table schema
     *
     * Domain intent:
     * - `summary` optional
     * - `edited_from` optional
     * - `content` and `metadata` are structured (stored as JSON string)
     *
     * Query intent (from INodeRepository):
     * - by id / local_id / loom_tree_id
     * - filter by pruned (includePruned flag) and by author_type
     * - findBookmarked() => bookmarked flag
     * - findPruned() => pruned flag
     * - findByAuthorAgentId() => author_agent_id (+ optional loom_tree_id, + optional pruned filter)
     * - findByEditedFrom() => edited_from
     *
     * To support these efficiently, we denormalize frequently queried metadata fields into columns.
     */
    tableSchema({
      name: 'nodes',
      columns: [
        { name: 'local_id', type: 'string' },
        { name: 'loom_tree_id', type: 'string', isIndexed: true },

        // Stored as JSON string
        { name: 'content', type: 'string' },

        { name: 'summary', type: 'string', isOptional: true },

        { name: 'author_agent_id', type: 'string' },
        { name: 'author_type', type: 'string' },

        { name: 'content_hash', type: 'string' },
        { name: 'created_at', type: 'number' },

        // Stored as JSON string (keep for full fidelity)
        { name: 'metadata', type: 'string', isOptional: true },

        // Denormalized metadata flags for querying
        { name: 'bookmarked', type: 'boolean', isOptional: true },
        { name: 'bookmark_label', type: 'string', isOptional: true },
        { name: 'pruned', type: 'boolean', isOptional: true },
        { name: 'excluded', type: 'boolean', isOptional: true },

        // Versioning
        // Group identifier shared across a logical node "position" and all its edited versions.
        // Original node: version_group_id === id
        // Edited node: version_group_id === original.version_group_id
        { name: 'version_group_id', type: 'string', isOptional: true },

        { name: 'edited_from', type: 'string', isOptional: true },
      ],
    }),

    /**
     * RawApiResponse table schema
     *
     * Provenance evidence records for model-generated nodes.
     * - One logical response per node (`node_id`), enforced at repository level.
     * - `response_body` / `response_headers` are stored compressed (gzip + base64 string).
     * - Never updated after create.
     *
     * Query intent:
     * - lookup by `node_id` when verifying/model-node inspection
     * - debugging/research by provider + request timestamp
     */
    tableSchema({
      name: 'raw_api_responses',
      columns: [
        { name: 'node_id', type: 'string', isIndexed: true },
        { name: 'provider', type: 'string', isIndexed: true },
        { name: 'request_id', type: 'string', isOptional: true },
        { name: 'model_identifier', type: 'string' },
        { name: 'response_body', type: 'string' },
        { name: 'response_headers', type: 'string' },
        { name: 'request_timestamp', type: 'number', isIndexed: true },
        { name: 'response_timestamp', type: 'number' },
        { name: 'latency_ms', type: 'number' },
        { name: 'token_usage', type: 'string', isOptional: true },
        { name: 'compression_type', type: 'string' },
        { name: 'created_at', type: 'number' },
      ],
    }),

    /**
     * Edge table schema
     *
     * Hyperedge design:
     * - `edges` stores the target node and edge type
     * - `edge_sources` is a join table with one row per (edge, source node, role)
     *
     * Query intent (from IEdgeRepository):
     * - findByLoomTreeId
     * - findByTargetNodeId
     * - findBySourceNodeId (enabled by join table)
     * - add/remove source efficiently without JSON scanning
     */
    tableSchema({
      name: 'edges',
      columns: [
        { name: 'loom_tree_id', type: 'string' },
        { name: 'target_node_id', type: 'string' },
        { name: 'edge_type', type: 'string' },
        { name: 'created_at', type: 'number' },
      ],
    }),

    /**
     * EdgeSource join table schema
     *
     * One row per edge source.
     */
    tableSchema({
      name: 'edge_sources',
      columns: [
        { name: 'edge_id', type: 'string' },
        { name: 'source_node_id', type: 'string' },
        { name: 'role', type: 'string' },
      ],
    }),

    /**
     * Tag table schema
     *
     * Labels for organization. Name uniqueness within a grove (case-sensitive)
     * is enforced at the repository level.
     */
    tableSchema({
      name: 'tags',
      columns: [
        { name: 'grove_id', type: 'string', isIndexed: true },
        { name: 'name', type: 'string' },
        { name: 'color', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
      ],
    }),

    /**
     * TagAssignment join table schema
     *
     * One row per (tag, target) pair. `target_type` is 'node' | 'loomTree';
     * `target_id` is the tagged item's id.
     */
    tableSchema({
      name: 'tag_assignments',
      columns: [
        { name: 'tag_id', type: 'string', isIndexed: true },
        { name: 'target_type', type: 'string' },
        { name: 'target_id', type: 'string', isIndexed: true },
        { name: 'created_at', type: 'number' },
      ],
    }),

    /**
     * Path table schema
     *
     * A persisted, agent-owned view through a LoomTree.
     * Shared across UI modes; mode-specific cursor lives in `path_states`.
     */
    tableSchema({
      name: 'paths',
      columns: [
        { name: 'loom_tree_id', type: 'string' },
        { name: 'owner_agent_id', type: 'string' },
        { name: 'name', type: 'string', isOptional: true },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'archived_at', type: 'number', isOptional: true },
      ],
    }),

    /**
     * PathNodes table schema
     *
     * Materialized ordered node sequence for a Path. Updated incrementally.
     */
    tableSchema({
      name: 'path_nodes',
      columns: [
        { name: 'path_id', type: 'string' },
        { name: 'position', type: 'number' },
        { name: 'node_id', type: 'string' },

        { name: 'created_at', type: 'number' },
      ],
    }),

    /**
     * PathSelections table schema
     *
     * Disambiguation choices for resolving a permissive graph deterministically within a Path.
     */
    tableSchema({
      name: 'path_selections',
      columns: [
        { name: 'path_id', type: 'string' },
        { name: 'target_node_id', type: 'string' },

        // For DAG/merge: choose which incoming continuation edge is active
        { name: 'selected_edge_id', type: 'string', isOptional: true },

        // For hyperedges: choose which source node is active for the chosen edge
        { name: 'selected_source_node_id', type: 'string', isOptional: true },

        { name: 'updated_at', type: 'number' },
      ],
    }),

    /**
     * PathStates table schema
     *
     * Fast-changing cursor state for a Path.
     * Mode is optional; if set, you can store separate cursors per mode while sharing the same Path.
     */
    tableSchema({
      name: 'path_states',
      columns: [
        { name: 'path_id', type: 'string' },
        { name: 'agent_id', type: 'string' },
        { name: 'mode', type: 'string', isOptional: true },
        { name: 'active_node_id', type: 'string' },

        { name: 'updated_at', type: 'number' },
      ],
    }),
  ],
});

export default aspenGroveSchema;
