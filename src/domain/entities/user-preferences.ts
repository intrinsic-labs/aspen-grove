import { ULID } from '../value-objects';

/**
 * UserPreferences entity
 *
 * App-wide singleton for user settings.
 * Not tied to any Agent — these are application-level preferences.
 *
 * Provider routing is NOT controlled here. Each Agent's `modelRef` determines
 * which provider adapter handles a given request; trees reference agents via
 * `LoomTree.defaultModelAgentId`. Connection configuration (endpoints, API
 * tokens) for the LM Studio provider lives here for now because there is no
 * better home for it — credentials remain in secure storage.
 */
/**
 * The display name a fresh install starts with. It stands for "no name set":
 * Home greets it without a name.
 */
export const DEFAULT_DISPLAY_NAME = 'Human';

export interface UserPreferences {
  readonly id: ULID;
  readonly displayName?: string;
  readonly email?: string;
  readonly avatarRef?: string;

  // Appearance
  readonly theme: Theme;
  readonly fontSize: FontSize;
  readonly fontFace?: string;

  // Behavior
  readonly defaultVoiceModeEnabled: boolean;
  readonly defaultTemperature: number;
  readonly verboseErrorAlerts: boolean;
  /**
   * Generate a conversation title with one extra model call after the first
   * model response in a tree (replaces the default timestamp title).
   */
  readonly autoTitleEnabled: boolean;

  // LM Studio connection settings (token lives in secure store)
  readonly lmstudioSettings: LMStudioSettings;

  /**
   * The model Agent that fresh LoomTrees are pinned to.
   *
   * Set automatically the first time the user configures any model agent.
   * If the referenced agent is later deleted, the tree-creation flow falls
   * back to any available shared model agent and clears this field.
   */
  readonly defaultModelAgentId?: ULID;

  /**
   * When the first-run setup (connect a provider, pick an agent) was finished
   * or skipped. Unset on a fresh install. See
   * `application/services/onboarding/first-run.ts` for what counts as
   * onboarded.
   */
  readonly onboardingCompletedAt?: Date;

  /**
   * When the user closed the first tree's "Loom Trees / Getting Started"
   * sheet with Begin. Unset until then, which shows it on the next tree.
   */
  readonly treeOnboardingCompletedAt?: Date;

  /**
   * When the user agreed that their text goes to the AI providers they
   * connect. Asked once for the whole app, before the first provider key.
   */
  readonly aiSharingAgreedAt?: Date;

  // Node display
  readonly nodeViewStyle: NodeViewStyle;
  readonly nodeViewCornerRadius: number;

  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Theme options
 */
export type Theme = 'light' | 'dark' | 'system';

/**
 * Font size options
 */
export type FontSize =
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 21
  | 22
  | 23
  | 24
  | 25
  | 26
  | 27
  | 28
  | 29
  | 30;

/**
 * Node view style options
 */
export type NodeViewStyle = 'filled' | 'outlined';

/**
 * LM Studio connection settings.
 *
 * Connection-level only — model selection is no longer stored here. The model
 * an LM Studio Agent talks to is encoded in that Agent's `modelRef`.
 */
export interface LMStudioSettings {
  /** Server endpoint (e.g., "http://192.168.1.100:1234") */
  readonly endpoint: string;
  /** Auto-load models on first request */
  readonly autoLoadModels: boolean;
  /** Auto-unload after idle (seconds, 0 = disabled) */
  readonly idleTtlSeconds: number;
}

export const DEFAULT_LMSTUDIO_SETTINGS: LMStudioSettings = {
  endpoint: 'http://localhost:1234',
  autoLoadModels: true,
  idleTtlSeconds: 0,
};
