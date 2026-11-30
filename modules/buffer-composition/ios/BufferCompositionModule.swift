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
          self.textView = view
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
      if !active {
        self.followingTail = true
      }
    }.runOnQueue(.main)

    AsyncFunction("setTailFollowing") { (following: Bool, offsetY: Double) in
      self.followingTail = following
      self.preservedOffsetY = CGFloat(offsetY)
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

  /// Reports a change of `markedTextRange != nil`. UIKit posts no notification
  /// when a composition is confirmed unchanged (kana accepted as typed), so
  /// while one is open a short poll watches for it to close.
  private func refresh(_ view: UITextView) {
    textView = view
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
    let shouldFollow = followingTail
    let preservedY = preservedOffsetY
    DispatchQueue.main.async { [weak self, weak view] in
      guard let self, let view, self.streamingTail, self.textView === view else { return }
      let top = -view.adjustedContentInset.top
      let bottom = max(
        top,
        view.contentSize.height - view.bounds.height + view.adjustedContentInset.bottom
      )
      let y = shouldFollow ? bottom : min(max(preservedY, top), bottom)
      view.setContentOffset(CGPoint(x: view.contentOffset.x, y: y), animated: false)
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
