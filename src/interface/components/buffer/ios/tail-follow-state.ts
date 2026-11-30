export type TailFollowState = {
  readonly following: boolean;
  readonly readerInteracting: boolean;
};

export type TailScrollMetrics = {
  readonly offsetY: number;
  readonly contentHeight: number;
  readonly viewportHeight: number;
};

const BOTTOM_TOLERANCE = 2;

export const initialTailFollowState = (): TailFollowState => ({
  following: true,
  readerInteracting: false,
});

/** A deliberate touch owns the viewport until the reader reaches the bottom. */
export const beginTailInteraction = (
  state: TailFollowState
): TailFollowState => ({
  ...state,
  following: false,
  readerInteracting: true,
});

export const updateTailScroll = (
  state: TailFollowState,
  metrics: TailScrollMetrics
): TailFollowState =>
  state.readerInteracting
    ? {
        ...state,
        following:
          metrics.contentHeight -
            metrics.offsetY -
            metrics.viewportHeight <=
          BOTTOM_TOLERANCE,
      }
    : state;

export const endTailInteraction = (
  state: TailFollowState
): TailFollowState => ({ ...state, readerInteracting: false });

export const noteTailSelection = (
  state: TailFollowState,
  selection: { readonly start: number; readonly end: number }
): TailFollowState =>
  selection.start === selection.end ? state : { ...state, following: false };
