import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from 'react-native-keyboard-controller';
import { useHeaderHeight, useNavigation } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LoomTree } from '@domain/entities';
import { useAppServices } from '@interface/composition';
import { HeaderScrollEdge } from '@/interface/ui/components/header/HeaderScrollEdge';
import { AppScreen, AppText } from '@/interface/ui/value-objects';
import { messageFontFamily } from '@/interface/ui/value-objects/fonts';
import { bufferTokens } from '@/interface/ui/value-objects/tokens/buffer';
import { useDialogueDisplayPreferences } from '../chat/useDialogueDisplayPreferences';
import { BufferFixtureControls } from './BufferFixtureControls';
import { BufferChoicePill } from './BufferChoicePill';
import { BufferDocumentNotice } from './BufferDocumentNotice';
import { BufferSiblingControl } from './BufferSiblingControl';
import { BufferDocStats } from './BufferDocStats';
import { pillChoice } from './buffer-choice-pill';
import { useBufferDocument } from './useBufferDocument';
import { useBufferLeaveGuard } from './useBufferLeaveGuard';
import { useBufferPreview } from './useBufferPreview';
import {
  BufferEditorSurface,
  hasWebEngine,
  type BufferEngine,
} from './BufferEditorSurface';
import type { CompositionControl } from './composition-barrier';
import {
  createCompositionBarrier,
  editorUnavailable,
} from './composition-barrier';
import type { BufferRenderVariant } from './BufferTextInput';
import {
  paragraphStressPreview,
  stressPreview,
} from './buffer-preview-fixture';
import {
  documentEnds,
  selectSibling,
  siblingCount,
  type PreviewDocument,
} from './buffer-preview-document';
import { materialize } from '@application/services/buffer/document-ranges';
import { samplePreview } from './buffer-preview-sample';
import { BufferModelButton } from './BufferModelButton';
import { BufferGenerationControls } from './BufferGenerationControls';
import { useBufferGeneration } from './useBufferGeneration';
import { bufferChoiceRow } from './buffer-control-layout';
import { useGenerateAfterStopGuard } from './generate-after-stop-guard';

type BufferScreenProps = {
  readonly tree: LoomTree;
};

const { layout, control, bar } = bufferTokens;

/**
 * A buffer-mode tree: continuous prose, no message boundaries. It opens on
 * the tree's real passages; typing is kept as a draft and saved by `commit()`
 * or a switch (see `useBufferDocument`). An empty buffer can instead load a
 * review fixture (a sample, or a long document), which stays in memory and
 * never touches the database.
 */
