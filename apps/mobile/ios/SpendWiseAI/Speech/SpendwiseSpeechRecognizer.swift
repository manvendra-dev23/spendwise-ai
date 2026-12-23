import AVFoundation
import Foundation
import QuartzCore
import Speech

/// Apple Speech framework wrapper used by the SpendwiseSpeech Turbo Module
/// (RCTSpendwiseSpeech.mm forwards to this class and turns callbacks into JS events).
///
/// Session contract (mirrors src/specs/NativeSpendwiseSpeech.ts): after `start`
/// succeeds, any number of partial results, then exactly one terminal event:
/// a final result or an error. All state is touched on the main queue only.
@objc(SpendwiseSpeechRecognizer)
public final class SpendwiseSpeechRecognizer: NSObject {
  @objc public var onResult: ((String, Bool) -> Void)?
  @objc public var onError: ((String, String) -> Void)?
  @objc public var onVolume: ((Double) -> Void)?

  private let audioEngine = AVAudioEngine()
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var task: SFSpeechRecognitionTask?
  private var latestText = ""
  /// True when no session is running (or the running one already ended).
  private var finished = true
  private var tapInstalled = false
  private var maxDurationTimer: Timer?
  private var stopGraceTimer: Timer?
  private var lastVolumeEmit: CFTimeInterval = 0

  /// Hold-to-talk sessions are short; this is a safety net if the release is missed.
  private static let maxSessionSeconds: TimeInterval = 30
  /// After stop(), how long to wait for the recognizer's final result.
  private static let stopGraceSeconds: TimeInterval = 2.5

  // MARK: Availability & permissions

  @objc public func isAvailable(_ locale: String) -> Bool {
    SFSpeechRecognizer(locale: Locale(identifier: locale))?.isAvailable ?? false
  }

  private enum MicPermission { case granted, denied, undetermined }

