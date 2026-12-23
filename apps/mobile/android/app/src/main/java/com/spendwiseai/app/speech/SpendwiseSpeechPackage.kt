package com.spendwiseai.app.speech

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

/** Registers the app-local SpendwiseSpeech Turbo Module (added in MainApplication). */
class SpendwiseSpeechPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == NativeSpendwiseSpeechSpec.NAME) SpendwiseSpeechModule(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(
      NativeSpendwiseSpeechSpec.NAME to ReactModuleInfo(
        name = NativeSpendwiseSpeechSpec.NAME,
        className = NativeSpendwiseSpeechSpec.NAME,
        canOverrideExistingModule = false,
        needsEagerInit = false,
        isCxxModule = false,
        isTurboModule = true,
      ),
    )
  }
}
