/**
 * `appId` and `brand` in the `initialize` result; the platform resolves a conversation's
 * brand from them. React Native exposes neither the bundle id nor the package name, and a
 * native module would end Expo Go support, so `appId` comes from Expo's optional modules.
 * A bare app without them sends none.
 */
import { Platform } from 'react-native';

const MAX_APP_ID = 255;
const MAX_BRAND = 64;

type ExpoApplication = { applicationId?: unknown };
type ExpoConstants = {
  default?: {
    expoConfig?: {
      ios?: { bundleIdentifier?: unknown };
      android?: { package?: unknown };
    } | null;
  };
};

const appIdOf = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const id = value.trim();
  return id.length > 0 && id.length <= MAX_APP_ID ? id : undefined;
};

// A bare `require` in the ESM build throws a `ReferenceError`.
export const loadAppId = (
  hasRequire: () => boolean = () => typeof require === 'function',
  requireApplication?: () => unknown,
  requireConstants?: () => unknown,
): string | undefined => {
  if (!hasRequire()) return undefined;
  try {
    // Directly inside `try`, or Metro fails the bundle when the peer is missing.
    // Reads the native value; throws when the app was not rebuilt with it.
    const mod = (
      requireApplication ? requireApplication() : require('expo-application')
    ) as ExpoApplication;
    const id = appIdOf(mod.applicationId);
    if (id) return id;
  } catch {
    // Absent or unlinked: fall through to the app config.
  }
  try {
    // Every Expo app has it. Prebuild writes the config's id into the native project.
    const mod = (
      requireConstants ? requireConstants() : require('expo-constants')
    ) as ExpoConstants;
    const config = mod.default?.expoConfig;
    if (Platform.OS === 'ios') return appIdOf(config?.ios?.bundleIdentifier);
    if (Platform.OS === 'android') return appIdOf(config?.android?.package);
    return undefined;
  } catch {
    return undefined;
  }
};

// Read while this module loads, inside Metro's guard. A lazy `require` after startup is the
// outermost one, so a throwing module factory (`expo-application` installed but the app not
// rebuilt) reaches `ErrorUtils.reportFatalError` before any `catch`, and crashes a release build.
export const hostAppId = loadAppId();

/** Trimmed; blank means unset. The platform checks it against the project's brands. */
export const parseBrand = (brand: unknown): string | undefined => {
  if (brand === undefined) return undefined;
  const key = typeof brand === 'string' ? brand.trim() : null;
  if (key === null || key.length > MAX_BRAND) {
    throw new Error(
      `mentiora: brand must be a string of at most ${MAX_BRAND} characters, like "be"; ` +
        `got ${JSON.stringify(brand)}.`,
    );
  }
  return key.length > 0 ? key : undefined;
};

/** Trimmed; blank means unset. A key the widget does not have falls back to its own choice. */
export const parseAppearance = (appearance: unknown): string | undefined => {
  if (appearance === undefined) return undefined;
  const key = typeof appearance === 'string' ? appearance.trim() : null;
  if (key === null || key.length > MAX_BRAND) {
    throw new Error(
      `mentiora: appearance must be a string of at most ${MAX_BRAND} characters, like "mobile"; ` +
        `got ${JSON.stringify(appearance)}.`,
    );
  }
  return key.length > 0 ? key : undefined;
};

// The hosted page applies the same limits; see its bridge v1 README.
const MAX_HINTS = 20;
const MAX_HINT_LENGTH = 256;

/** Throws on a wrong shape, which is a coding error; drops a blank or over-long value, which is
 *  user data and must not crash the app. Keeps the first 20; none left means absent. */
export const parseHints = (hints: unknown): Record<string, string> | undefined => {
  if (hints === undefined) return undefined;
  const proto =
    hints !== null && typeof hints === 'object' ? Object.getPrototypeOf(hints) : undefined;
  const entries =
    proto === Object.prototype || proto === null ? Object.entries(hints as object) : null;
  // Names the shape only: the values are the user's personal data and must not reach a crash report.
  if (entries === null || entries.some(([, value]) => typeof value !== 'string')) {
    throw new Error(
      'mentiora: hints must be an object of strings, like { email: "jane@example.com" }.',
    );
  }
  const kept = entries
    .map(([key, value]) => [key.trim(), String(value).trim()] as const)
    .filter(([key, value]) => key.length > 0 && value.length > 0 && value.length <= MAX_HINT_LENGTH)
    .slice(0, MAX_HINTS);
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
};

/** The user a handshake is for: `sub:<sub>` signed in, `anon:<installId>` anonymous, or `null` for a
 *  token whose `sub` the SDK cannot read. The prefixes keep a `sub` of `anon:…` apart. */
export const hintUser = (
  sub: string | null,
  identityToken: string | undefined,
  installId: string,
) => (identityToken === undefined ? `anon:${installId}` : sub === null ? null : `sub:${sub}`);

/** Drops each hint whose value was already sent for a different user and records the rest for
 *  `user`. By value, so neither several widgets on one embed key nor a hints object recreated in
 *  render can carry one user's values to the next. */
export const withholdForeignHints = (
  owners: Map<string, string>,
  user: string | null,
  hints: Record<string, string> | undefined,
): Record<string, string> | undefined => {
  if (user === null || hints === undefined) return undefined;
  const kept = Object.entries(hints).filter(([, value]) => (owners.get(value) ?? user) === user);
  for (const [, value] of kept) owners.set(value, user);
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
};