  private func micPermission() -> MicPermission {
    if #available(iOS 17.0, *) {
      switch AVAudioApplication.shared.recordPermission {
      case .granted: return .granted
      case .denied: return .denied
      default: return .undetermined
      }
    }
    switch AVAudioSession.sharedInstance().recordPermission {
    case .granted: return .granted
    case .denied: return .denied
    default: return .undetermined
    }
  }

  private func requestMicPermission(_ done: @escaping () -> Void) {
    if #available(iOS 17.0, *) {
      AVAudioApplication.requestRecordPermission { _ in done() }
    } else {
      AVAudioSession.sharedInstance().requestRecordPermission { _ in done() }
    }
  }

  /// iOS never shows a permission prompt twice, so any denial is "blocked"
  /// (the app must send the user to Settings).
  @objc public func permissionStatus() -> String {
    let speech = SFSpeechRecognizer.authorizationStatus()
    let mic = micPermission()
    if speech == .denied || speech == .restricted || mic == .denied { return "blocked" }
    if speech == .authorized && mic == .granted { return "granted" }
    return "undetermined"
  }

  @objc public func requestPermission(_ completion: @escaping (String) -> Void) {
    SFSpeechRecognizer.requestAuthorization { _ in
      self.requestMicPermission {
        DispatchQueue.main.async { completion(self.permissionStatus()) }
      }
    }
  }

  // MARK: Session

  /// Calls `completion(nil, nil)` once listening, or `completion(code, message)`.
  @objc public func start(
    locale: String,
    contextualStrings: [String],
    preferOnDevice: Bool,
    completion: @escaping (String?, String?) -> Void
  ) {
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.finished = true
      self.teardown(cancelTask: true)

      guard self.permissionStatus() == "granted" else {
        completion("permission", "Microphone or speech recognition permission is not granted.")
        return
      }
      guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale)),
        recognizer.isAvailable
      else {
        completion("unavailable", "Speech recognition is not available for \(locale) right now.")
        return
      }

      let request = SFSpeechAudioBufferRecognitionRequest()
      request.shouldReportPartialResults = true
      request.taskHint = .dictation
      request.contextualStrings = contextualStrings
      if #available(iOS 16.0, *) { request.addsPunctuation = false }
      // On-device keeps audio on the phone and works offline (when the model is installed).
      if preferOnDevice && recognizer.supportsOnDeviceRecognition {
        request.requiresOnDeviceRecognition = true
      }

      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.record, mode: .measurement, options: [.duckOthers])
        try session.setActive(true, options: .notifyOthersOnDeactivation)

        let input = self.audioEngine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
          self.teardown(cancelTask: true)
          completion("audio", "No microphone input is available.")
          return
        }
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self, weak request] buffer, _ in
          request?.append(buffer)
          self?.reportVolume(buffer)
        }
        self.tapInstalled = true
        self.audioEngine.prepare()
        try self.audioEngine.start()
      } catch {
        self.teardown(cancelTask: true)
        completion("audio", error.localizedDescription)
        return
      }

      self.request = request
      self.latestText = ""
      self.finished = false
      self.task = recognizer.recognitionTask(with: request) { [weak self] result, error in
        DispatchQueue.main.async { self?.handle(result: result, error: error) }
      }
      self.maxDurationTimer = Timer.scheduledTimer(
        withTimeInterval: Self.maxSessionSeconds, repeats: false
      ) { [weak self] _ in self?.stop() }
      completion(nil, nil)
    }
  }

  /// Stop capturing; the recognizer then delivers its final result.
  @objc public func stop() {
    DispatchQueue.main.async { [weak self] in
      guard let self, !self.finished else { return }
      self.stopAudio()
      self.request?.endAudio()
      // Some iOS versions never send isFinal after endAudio(); don't hang the UI.
      self.stopGraceTimer?.invalidate()
      self.stopGraceTimer = Timer.scheduledTimer(
        withTimeInterval: Self.stopGraceSeconds, repeats: false
      ) { [weak self] _ in self?.finishWithLatestText() }
    }
  }

  /// Abort: no further events.
  @objc public func cancel() {
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.finished = true
      self.teardown(cancelTask: true)
    }
  }

  // MARK: Internals

  private func handle(result: SFSpeechRecognitionResult?, error: Error?) {
    guard !finished else { return }
    if let result {
      let text = result.bestTranscription.formattedString
      latestText = text
      if result.isFinal {
        finish { $0.onResult?(text, true) }
        return
      }
      onResult?(text, false)
    }
    if let error {
      // After endAudio() iOS often reports an error instead of isFinal; if we
      // heard something, that's still a usable result.
      if !latestText.isEmpty {
        finishWithLatestText()
      } else {
        let (code, message) = Self.map(error as NSError)
        finish { $0.onError?(code, message) }
      }
    }
  }

  private func finishWithLatestText() {
    guard !finished else { return }
    let text = latestText
    if text.isEmpty {
      finish { $0.onError?("no_speech", "Didn't catch that.") }
    } else {
      finish { $0.onResult?(text, true) }
    }
  }

  private func finish(_ emit: (SpendwiseSpeechRecognizer) -> Void) {
    finished = true
    teardown(cancelTask: false)
    emit(self)
  }

  private func stopAudio() {
    if audioEngine.isRunning { audioEngine.stop() }
    if tapInstalled {
      audioEngine.inputNode.removeTap(onBus: 0)
      tapInstalled = false
    }
  }

  private func teardown(cancelTask: Bool) {
    maxDurationTimer?.invalidate()
    maxDurationTimer = nil
    stopGraceTimer?.invalidate()
    stopGraceTimer = nil
    stopAudio()
    request?.endAudio()
    request = nil
    if cancelTask { task?.cancel() }
    task = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  /// RMS of the buffer mapped from -50 dB…0 dB to 0…1, throttled to ~15 Hz.
  private func reportVolume(_ buffer: AVAudioPCMBuffer) {
    let now = CACurrentMediaTime()
    guard now - lastVolumeEmit > 0.066, let samples = buffer.floatChannelData?[0] else { return }
    lastVolumeEmit = now
    let count = Int(buffer.frameLength)
    guard count > 0 else { return }
    var sum: Float = 0
    for i in 0..<count { sum += samples[i] * samples[i] }
    let rms = sqrt(sum / Float(count))
    let db = 20 * log10(max(rms, 1e-7))
    let level = Double(min(max((db + 50) / 50, 0), 1))
    DispatchQueue.main.async { [weak self] in
      guard let self, !self.finished else { return }
      self.onVolume?(level)
    }
  }

  private static func map(_ error: NSError) -> (String, String) {
    switch (error.domain, error.code) {
    case ("kAFAssistantErrorDomain", 1110): return ("no_speech", "Didn't catch that.")
    case ("kAFAssistantErrorDomain", 203): return ("no_match", "Couldn't make that out.")
    case ("kAFAssistantErrorDomain", 1101), ("kAFAssistantErrorDomain", 1107):
      return ("network", "Speech recognition needs a connection right now.")
    case ("kLSRErrorDomain", 102):
      return ("unavailable", "The on-device speech model isn't installed.")
    default: return ("unknown", error.localizedDescription)
    }
  }
}
