import ExpoModulesCore
import UIKit

/// Tells JS whether the buffer editor's text view holds marked text (an IME
/// composition in progress: Japanese kana, Chinese pinyin, Korean jamo), which
/// React Native does not expose, and can end that composition on request.
///
/// The editor is found by its testID, which React Native sets as the
/// accessibility identifier of the component view above the UITextView.
public class BufferCompositionModule: Module {
  private static let editorIdentifier = "buffer-document"
  private weak var textView: UITextView?
  private var composing = false
  private var poll: Timer?
  private var observers: [NSObjectProtocol] = []
  private var streamingTail = false
  private var followingTail = true
  private var preservedOffsetY: CGFloat = 0
  private weak var observedTextView: UITextView?
  private var contentOffsetObservation: NSKeyValueObservation?
  private var tailSettlePoll: Timer?
  private var restoringReaderOffset = false

  public func definition() -> ModuleDefinition {
    Name("BufferComposition")

    Events("onCompositionChange")

    OnStartObserving {
      DispatchQueue.main.async { self.startObserving() }
    }

    OnStopObserving {
      DispatchQueue.main.async { self.stopObserving() }
    }

    AsyncFunction("currentText") { () -> String? in
      if let view = self.textView, view.window?.isKeyWindow == true, self.isEditor(view) {
        return view.text
      }
      for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
        if let window = scene.windows.first(where: { $0.isKeyWindow }),
           let view = self.findEditor(in: window) {
          self.adopt(view)
          return view.text
        }
      }
      return nil
    }.runOnQueue(.main)

    /// Commits the marked text and ends the composition; the keyboard stays up.
    AsyncFunction("endComposition") { () -> Bool in
      guard let view = self.textView, view.markedTextRange != nil else {
        return false
      }
      view.unmarkText()
      self.refresh(view)
      return true
    }.runOnQueue(.main)

