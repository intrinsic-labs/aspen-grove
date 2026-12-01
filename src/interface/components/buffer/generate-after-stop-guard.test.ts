import { createElement } from 'react';
import { act } from '@interface/test-support/render-hook';
import { BufferGenerationControls } from './BufferGenerationControls';
import { useGenerateAfterStopGuard } from './generate-after-stop-guard';

type TestNode = {
  props: { readonly onPress: () => void };
};
type TestRenderer = {
  root: { findByProps: (props: object) => TestNode };
  update: (element: unknown) => void;
  unmount: () => void;
};
const renderer = require('react-test-renderer') as {
  create: (element: unknown) => TestRenderer;
};

test('a Stop then a tap within 1000 ms starts nothing, even after the controls remount', async () => {
  let time = 1_000;
  const generate = jest.fn();
  const stop = jest.fn();

  const Harness = ({ running }: { readonly running: boolean }) => {
    const guard = useGenerateAfterStopGuard(running, () => time);
    return createElement(BufferGenerationControls, {
      key: running ? 'streaming-controls' : 'settled-controls',
      count: 1,
      onChangeCount: () => {},
      canGenerate: true,
      disabledReason: '',
      running,
      slots: [],
      activeSlot: null,
      onGenerate: () => guard.run(generate),
      onStop: () => {
        guard.noteStop();
        stop();
      },
      onSelectSlot: () => {},
    });
  };

  let tree!: TestRenderer;
  await act(() => {
    tree = renderer.create(createElement(Harness, { running: true }));
  });

  await act(() =>
    tree.root
      .findByProps({ testID: 'buffer-generate-stop-all' })
      .props.onPress()
  );
  expect(stop).toHaveBeenCalledTimes(1);

  await act(() => tree.update(createElement(Harness, { running: false })));
  time += 400;
  await act(() =>
    tree.root
      .findByProps({ testID: 'buffer-generate-generate-button' })
      .props.onPress()
  );
  expect(generate).not.toHaveBeenCalled();

  time += 500;
  await act(() =>
    tree.root
      .findByProps({ testID: 'buffer-generate-generate-button' })
      .props.onPress()
  );
  expect(generate).not.toHaveBeenCalled();

  time += 200;
  await act(() =>
    tree.root
      .findByProps({ testID: 'buffer-generate-generate-button' })
      .props.onPress()
  );
  expect(generate).toHaveBeenCalledTimes(1);

  await act(() => tree.unmount());
});
