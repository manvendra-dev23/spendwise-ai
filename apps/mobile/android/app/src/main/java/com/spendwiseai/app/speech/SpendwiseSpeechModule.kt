package com.spendwiseai.app.speech

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.modules.core.PermissionAwareActivity

/**
 * Android side of the SpendwiseSpeech Turbo Module (spec: src/specs/NativeSpendwiseSpeech.ts),
 * built on the platform SpeechRecognizer.
 *
 * Session contract: after start() resolves, partial results, then exactly one terminal
 * event (final result or error). SpeechRecognizer must be used on the main thread, so
 * all recognizer state lives there.
 */
class SpendwiseSpeechModule(reactContext: ReactApplicationContext) :
  NativeSpendwiseSpeechSpec(reactContext), RecognitionListener {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val prefs = reactContext.getSharedPreferences("spendwise_speech", Context.MODE_PRIVATE)

  private var recognizer: SpeechRecognizer? = null
  /** True when no session is running (or the running one already ended). */
  private var finished = true
  private var latestText = ""
  private var lastVolumeEmit = 0L
  /** The running session's intent, kept to retry once without offline preference. */
  private var sessionIntent: Intent? = null
  private var retriedOnline = false
  /** Text from earlier recognizer rounds of this session (see onResults). */
  private var heardText = ""
  private var stopRequested = false

  private val maxDurationTimeout = Runnable { stop() }
  private val stopGraceTimeout = Runnable { finishWithLatestText() }

  // ---- Availability & permissions ----------------------------------------------------------

  override fun isAvailable(locale: String, promise: Promise) {
    promise.resolve(SpeechRecognizer.isRecognitionAvailable(reactApplicationContext))
  }

  override fun getPermissionStatus(promise: Promise) {
    promise.resolve(permissionStatus())
  }

  /**
   * Android has no "blocked" state of its own: after a denial the rationale flag turns on;
   * if it is off again after we've asked before, the user picked "Don't allow" twice /
   * "Don't ask again", and only Settings can grant it.
   */
  private fun permissionStatus(): String {
    val context = reactApplicationContext
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
      PackageManager.PERMISSION_GRANTED
    ) {
      return GRANTED
    }
    if (!prefs.getBoolean(KEY_ASKED, false)) return UNDETERMINED
    val activity = context.currentActivity ?: return DENIED
    return if (ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.RECORD_AUDIO)) {
      DENIED
    } else {
      BLOCKED
    }
  }

  override fun requestPermission(promise: Promise) {
    val status = permissionStatus()
    val activity = reactApplicationContext.currentActivity as? PermissionAwareActivity
    if (status == GRANTED || status == BLOCKED || activity == null) {
      promise.resolve(status)
      return
    }
    activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQUEST_CODE) { requestCode, _, _ ->
      if (requestCode != REQUEST_CODE) return@requestPermissions false
      prefs.edit().putBoolean(KEY_ASKED, true).apply()
      promise.resolve(permissionStatus())
      true
    }
  }

  // ---- Session -----------------------------------------------------------------------------

  override fun start(locale: String, contextualStrings: ReadableArray, preferOnDevice: Boolean, promise: Promise) {
    val hints = ArrayList((0 until contextualStrings.size()).mapNotNull { contextualStrings.getString(it) })
    UiThreadUtil.runOnUiThread {
      finished = true
      teardown()
      val context = reactApplicationContext
      if (permissionStatus() != GRANTED) {
        promise.reject("permission", "Microphone permission is not granted.")
        return@runOnUiThread
      }
      if (!SpeechRecognizer.isRecognitionAvailable(context)) {
        promise.reject("unavailable", "No speech recognition service is installed on this device.")
        return@runOnUiThread
      }

      val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
        // Uses the offline model when it's installed, the cloud otherwise. (A strict
        // on-device recognizer would fail outright when the language pack is missing.)
        putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOnDevice)
        // Hold-to-talk: don't end the session on a short pause mid-sentence.
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, hints)
        }
      }

      try {
        recognizer = SpeechRecognizer.createSpeechRecognizer(context).also {
          it.setRecognitionListener(this)
          it.startListening(intent)
        }
      } catch (error: Exception) {
        teardown()
        promise.reject("unavailable", error.message ?: "Could not start speech recognition.")
        return@runOnUiThread
      }
      sessionIntent = intent
      retriedOnline = !preferOnDevice
      heardText = ""
      stopRequested = false
      latestText = ""
      finished = false
      mainHandler.postDelayed(maxDurationTimeout, MAX_SESSION_MS)
      promise.resolve(null)
    }
  }

  override fun stop() {
    UiThreadUtil.runOnUiThread {
      if (finished) return@runOnUiThread
      stopRequested = true
      recognizer?.stopListening()
      // Don't hang the UI if the service never answers after stopListening().
      mainHandler.removeCallbacks(stopGraceTimeout)
      mainHandler.postDelayed(stopGraceTimeout, STOP_GRACE_MS)
    }
  }

  override fun cancel() {
    UiThreadUtil.runOnUiThread {
      finished = true
      teardown()
    }
  }

  /** JS reloaded or the app is shutting down: release the microphone. */
  override fun invalidate() {
    cancel()
    super.invalidate()
  }

  // ---- RecognitionListener (main thread) ---------------------------------------------------

  override fun onReadyForSpeech(params: Bundle?) = Unit

  override fun onBeginningOfSpeech() = Unit

  override fun onRmsChanged(rmsdB: Float) {
    val now = SystemClock.elapsedRealtime()
    if (finished || now - lastVolumeEmit < VOLUME_INTERVAL_MS) return
    lastVolumeEmit = now
    // Typical range is about -2 dB (silence) to 10 dB (loud speech).
    emitOnVolume(((rmsdB + 2f) / 12f).coerceIn(0f, 1f).toDouble())
  }

  override fun onBufferReceived(buffer: ByteArray?) = Unit

  override fun onEndOfSpeech() = Unit

  override fun onPartialResults(partialResults: Bundle?) {
    if (finished) return
    val text = firstResult(partialResults) ?: return
    latestText = joined(text)
    emitResult(latestText, isFinal = false)
  }

  /**
   * Android's recognizer ends a round at the first pause ("spent ... 450" arrives as
   * "spent"). Until JS asks to stop, keep listening: bank the text and start another
   * round, so the session behaves like iOS (ends on stop(), not on a pause).
   */
  override fun onResults(results: Bundle?) {
    if (finished) return
    val text = firstResult(results)
    if (!stopRequested) {
      if (text != null) {
        heardText = joined(text)
        latestText = heardText
        emitResult(latestText, isFinal = false)
      }
      restartRound()
      return
    }
    if (text != null) latestText = joined(text)
    finishWithLatestText()
  }

  override fun onError(error: Int) {
    if (finished) return
    // Silence while the user is still holding: just listen again.
    if (!stopRequested && (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)) {
      restartRound()
      return
    }
    // After stopListening() some services report "no match"/"client" instead of results;
    // if we already heard words, that's still a usable result.
    val recoverable = error == SpeechRecognizer.ERROR_NO_MATCH ||
      error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ||
      error == SpeechRecognizer.ERROR_CLIENT
    if (recoverable && latestText.isNotBlank()) {
      finishWithLatestText()
      return
    }
    // "Prefer offline" + a missing offline language pack fails immediately on some
    // devices (seen on OnePlus/Android 13 with en-IN). Retry once online, invisibly.
    val languageMissing = error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED ||
      error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE
    val intent = sessionIntent
    if (languageMissing && !retriedOnline && latestText.isBlank() && intent != null) {
      retriedOnline = true
      intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false)
      recognizer?.cancel()
      recognizer?.startListening(intent)
      return
    }
    val (code, message) = mapError(error)
    finish { emitError(code, message) }
  }

  override fun onEvent(eventType: Int, params: Bundle?) = Unit

  // ---- Internals ---------------------------------------------------------------------------

  private fun joined(current: String): String =
    listOf(heardText, current).filter { it.isNotBlank() }.joinToString(" ")

  private fun restartRound() {
    val intent = sessionIntent ?: return finishWithLatestText()
    recognizer?.startListening(intent)
  }

  private fun finishWithLatestText() {
    if (finished) return
    val text = latestText
    finish {
      if (text.isBlank()) emitError("no_speech", "Didn't catch that.") else emitResult(text, isFinal = true)
    }
  }

  private inline fun finish(emit: () -> Unit) {
    finished = true
    teardown()
    emit()
  }

  private fun teardown() {
    mainHandler.removeCallbacks(maxDurationTimeout)
    mainHandler.removeCallbacks(stopGraceTimeout)
    recognizer?.let {
      it.setRecognitionListener(null)
      it.cancel()
      it.destroy()
    }
    recognizer = null
    sessionIntent = null
  }

  private fun emitResult(text: String, isFinal: Boolean) {
    emitOnResult(Arguments.createMap().apply {
      putString("text", text)
      putBoolean("isFinal", isFinal)
    })
  }

  private fun emitError(code: String, message: String) {
    emitOnError(Arguments.createMap().apply {
      putString("code", code)
      putString("message", message)
    })
  }

  private fun firstResult(bundle: Bundle?): String? =
    bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() }

  private fun mapError(error: Int): Pair<String, String> = when (error) {
    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "permission" to "Microphone permission is not granted."
    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER ->
      "network" to "Speech recognition needs a connection right now."
    SpeechRecognizer.ERROR_NO_MATCH -> "no_match" to "Couldn't make that out."
    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "no_speech" to "Didn't catch that."
    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "busy" to "The recognizer is busy. Try again."
    SpeechRecognizer.ERROR_AUDIO -> "audio" to "Couldn't access the microphone."
    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE ->
      "unavailable" to "Speech recognition isn't available for this language."
    else -> "unknown" to "Speech recognition failed (code $error)."
  }

  companion object {
    private const val GRANTED = "granted"
    private const val DENIED = "denied"
    private const val BLOCKED = "blocked"
    private const val UNDETERMINED = "undetermined"
    private const val KEY_ASKED = "asked_record_audio"
    private const val REQUEST_CODE = 4101
    private const val MAX_SESSION_MS = 30_000L
    private const val STOP_GRACE_MS = 2_500L
    private const val VOLUME_INTERVAL_MS = 66L
  }
}
