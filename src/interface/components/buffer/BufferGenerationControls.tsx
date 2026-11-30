import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ParallelSlotView } from '../chat/parallel/parallel-slots-state';
import { ContinuationGenerateControl } from '../chat/parallel/ContinuationGenerateControl';
import { AppText } from '@/interface/ui/value-objects';
import { useAspenGroveTheme } from '@/interface/hooks/useAspenGroveTheme';
import { bufferSlotStatusLabel } from './buffer-generation-state';
import { createGenerateAfterStopGuard } from './generate-after-stop-guard';

type Props = {
  readonly count: number;
  readonly onChangeCount: (count: number) => void;
  readonly canGenerate: boolean;
  readonly disabledReason: string;
  readonly running: boolean;
  readonly slots: readonly ParallelSlotView[];
  readonly activeSlot: number | null;
  readonly onGenerate: () => void;
  readonly onStop: () => void;
  readonly onSelectSlot: (slot: number) => void;
};

export const BufferGenerationControls = ({
  count,
  onChangeCount,
  canGenerate,
  disabledReason,
  running,
  slots,
  activeSlot,
  onGenerate,
  onStop,
  onSelectSlot,
}: Props) => {
  const { colors } = useAspenGroveTheme();
  const [details, setDetails] = useState<number | null>(null);
  const generateGuard = useRef(createGenerateAfterStopGuard());
  generateGuard.current.update(running);
  return (
    <View testID="buffer-generate-controls" style={styles.wrap}>
      <ContinuationGenerateControl
        testIDPrefix="buffer-generate"
        count={count}
        onChangeCount={onChangeCount}
        canGenerate={canGenerate}
        running={running}
        onGenerate={() => generateGuard.current.run(onGenerate)}
        onStopAll={onStop}
      />
      {!canGenerate && !running ? (
        <AppText
          testID="buffer-generate-disabled-reason"
          variant="meta"
          tone="secondary"
        >
          {disabledReason}
        </AppText>
      ) : null}
      {slots.length ? (
        <View style={styles.slots}>
          {slots.map((slot) => {
            const status = bufferSlotStatusLabel(slot);
            const failed = status === 'failed';
            return (
              <View key={slot.slot} style={styles.slotWrap}>
                <Pressable
                  testID={`buffer-generate-slot-${slot.slot}`}
                  accessibilityLabel={`Draw ${slot.slot + 1}, ${status}`}
                  disabled={!slot.nodeId}
                  onPress={() => onSelectSlot(slot.slot)}
                  style={[
                    styles.slot,
                    {
                      borderColor:
                        activeSlot === slot.slot ? colors.green : colors.line,
                    },
                  ]}
                >
                  <AppText
                    testID={`buffer-generate-slot-status-${slot.slot}`}
                    variant="meta"
                    tone={failed ? 'accent' : 'secondary'}
                  >
                    {slot.slot + 1} · {status}
                  </AppText>
                </Pressable>
                {failed && (slot.error || slot.errorDetail) ? (
                  <Pressable
                    testID={`buffer-generate-slot-error-toggle-${slot.slot}`}
                    accessibilityLabel={`Draw ${slot.slot + 1} failed. Tap for details.`}
                    onPress={() =>
                      setDetails(details === slot.slot ? null : slot.slot)
                    }
                  >
                    <AppText variant="meta" tone="accent">
                      Details
                    </AppText>
                  </Pressable>
                ) : null}
                {details === slot.slot ? (
                  <AppText
                    testID={`buffer-generate-slot-error-detail-${slot.slot}`}
                    variant="meta"
                    tone="secondary"
                  >
                    {slot.errorDetail ?? slot.error}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  slots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotWrap: { alignItems: 'center', gap: 2 },
  slot: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
});
