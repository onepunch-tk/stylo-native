// The only module core imports from react-native. Uses only the public StyleSheet (no deep imports: internal paths change between RN versions and break pure JS / `expo install` compatibility).
import { StyleSheet } from 'react-native';

/** Only plain style objects are passed in (never arrays, functions, or markers). Returns the same object on RN, the compiled result on RNW. @internal */
export function createStyles<T extends object>(obj: T): T {
  return StyleSheet.create(obj as never) as unknown as T;
}
