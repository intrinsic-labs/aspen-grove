import type { ParallelSlotView } from '../chat/parallel/parallel-slots-state';
import { toSlotCardState } from '../chat/parallel/slot-card-state';

export const bufferSlotStatusLabel = (slot: ParallelSlotView): string => {
  if (slot.status === 'streaming' || slot.status === 'stopping') {
    return 'running';
  }
  if (slot.status === 'cancelled') return toSlotCardState(slot).label;
  if (slot.nodeId) return 'saved';
  return 'failed';
};

export const isSavedBufferSlot = (slot: ParallelSlotView): boolean =>
  slot.nodeId !== undefined;

/** Slot zero stays primary even when another slot settles first. */
export const primaryBufferSlot = (
  slots: readonly ParallelSlotView[]
): number | null => {
  const zero = slots.find((slot) => slot.slot === 0);
  if (zero?.nodeId) return 0;
  if (zero && (zero.status === 'streaming' || zero.status === 'stopping')) {
    return 0;
  }
  return slots.find(isSavedBufferSlot)?.slot ?? null;
};

export const slotByIndex = (
  slots: readonly ParallelSlotView[],
  slot: number
): ParallelSlotView | undefined => slots.find((entry) => entry.slot === slot);
