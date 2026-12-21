# Changelog

Each release names the bridge protocol version it speaks. GitHub Release notes are copied from here.

## 0.4.0

Speaks mobile bridge protocol **v1**. Includes the changes of 0.3.0, which was never published. `hints` needs the Mentiora platform release that reads it (mentiora-ai/mentiora-platform#2387). Choosing an appearance by surface and appearances with their own content need the platform release that adds them (mentiora-ai/mentiora-platform#2388); an older page reads `appearance` as a look only.

- New `appearance` option that names a widget appearance, like `appearance: 'mobile'`. The SDK sends it trimmed in the `initialize` result, leaves it out when unset or blank, and throws on a non-string or a key over 64 characters. `'default'` forces the main look. A key the widget does not have is ignored.
- New `hints` option that pre-fills the widget's forms, like `hints: { email, name, orderId }`. The SDK sends it in the `initialize` result: trimmed, at most 20 values of at most 256 characters each. It throws on a non-string value. For one widget URL, while the app runs, it never sends a value it already sent for a different user. An older page ignores `hints`.
- Without `appearance`, a widget with an appearance that has no conditions and is set to show in mobile apps now opens in it. The page decides that from its own URL, so this needs no SDK option.

## 0.2.0

Speaks mobile bridge protocol **v1**.

- The `initialize` result carries `appId`, the iOS bundle identifier or Android package name, read from `expo-application` or else the `expo-constants` app config. Both are new optional peers. Without either, `appId` is left out.
- New `brand` option for an app that serves several brands, like `brand: 'be'`. The SDK sends it trimmed in the `initialize` result, leaves it out when unset or blank, and throws on a non-string or a key over 64 characters.

## 0.1.1

Speaks mobile bridge protocol **v1**.

- An inline `<MentioraWidget />` below a header or above a tab bar no longer gets empty bands above its header and below its composer. On iOS the SDK no longer pushes insets, since WKWebView's own `env(safe-area-inset-*)` already covers only the WebView. On Android the widget pushes the insets that overlap it, measured by `SafeAreaListener` from `react-native-safe-area-context` 5.5 or later, and the page uses them in place of `env()`. Older peers keep the window's insets.
- On Android the overlay's composer and footer no longer sit under the navigation bar. `initialWindowMetrics` is null on most cold starts, and its fallback had no bottom inset.
- On Android the keyboard no longer covers the composer. From targetSdk 35 the window does not resize for the keyboard, and WebView before M139 ignores it, so the widget now shrinks by the part the keyboard covers.
- A bare React Native app without `@react-native-async-storage/async-storage` or `react-native-safe-area-context` now bundles. Metro rejected both optional peers, because their `require` calls were not directly inside a `try`. A missing AsyncStorage now reports `storageUnavailable` with reason `peer-absent`.
- The `react-native-webview` floor is 13.6.3. Earlier versions do not bundle on React Native 0.76.

## 0.1.0

First release. Speaks mobile bridge protocol **v1**.

- `Mentiora.open()` shows the widget in an overlay drawn by `<MentioraHost />`, mounted once at the app root. An `open()` before `configure()` or before the host mounts is held until both exist, with a development warning after 5 seconds. `close()` hides the overlay and keeps the page loaded for the next open.
- `<MentioraWidget />` embeds the widget inline. `visible={false}` keeps it loaded off-screen.
- `widgetUrl` is the URL from the install snippet in Mentiora admin.
- Identity is a `getToken` callback or a token endpoint that the SDK fetches, caches and refreshes before `exp`. A new `identity` reloads the page. `Mentiora.logout()` rotates the install id and clears the cached token.
- An install that was signed in but has no `identity` now answers `initialize` with `-32002` and emits `identityError` with reason `identity_required`, so the page can ask the user to sign in again.
- `onEvent` reports `ready`, `close`, `openUrl`, `error`, `identityError`, `storageUnavailable`, `unreadCountChanged` and `installRefChanged`.
- Load failures, renderer crashes, and a page that never handshakes or never reports `ready` are retried, then end on an error screen with Retry and Dismiss. `strings` changes its copy and `renderError` replaces it.
- Notifications: `Mentiora.getInstallRef()`, `Mentiora.isMentioraPush(data)`, `Mentiora.handleNotificationTap(data)` and `Mentiora.open({ threadId })` route a push sent from the `message.missed` webhook to its thread.
- The page receives `mentiora/hide` and `mentiora/show` when the widget is hidden or shown, and when the app goes to the background and returns.
- Bridge methods: `initialize`, `refreshIdentity`, `openUrl`, `ready`, `identityError`, `close`, `backHandling` and `unreadCountChanged` (page to host); `back`, `show`, `hide` and `open` (host to page).
- No runtime dependencies. `@react-native-async-storage/async-storage` and `react-native-safe-area-context` are optional peers.
