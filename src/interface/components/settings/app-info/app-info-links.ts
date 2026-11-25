import type { FormIcon } from '@/interface/ui/components/form/FormLabel';
import { HOME_LINKS } from '../../home/home-links';

type AppInfoLink = {
  /** Suffix of the row's testID: `settings-app-info-<slug>`. */
  readonly slug: string;
  readonly title: string;
  readonly url: string;
  readonly icon: FormIcon;
};

/** The links under "App Info" (LoomSettingsView.swift:329-351), in order. */
export const APP_INFO_LINKS: readonly AppInfoLink[] = [
  {
    slug: 'intrinsic-labs',
    title: 'Created by Intrinsic Labs',
    url: 'https://intrinsiclabs.co',
    icon: { name: 'heart', fallback: 'heart-outline' },
  },
  {
    slug: 'open-loom',
    title: 'Open Loom Specification',
    url: HOME_LINKS.openLoomDocs,
    icon: { name: 'book', fallback: 'book-outline' },
  },
  {
    slug: 'github',
    title: 'Aspen Grove on GitHub',
    url: 'https://github.com/intrinsic-labs/aspen-grove',
    icon: {
      name: 'chevron.left.forwardslash.chevron.right',
      fallback: 'code-slash-outline',
    },
  },
  {
    slug: 'clooi',
    title: 'Inspired by socketteer/clooi',
    url: 'https://github.com/socketteer/clooi',
    icon: { name: 'lightbulb', fallback: 'bulb-outline' },
  },
];
