import {
  beginTailInteraction,
  endTailInteraction,
  initialTailFollowState,
  updateTailScroll,
} from './tail-follow-state';

test('dragging up during a stream stops following the tail', () => {
  const touched = beginTailInteraction(initialTailFollowState());
  const scrolled = updateTailScroll(touched, {
    offsetY: 300,
    contentHeight: 1200,
    viewportHeight: 600,
  });

  expect(endTailInteraction(scrolled)).toEqual({
    following: false,
    readerInteracting: false,
  });
});

test('returning to the bottom resumes following', () => {
  const away = endTailInteraction(
    updateTailScroll(beginTailInteraction(initialTailFollowState()), {
      offsetY: 300,
      contentHeight: 1200,
      viewportHeight: 600,
    })
  );
  const returned = updateTailScroll(beginTailInteraction(away), {
    offsetY: 600,
    contentHeight: 1200,
    viewportHeight: 600,
  });

  expect(endTailInteraction(returned).following).toBe(true);
});
