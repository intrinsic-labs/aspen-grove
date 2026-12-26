import { memo, useCallback, useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
} from 'react-native-webview';
import { bufferTokens } from '@/interface/ui/value-objects/tokens/buffer';
import type { BufferWebEditorProps } from './buffer-web-editor-props';
import { BUFFER_WEB_EDITOR_HTML } from './web-editor-html.generated';
import {
  encodeHostMessage,
  modelRangesOf,
  parseEditorMessage,
  type HostMessage,
} from './web-editor-protocol';
import { editorUnavailable } from '../composition-barrier';
import { useEditorSession } from './useEditorSession';
import { bufferWebEditorPropsEqual } from './buffer-web-editor-equality';
import { webEditorStyle, webEditorStylesEqual } from './web-editor-style';

/** The page is loaded from this base so its fonts come from the app's assets. */
const BASE_URL = 'file:///android_asset/';
const SOURCE = { html: BUFFER_WEB_EDITOR_HTML, baseUrl: BASE_URL } as const;
const ORIGINS = ['*'];

/** Only the bundled page itself; a link in user text can never navigate. */
const allowNavigation = (request: WebViewNavigation): boolean =>
  request.url === BASE_URL || request.url === 'about:blank';

/**
 * The Android writing surface: one CodeMirror 6 editor in a WebView. It loads
 * a document per epoch (the text and its author ranges cross the bridge once)
 * and answers with the replacements the user typed; nothing else crosses
 * while typing, and the page is never handed text back (the host only
 * acknowledges revisions, see useEditorSession). The component is memoized on
 * the document boundary and rendered style values, so a host re-render per
 * keystroke does not reach the WebView. Later style changes cross separately
 * and leave the page's document state alone.
 */
const Editor = ({
  epoch,
  caret,
  readOnly,
  text,
  runs,
  ends,
  composition,
  textStyle,
  headerHeight,
  topGap,
  placeholder = '',
  sink,
  generationPatch,
  generationSettlement,
}: BufferWebEditorProps) => {
  const webView = useRef<WebView>(null);
  const ready = useRef(false);
  const seenSettlement = useRef(generationSettlement);
  const latest = useRef({ epoch, text, runs, ends, readOnly, caret, generationPatch });
  latest.current = { epoch, text, runs, ends, readOnly, caret, generationPatch };
  const currentStyle = webEditorStyle(
    textStyle,
    headerHeight,
    topGap,
    placeholder
  );
  const style = useRef(currentStyle);
  const sentStyle = useRef<typeof currentStyle | undefined>(undefined);
  style.current = currentStyle;

  const send = useCallback((message: HostMessage) => {
    webView.current?.postMessage(encodeHostMessage(message));
  }, []);

  const load = useCallback(() => {
    const document = latest.current;
    sentStyle.current = style.current;
    send({
      type: 'load',
      epoch: document.epoch,
      text: document.text,
      caret: document.caret,
      readOnly: document.readOnly,
      modelRanges: modelRangesOf(document.runs),
      ends: document.ends,
      style: style.current,
    });
  }, [send]);

  useEffect(() => {
    if (ready.current) {
      load();
    }
  }, [epoch, load]);

  useEffect(() => {
    if (
      ready.current &&
      !webEditorStylesEqual(sentStyle.current, currentStyle)
    ) {
      sentStyle.current = currentStyle;
      send({ type: 'style', style: currentStyle });
    }
  }, [currentStyle, send]);

  const { receive, settle } = useEditorSession(epoch, sink, send);
  useEffect(() => {
    composition.settle = settle;
    composition.end = () =>
      send({ type: 'endComposition', epoch: latest.current.epoch });
    return () => {
      composition.settle = editorUnavailable;
      composition.end = () => {};
    };
  }, [composition, send, settle]);

  useEffect(() => {
    if (ready.current && generationPatch) {
      send({ type: 'generationPatch', epoch, ...generationPatch });
    }
  }, [epoch, generationPatch, send]);

  // Declared before the lock below: the page must hold the settled document
  // before it accepts typing again.
  useEffect(() => {
    if (seenSettlement.current === generationSettlement) return;
    seenSettlement.current = generationSettlement;
    if (!ready.current) return;
    const document = latest.current;
    send({
      type: 'generationCommit',
      epoch: document.epoch,
      text: document.text,
      modelRanges: modelRangesOf(document.runs),
      ends: document.ends,
    });
  }, [generationSettlement, send]);

  useEffect(() => {
    if (ready.current) send({ type: 'readOnly', epoch, readOnly });
  }, [epoch, readOnly, send]);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const message = parseEditorMessage(event.nativeEvent.data);
      if (message?.type === 'ready') {
        ready.current = true;
        load();
        const patch = latest.current.generationPatch;
        if (patch) send({ type: 'generationPatch', epoch: latest.current.epoch, ...patch });
      } else if (message) {
        receive(message);
      }
    },
    [load, receive]
  );

  return (
    <WebView
      ref={webView}
      testID="buffer-web-editor"
      source={SOURCE}
      originWhitelist={ORIGINS}
      onMessage={onMessage}
      onShouldStartLoadWithRequest={allowNavigation}
      setSupportMultipleWindows={false}
      javaScriptCanOpenWindowsAutomatically={false}
      textZoom={100}
      overScrollMode="never"
      hideKeyboardAccessoryView
      style={styles.web}
      containerStyle={styles.web}
    />
  );
};

export const BufferWebEditor = memo(
  Editor,
  bufferWebEditorPropsEqual
);

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: bufferTokens.colors.background },
});