    AsyncFunction("setStreamingTail") { (active: Bool) in
      self.streamingTail = active
      if active {
        if let view = self.currentEditor() {
          self.attachTailObservation(to: view)
        }
      } else {
        self.followingTail = true
        self.detachTailObservation()
      }
    }.runOnQueue(.main)
  }

  private func startObserving() {
    let center = NotificationCenter.default
    let names: [Notification.Name] = [
      UITextView.textDidBeginEditingNotification,
      UITextView.textDidChangeNotification,
      UITextView.textDidEndEditingNotification,
    ]
    observers = names.map { name in
      center.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        guard let view = note.object as? UITextView, self?.isEditor(view) == true else { return }
        self?.refresh(view)
      }
    }
  }

  private func stopObserving() {
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers = []
    poll?.invalidate()
    poll = nil
    composing = false
    streamingTail = false
    detachTailObservation()
    textView = nil
  }

  private func findEditor(in root: UIView) -> UITextView? {
    if let view = root as? UITextView, isEditor(view) { return view }
    for child in root.subviews {
      if let view = findEditor(in: child) { return view }
    }
    return nil
  }

  private func isEditor(_ view: UIView) -> Bool {
    var current: UIView? = view
    while let node = current {
      if node.accessibilityIdentifier == Self.editorIdentifier { return true }
      current = node.superview
    }
    return false
  }

  private func currentEditor() -> UITextView? {
    if let view = textView, view.window?.isKeyWindow == true, isEditor(view) {
      return view
    }
    for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
      if let window = scene.windows.first(where: { $0.isKeyWindow }),
         let view = findEditor(in: window) {
        adopt(view)
        return view
      }
    }
    detachTailObservation()
    textView = nil
    return nil
  }

  private func adopt(_ view: UITextView) {
    if textView !== view {
      detachTailObservation()
      textView = view
    }
    if streamingTail {
      attachTailObservation(to: view)
    }
  }

  /// The UITextView is the scroll view, so UIKit -- not React touch events --
  /// owns the follow decision. Its pan recognizer cancels touches delivered to
  /// the input after recognition; observing it here cannot miss that handoff.
  private func attachTailObservation(to view: UITextView) {
    guard observedTextView !== view else { return }
    detachTailObservation()
    observedTextView = view
    view.panGestureRecognizer.addTarget(self, action: #selector(handleTailPan(_:)))
    contentOffsetObservation = view.observe(\.contentOffset, options: [.new]) {
      [weak self, weak view] _, _ in
      guard let self, let view, self.streamingTail, self.observedTextView === view else {
        return
      }
      guard view.window != nil else {
        self.detachTailObservation()
        return
      }
      guard !self.restoringReaderOffset else { return }
      guard self.readerIsMoving(view) else {
        self.holdReaderOffset(in: view)
        return
      }
      self.followingTail = false
      self.preservedOffsetY = view.contentOffset.y
      self.settleTailDecision(after: view)
    }
  }

  /// An offset change while the reader is still, streaming and not following,
  /// is React Native's caret scroll after a token (it posts no notification, so
  /// `refresh` never sees it). Put the reader's offset back.
  private func holdReaderOffset(in view: UITextView) {
    guard !followingTail, abs(view.contentOffset.y - preservedOffsetY) > 0.5 else { return }
    restoringReaderOffset = true
    DispatchQueue.main.async { [weak self, weak view] in
      guard let self, let view, self.streamingTail, self.observedTextView === view else {
        return
      }
      let top = -view.adjustedContentInset.top
      let bottom = max(
        top,
        view.contentSize.height - view.bounds.height + view.adjustedContentInset.bottom
      )
      let y = min(max(self.preservedOffsetY, top), bottom)
      view.setContentOffset(CGPoint(x: view.contentOffset.x, y: y), animated: false)
      self.restoringReaderOffset = false
    }
  }

  private func detachTailObservation() {
    if let view = observedTextView {
      view.panGestureRecognizer.removeTarget(self, action: #selector(handleTailPan(_:)))
    }
    contentOffsetObservation?.invalidate()
    contentOffsetObservation = nil
    tailSettlePoll?.invalidate()
    tailSettlePoll = nil
    observedTextView = nil
    restoringReaderOffset = false
  }

  @objc private func handleTailPan(_ recognizer: UIPanGestureRecognizer) {
    guard streamingTail, let view = observedTextView else { return }
    switch recognizer.state {
    case .began, .changed:
      followingTail = false
      preservedOffsetY = view.contentOffset.y
    case .ended, .cancelled, .failed:
      preservedOffsetY = view.contentOffset.y
      settleTailDecision(after: view)
    default:
      break
    }
  }

  private func readerIsMoving(_ view: UIScrollView) -> Bool {
    let state = view.panGestureRecognizer.state
    return view.isTracking || view.isDragging || view.isDecelerating ||
      state == .began || state == .changed
  }

  private func settleTailDecision(after view: UITextView) {
    DispatchQueue.main.async { [weak self, weak view] in
      guard let self, let view, self.streamingTail, self.observedTextView === view else {
        return
      }
      self.finishTailDecision(for: view)
    }
  }

  private func finishTailDecision(for view: UITextView) {
    guard streamingTail, observedTextView === view else { return }
    if readerIsMoving(view) {
      guard tailSettlePoll == nil else { return }
      tailSettlePoll = Timer.scheduledTimer(withTimeInterval: 1.0 / 60.0, repeats: true) {
        [weak self, weak view] timer in
        guard let self, let view else {
          timer.invalidate()
          return
        }
        self.finishTailDecision(for: view)
      }
      return
    }
    tailSettlePoll?.invalidate()
    tailSettlePoll = nil
    preservedOffsetY = view.contentOffset.y
    followingTail = view.selectedRange.length == 0 && isAtBottom(view)
  }

  private func isAtBottom(_ view: UIScrollView) -> Bool {
    let bottom = max(
      -view.adjustedContentInset.top,
      view.contentSize.height - view.bounds.height + view.adjustedContentInset.bottom
    )
    return abs(view.contentOffset.y - bottom) <= 2
  }

  /// Reports a change of `markedTextRange != nil`. UIKit posts no notification
  /// when a composition is confirmed unchanged (kana accepted as typed), so
  /// while one is open a short poll watches for it to close.
  private func refresh(_ view: UITextView) {
    adopt(view)
    if streamingTail && view.selectedRange.length > 0 {
      followingTail = false
      preservedOffsetY = view.contentOffset.y
    }
    restoreStreamingViewport(after: view)
    let marked = view.markedTextRange != nil
    if marked {
      startPolling()
    } else {
      poll?.invalidate()
      poll = nil
    }
    guard marked != composing else { return }
    composing = marked
    sendEvent("onCompositionChange", ["composing": marked])
  }

  /// React Native restores the caret and calls `scrollRangeToVisible` after
  /// replacing attributed text. Run after that setter returns so a reader who
  /// left the tail keeps the offset chosen during the drag.
  private func restoreStreamingViewport(after view: UITextView) {
    guard streamingTail else { return }
    let readerMoving = readerIsMoving(view)
    if readerMoving {
      // textDidChange arrives while RN's attributed-text setter is still on the
      // stack. Capture UIKit's reader-owned offset now, ignore the setter's
      // ensuing caret scroll, then put this exact offset back next run loop.
      followingTail = false
      preservedOffsetY = view.contentOffset.y
      restoringReaderOffset = true
    }
    let shouldFollow = followingTail
    let preservedY = preservedOffsetY
    DispatchQueue.main.async { [weak self, weak view] in
      guard let self, let view, self.textView === view else { return }
      let top = -view.adjustedContentInset.top
      let bottom = max(
        top,
        view.contentSize.height - view.bounds.height + view.adjustedContentInset.bottom
      )
      let y = shouldFollow ? bottom : min(max(preservedY, top), bottom)
      view.setContentOffset(CGPoint(x: view.contentOffset.x, y: y), animated: false)
      self.restoringReaderOffset = false
      if readerMoving {
        self.preservedOffsetY = view.contentOffset.y
        self.settleTailDecision(after: view)
      }
    }
  }

  private func startPolling() {
    guard poll == nil else { return }
    poll = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
      guard let self, let view = self.textView else { return }
      self.refresh(view)
    }
  }
}
