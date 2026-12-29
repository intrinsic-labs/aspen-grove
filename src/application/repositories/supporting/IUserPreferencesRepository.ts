import {
  FontSize,
  LMStudioSettings,
  NodeViewStyle,
  Theme,
  UserPreferences,
} from '@domain/entities';
import type { ULID } from '@domain/value-objects';

/**
 * Repository interface for UserPreferences persistence operations.
 * Infrastructure layer implements this contract.
 *
 * UserPreferences is a singleton — exactly one record exists per app installation.
 */
export interface IUserPreferencesRepository {
  /**
   * Retrieves the UserPreferences record, creating it with defaults if not exists.
   * Guarantees a record always exists after this call.
   */
  get(): Promise<UserPreferences>;

  /**
   * Updates UserPreferences fields. Partial update — only provided fields change.
   */
  update(changes: UserPreferencesChanges): Promise<UserPreferences>;
}

/** Allowed changes to UserPreferences. */
export type UserPreferencesChanges = {
  readonly displayName?: string;
  readonly email?: string | null;
  readonly avatarRef?: string | null;
  readonly theme?: Theme;
  readonly fontSize?: FontSize;
  readonly fontFace?: string | null;
  readonly defaultVoiceModeEnabled?: boolean;
  readonly defaultTemperature?: number;
  readonly verboseErrorAlerts?: boolean;
  readonly autoTitleEnabled?: boolean;
  readonly nodeViewStyle?: NodeViewStyle;
  readonly nodeViewCornerRadius?: number;
  readonly lmstudioSettings?: Partial<LMStudioSettings>;
  /**
   * Pin the user's default model Agent for new LoomTrees. Pass `null` to
   * clear the pin (e.g., when the referenced agent has been deleted).
   */
  readonly defaultModelAgentId?: ULID | null;
  /** Record that first-run setup was finished or skipped. */
  readonly onboardingCompletedAt?: Date | null;
  /** Record that the first-tree tips were read. */
  readonly treeOnboardingCompletedAt?: Date | null;
  /** Record that the user agreed to their text going to AI providers. */
  readonly aiSharingAgreedAt?: Date | null;
};
