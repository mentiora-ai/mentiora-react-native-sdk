# Mentiora React Native SDK

Mentiora chat for React Native and Expo. It is pure JavaScript on top of `react-native-webview`, so it runs in Expo Go, dev builds and bare React Native.

## Install

Requires React 18+, React Native 0.76+ and `react-native-webview` 13.6.3–16.

```sh
npm install @mentiora-ai/react-native-sdk react-native-webview @react-native-async-storage/async-storage react-native-safe-area-context
```

In an Expo app, use `npx expo install`. AsyncStorage keeps the anonymous user across launches; `react-native-safe-area-context` supplies safe-area insets.

## Overlay

`widgetUrl` comes from the install snippet in Mentiora admin. Mount `<MentioraHost />` once, as the last child of your app root, so it draws over your navigator.

```tsx
import { Mentiora, MentioraHost } from '@mentiora-ai/react-native-sdk';

Mentiora.configure({ widgetUrl: 'https://widget.<your-workspace>.mentiora.ai/h/rn/pk_wgt_…' });

export default function App() {
  return (
    <>
      <YourNavigator />
      <MentioraHost />
    </>
  );
}

Mentiora.open();
Mentiora.open({ threadId });
Mentiora.close();
```

`open()` called before `configure()` or before the host mounts is held until both exist. `close()` hides the overlay and keeps the page loaded for the next open.

## Inline

Place `<MentioraWidget />` in your own layout. To keep it loaded off-screen, pass `visible={false}` instead of unmounting it.

```tsx
import { MentioraWidget } from '@mentiora-ai/react-native-sdk';

<MentioraWidget widgetUrl={widgetUrl} identity={identity} visible={onSupportTab} />
```

## Identity

Omit `identity` for anonymous chat. It is compared by reference, and a new object reloads the page, so define it outside render. Pass either a callback:

```ts
const identity = { getToken: () => api.fetchIdentityToken() };
```

or a token endpoint for the SDK to call:

```ts
const identity = {
  endpoint: 'https://api.acme.com/mentiora/token',
  headers: () => ({ Authorization: `Bearer ${yourAuthToken()}` }),
  body: () => ({ locale }),
};
```

The SDK sends a JSON `POST` and accepts `{ "token": "…" }`, `{ "identityToken": "…" }` or a bare string. The token is a JWT whose `exp - iat` is at most 3600 seconds. The SDK caches it and refreshes it before `exp`.

Call `Mentiora.logout()` when the user signs out, and detach their device token in your backend. After a signed-in session, the install stays marked as signed in until `logout()`. Until then, each open without `identity` fails with an `identityError`.

## Brands

If one app serves several brands, pass the brand key, like `be`, that the project defines on the Mentiora platform. The SDK trims it and throws on a key longer than 64 characters.

```ts
Mentiora.configure({ widgetUrl, brand: 'be' });
```

The SDK also sends the app's bundle identifier (iOS) or package name (Android), so Mentiora can tell your apps apart without `brand`. It reads the id from `expo-application` when the app has it, and otherwise from the `expo-constants` app config. A bare React Native app without either module sends no app id; pass `brand` there.

## Appearances

A widget can have named appearances in Mentiora admin (Widget → Theme → Appearances), each with its own theme and, optionally, its own conversation starters and header. An appearance with no conditions that is set to show in **Mobile app** is used in your app with no code.

To choose one yourself, pass its key. `'default'` forces the main look. The SDK trims the key and throws on a non-string or a key longer than 64 characters.

The page reads the key when it loads. Changing `appearance` later does not reload it.

```ts
Mentiora.configure({ widgetUrl, appearance: 'mobile_dark' });
```

## Pre-fill forms

`hints` pre-fills the widget's forms, such as the handoff form that asks where your team can reach the user. The user sees each value and can change it. Mentiora receives an unedited hint only when they submit; once the user edits it, the value is their input and joins the form's draft like anything they type.

```ts
Mentiora.configure({
  widgetUrl,
  identity,
  hints: { email: user.email, name: user.name, orderId: '10023' },
});
```

