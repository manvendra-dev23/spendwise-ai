import React
import React_RCTAppDelegate
import RNBootSplash
import ReactAppDependencyProvider
import UIKit

class SceneDelegate: RCTDefaultReactNativeFactoryDelegate, UIWindowSceneDelegate {
  var window: UIWindow?
  var reactNativeFactory: RCTReactNativeFactory?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    dependencyProvider = RCTAppDependencyProvider()
    reactNativeFactory = RCTReactNativeFactory(delegate: self)
    window = UIWindow(windowScene: windowScene)
    
    #if DEBUG
    let devMenuConfiguration = RCTDevMenuConfiguration(
      devMenuEnabled: true,
      shakeGestureEnabled: true,
      keyboardShortcutsEnabled: true
    )
    reactNativeFactory?.devMenuConfiguration = devMenuConfiguration
    #endif
    
    reactNativeFactory?.startReactNative(
      withModuleName: "SpendWiseAI",
      in: window,
      connectionOptions: connectionOptions
    )

    // Launched from a home-screen quick action (long-press on the icon).
    if let shortcut = connectionOptions.shortcutItem {
      Self.queue(shortcut)
    }

   
  }

  /// Quick action while the app was already running.
  func windowScene(
    _ windowScene: UIWindowScene,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    completionHandler(Self.queue(shortcutItem))
  }

  /// Hands the action to JS through NSUserDefaults (React Native's `Settings`
  /// API reads and watches it). Works for cold starts too, where an event sent
  /// before JS is listening would be lost.
  @discardableResult
  private static func queue(_ shortcut: UIApplicationShortcutItem) -> Bool {
    let paths = [
      "com.spendwiseai.app.add-voice": "add/voice",
      "com.spendwiseai.app.add-manual": "add/manual",
    ]
    guard let path = paths[shortcut.type] else { return false }
    UserDefaults.standard.set(path, forKey: "pendingShortcut")
    return true
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    RCTLinkingManager.scene(scene, continue: userActivity)
  }

  // Keep the launch screen (logo on paper) until JS is ready and hides it.
  override func customize(_ rootView: RCTRootView) {
    super.customize(rootView)
    RNBootSplash.initWithStoryboard("BootSplash", rootView: rootView)
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
    #else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }
}
