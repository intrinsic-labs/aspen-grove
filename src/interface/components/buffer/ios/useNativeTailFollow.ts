import { useLayoutEffect } from 'react';
import { bufferCompositionNative } from './buffer-composition-native';

/** Lets the native UITextView own streaming-tail observation and restoration. */
export const useNativeTailFollow = (streaming: boolean) => {
  useLayoutEffect(() => {
    void bufferCompositionNative?.setStreamingTail(streaming);
  }, [streaming]);
};
