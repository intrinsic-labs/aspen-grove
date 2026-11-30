import { useCallback, useLayoutEffect, useRef } from 'react';
import type {
  LayoutChangeEvent,
  NativeSyntheticEvent,
  TextInputContentSizeChangeEventData,
  TextInputScrollEventData,
} from 'react-native';
import type { BufferSelection } from '../derive-replacement';
import { bufferCompositionNative } from './buffer-composition-native';
import {
  beginTailInteraction,
  endTailInteraction,
  initialTailFollowState,
  noteTailSelection,
  updateTailScroll,
} from './tail-follow-state';

/** Keeps UIKit's caret scroll from overriding a reader's streaming viewport. */
export const useNativeTailFollow = (streaming: boolean) => {
  const state = useRef(initialTailFollowState());
  const offsetY = useRef(0);
  const contentHeight = useRef(0);
  const viewportHeight = useRef(0);

  const sync = useCallback(() => {
    void bufferCompositionNative?.setTailFollowing(
      state.current.following,
      offsetY.current
    );
  }, []);

  useLayoutEffect(() => {
    void bufferCompositionNative?.setStreamingTail(streaming);
    if (!streaming) state.current = initialTailFollowState();
  }, [streaming]);

  const onTouchMove = useCallback(() => {
    if (state.current.readerInteracting) return;
    state.current = beginTailInteraction(state.current);
    sync();
  }, [sync]);

  const onTouchEnd = useCallback(() => {
    state.current = endTailInteraction(state.current);
    sync();
  }, [sync]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<TextInputScrollEventData>) => {
      offsetY.current = event.nativeEvent.contentOffset.y;
      state.current = updateTailScroll(state.current, {
        offsetY: offsetY.current,
        contentHeight: contentHeight.current,
        viewportHeight: viewportHeight.current,
      });
      if (state.current.readerInteracting) sync();
    },
    [sync]
  );

  const onContentSizeChange = useCallback(
    (event: NativeSyntheticEvent<TextInputContentSizeChangeEventData>) => {
      contentHeight.current = event.nativeEvent.contentSize.height;
    },
    []
  );

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    viewportHeight.current = event.nativeEvent.layout.height;
  }, []);

  const onSelection = useCallback(
    (selection: BufferSelection) => {
      const next = noteTailSelection(state.current, selection);
      if (next !== state.current) {
        state.current = next;
        sync();
      }
    },
    [sync]
  );

  return {
    onTouchMove,
    onTouchEnd,
    onScroll,
    onContentSizeChange,
    onLayout,
    onSelection,
  };
};