- `email` fills the first email field named `email` or `email_address`; a field such as `recipient_email` needs its own key. `name` fills the field named `name` or `full_name`, cleaned and cut to 100 characters. The handoff form shows a **Name** field only when `name` is set and the identity token has no name.
- Any other key fills the form field with that name, in any spelling: `orderId`, `order_id` and `order-id` all fill `order_id`. Textarea and file fields never fill.
- At most 20 hints, each at most 256 characters. The SDK trims values and drops a blank or longer one. A non-string value throws.
- Hints are not identity. A hinted value counts as something the user typed. A claim in the identity token, or a value the form already holds, outranks a hint.
- The page reads hints when it loads. Changing `hints` later does not reload it.
- For one widget URL, while the app runs, the SDK never sends a value it already sent for a different user. The user is the token's `sub`, or the anonymous install that `Mentiora.logout()` replaces. The user it was first sent for gets it again. So values already sent while the user was anonymous are not sent after sign-in, and a value every user shares, such as a country code, stops after the first switch. The record is kept in memory: after an app restart, stop passing a signed-out user's hints yourself.

The [web widget](https://mentiora.ai/docs/web-widget/configuration#pre-fill-forms) takes the same hints as `data-hint-*` attributes. An older Mentiora page ignores `hints`.

## Events

```ts
Mentiora.configure({
  widgetUrl,
  onEvent: (event) => {
    if (event.type === 'unreadCountChanged') setBadge(event.count);
  },
});
```

| Event | Payload |
| --- | --- |
| `ready` | The page has rendered. |
| `close` | The user closed the widget. |
| `openUrl` | `url`, a link the page opened. By default the SDK opens `https:`, `mailto:` and `tel:` links; return `true` from `onOpenUrl` to handle a link yourself. |
| `error` | `code`: `load_failed`, `handshake_timeout` or `renderer_crashed`. |
| `identityError` | `reason`. |
| `storageUnavailable` | `reason`: `peer-absent` or `load-threw`. |
| `unreadCountChanged` | `count`, only while the page is loaded. |
| `installRefChanged` | `installRef`, or `null` after `logout()`. |

## Error screen

If the page cannot load, the SDK shows a screen with Retry and Dismiss. Change its copy with `strings`, or replace it with `renderError`, which must offer `dismiss`.

```tsx
Mentiora.configure({
  widgetUrl,
  renderError: ({ retry, dismiss }) => <BrandedError onRetry={retry} onClose={dismiss} />,
});
```

## Notifications

1. Enable the `message.missed` webhook in Mentiora admin under Integrations. It names the user by `externalUserId`, or by `installRef` when anonymous. Store the device token under that key, using `Mentiora.getInstallRef()` and the `installRefChanged` event (`null` means detach).
2. From the webhook, send a push with this data, collapsed by `threadId`:

   ```json
   { "mentiora": "1", "threadId": "<threadId from the webhook>" }
   ```

3. On tap, call `Mentiora.handleNotificationTap(data)`. See [`example/src/push.ts`](example/src/push.ts) for `expo-notifications`.

## API

| | |
| --- | --- |
| `Mentiora.configure(config)` | Sets `widgetUrl`, `identity`, `brand`, `appearance`, `hints`, `onEvent`, `onOpenUrl`, `storage`, `strings` and `renderError`. Throws on a malformed `widgetUrl`, `brand`, `appearance` or `hints`. |
| `Mentiora.open({ threadId? })` | Shows the overlay. |
| `Mentiora.close()` | Hides it and keeps the page loaded. |
| `Mentiora.logout()` | Rotates the install id, clears the token and reloads. |
| `Mentiora.getInstallRef()` | The anonymous user's webhook key, or `null` before the first open. |
| `Mentiora.isMentioraPush(data)` | Whether a push data block is Mentiora's. |
| `Mentiora.handleNotificationTap(data)` | Call on every notification tap. Opens the thread of a Mentiora push; returns `false` for any other. |
| `<MentioraHost />` | The overlay. Mount it once. |
| `<MentioraWidget />` | Inline widget. Takes the config above plus `visible`. |

`storage` replaces AsyncStorage for the install id, with the same `getItem`, `setItem` and `removeItem`.

## Example

[`example/`](example/README.md) is an Expo app that drives both entry points against your widget.

## Development

Requires [Bun](https://bun.sh) 1.4.2 and Node 24.15.0. To release, merge a PR that bumps `version` in `package.json`, runs `bun run gen:version`, and adds a `## x.y.z` section to `CHANGELOG.md`. Then run **Actions → Release → Run workflow** on `main`: it publishes to npm (a version like `0.2.0-beta.1` goes to the `next` dist-tag), tags the commit, and creates the GitHub Release from the changelog section.

```sh
bun install
bun run typecheck && bun run lint && bun run test && bun run build
```

## License

[Apache-2.0](LICENSE)
