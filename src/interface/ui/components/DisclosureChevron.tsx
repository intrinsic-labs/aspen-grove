import { loomUiTokens } from '../value-objects/loom-ui-tokens';
import { SymbolIcon } from './SymbolIcon';

type DisclosureChevronProps = {
  readonly size: number;
  /** tertiaryLabel unless the row says otherwise. */
  readonly color?: string;
};

/**
 * The chevron a List's NavigationLink draws on its trailing edge:
 * `chevron.right`, semibold, in tertiaryLabel.
 */
export const DisclosureChevron = ({
  size,
  color = loomUiTokens.settingsForm.colors.tertiaryLabel,
}: DisclosureChevronProps) => (
  <SymbolIcon
    name="chevron.right"
    fallback="chevron-forward"
    size={size}
    color={color}
    weight="semibold"
  />
);