export const BufferScreen = ({ tree }: BufferScreenProps) => {
  const navigation = useNavigation();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  const { repositories } = useAppServices();
  const { preferences } = useDialogueDisplayPreferences({
    userPreferencesRepo: repositories.userPreferencesRepo,
  });
  const [variant, setVariant] = useState<BufferRenderVariant>('spans');
  const [fixtureEngine, setFixtureEngine] = useState<BufferEngine>('native');
  // Counts wholesale document loads (fixture, sibling switch) for the web editor.
  const [epoch, setEpoch] = useState(0);
  // Counts fixture loads only; the native input starts afresh on one.
  const [fixtureEpoch, setFixtureEpoch] = useState(0);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: tree.title ?? 'Buffer',
      headerRightContainerStyle: { paddingRight: 6 },
      headerRight: () => (
        <BufferModelButton
          onPress={() =>
            router.push({
              pathname: '/tree/[treeId]/buffer-model',
              params: { treeId: tree.id },
            })
          }
        />
      ),
    });
  }, [navigation, router, tree.id, tree.title]);

  const textStyle = useMemo(
    () => ({
      fontFamily: messageFontFamily(preferences.messageFontFamily),
      fontSize: preferences.messageFontSize,
      lineHeight: preferences.messageFontSize * layout.lineHeightRatio,
    }),
    [preferences.messageFontFamily, preferences.messageFontSize]
  );

  // A document load waits for an IME composition to end (see the barrier).
  const composition = useRef<CompositionControl>({
    end: () => {},
    settle: editorUnavailable,
  }).current;
  const barrier = useMemo(
    () => createCompositionBarrier({ requestEnd: () => composition.end() }),
    [composition]
  );
  // The real document by default; a fixture link switches to the preview.
  const [fixture, setFixture] = useState(false);
  // Android real documents always use CodeMirror. The engine selector controls fixtures only.
  const engine = fixture ? fixtureEngine : hasWebEngine ? 'web' : 'native';
  const real = useBufferDocument(
    tree,
    barrier,
    !fixture,
    composition,
    hasWebEngine
  );
  const generation = useBufferGeneration(tree.id, real.pathId);
  const generateAfterStop = useGenerateAfterStopGuard(generation.running);
  // Leaving mid-draw ends the draw rather than waiting for the model.
  const { stop } = generation;
  const { commit, generating } = real;
  const saveToLeave = useCallback(async () => {
    stop();
    // This joins the draw, which may end without having saved the typing.
    if (generating) await commit();
    return commit();
  }, [commit, generating, stop]);
  useBufferLeaveGuard({ dirty: real.dirty, commit: saveToLeave });
  const previewFeed = useBufferPreview(barrier);
  const {
    doc: preview,
    setDoc: setPreview,
    onReplace,
    onSelection,
    onComposition,
    sink,
    receipt,
    clearReceipt,
  } = fixture ? previewFeed : real;
  const onSelectSibling = useCallback(
    (index: number) =>
      barrier.run(() => {
        barrier.reset();
        setPreview((state) => selectSibling(state, index));
        setEpoch((value) => value + 1);
        clearReceipt();
      }),
    [barrier, clearReceipt, setPreview]
  );
  const load = useCallback(
    (next: PreviewDocument) =>
      barrier.run(() => {
        barrier.reset();
        setFixture(true);
        previewFeed.setDoc(next);
        setEpoch((value) => value + 1);
        setFixtureEpoch((value) => value + 1);
        clearReceipt();
      }),
    [barrier, clearReceipt, previewFeed]
  );

  const { text, runs } = useMemo(
    () => materialize(preview.index),
    [preview.index]
  );
  const count = siblingCount(preview);
  const pill = fixture ? undefined : pillChoice(real.choices);
  const choiceRow = bufferChoiceRow(Boolean(pill));
  const showFixtures =
    text.length === 0 && (fixture || real.status !== 'loading');

  return (
    <AppScreen testID="buffer-screen" style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen} enabled>
        <BufferEditorSurface
          key={fixture ? 'fixture' : 'document'}
          engine={engine}
          readOnly={real.readOnly}
          variant={variant}
          epoch={fixture ? epoch : real.epoch}
          caret={fixture ? undefined : real.loadCaret}
          fixtureEpoch={fixtureEpoch}
          text={text}
          runs={runs}
          ends={documentEnds(preview)}
          composition={composition}
          onComposition={onComposition}
          textStyle={textStyle}
          headerHeight={headerHeight}
          topGap={layout.topGap}
          onReplace={onReplace}
          onSelection={onSelection}
          sink={sink}
          generationPatch={fixture ? undefined : generation.projection}
          generationRunning={!fixture && generation.running}
          generationSettlement={fixture ? 0 : real.settlement}
        />
        {/* The measurement receipt belongs to fixture runs, never a real document. */}
        {fixture && engine === 'web' ? (
          <BufferDocStats length={text.length} receipt={receipt} />
        ) : null}
        {fixture ? null : (
          <BufferDocumentNotice
            error={real.notice}
            recovery={real.recovery}
            onKeepRecovery={
              real.recovery?.reason === 'failed' ? real.keepRecovery : undefined
            }
            loading={real.status === 'loading'}
            onDismissRecovery={real.dismissRecovery}
          />
        )}
        {/* A multiline input has no `keyboardDismissMode` (a ScrollView prop), and
            an input accessory bar breaks double-tap word selection, so the
            empty band around the pill puts the keyboard away on a tap, as
            Home's greeting does. Android also has the back key. */}
        <Pressable
          testID="buffer-control-bar"
          onPress={Keyboard.dismiss}
          accessible={false}
          style={[
            styles.bar,
            {
              paddingBottom:
                (keyboardVisible ? 0 : insets.bottom) + bar.bottomGap,
            },
          ]}
        >
          {fixture ? (
            count > 1 ? (
              <BufferSiblingControl
                index={preview.selected}
                count={count}
                label={`Branch ${preview.selected + 1} of ${count}`}
                onSelect={onSelectSibling}
              />
            ) : showFixtures ? (
              <BufferFixtureControls
                variant={variant}
                engine={fixtureEngine}
                onLoadSample={() => load(samplePreview())}
                onLoadStress={(length) => load(stressPreview(length))}
                onLoadParagraphs={() => load(paragraphStressPreview())}
                onVariant={setVariant}
                onEngine={setFixtureEngine}
              />
            ) : null
          ) : (
            <View
              testID="buffer-choice-row"
              style={[styles.choiceRow, { minHeight: choiceRow.minHeight }]}
            >
              {choiceRow.choiceVisible && pill ? (
                <BufferChoicePill
                  choice={pill}
                  disabled={real.generating}
                  onSwitch={(action) => {
                    const slot = generation.slots.find(
                      (entry) => entry.nodeId === action.nodeId
                    )?.slot;
                    if (slot !== undefined) generation.selectSlot(slot);
                    void real.switchTo(action);
                  }}
                />
              ) : null}
            </View>
          )}
          {fixture ? null : (
            <BufferGenerationControls
              count={generation.count}
              onChangeCount={generation.setCount}
              canGenerate={generation.canGenerate && !real.readOnly}
              disabledReason={generation.disabledReason}
              running={generation.running}
              slots={generation.slots}
              activeSlot={generation.activeSlot}
              onGenerate={() =>
                generateAfterStop.run(() => {
                  const draw = generation.claim();
                  if (!draw) return;
                  void real
                    .generate(draw.execute, generation.clearProjection)
                    .finally(draw.release);
                })
              }
              onStop={() => {
                generateAfterStop.noteStop();
                generation.stop();
              }}
              onSelectSlot={(slot) => {
                if (real.readOnly || !generation.selectSlot(slot)) return;
                const nodeId = generation.slots.find(
                  (entry) => entry.slot === slot
                )?.nodeId;
                const entry = pill?.set.entries.find(
                  (candidate) => candidate.action.nodeId === nodeId
                );
                if (entry) void real.switchTo(entry.action);
              }}
            />
          )}
        </Pressable>
      </KeyboardAvoidingView>
      <HeaderScrollEdge />
    </AppScreen>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: {
    // The pill floats in this band, centered and never full width; the
    // document above ends where the band begins, so its last line clears it.
    // Always as tall as the pill, so it is a tap target for putting the
    // keyboard away and the document does not jump when the pill appears.
    alignItems: 'center',
    minHeight: bar.topGap + control.height,
    paddingTop: bar.topGap,
  },
  choiceRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
