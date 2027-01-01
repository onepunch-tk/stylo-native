const preset = require('jest-expo/jest-preset');
// watchPlugins is a global option, so omit it from project config.
const { watchPlugins: _watchPlugins, ...android } = require('jest-expo/android/jest-preset');

// Workspace symlinks resolve to realpath(packages/stylo-native/lib/), so they don't match the node_modules pattern.
// lib/commonjs is already transformed CJS, so exclude it from transformation.
const transformIgnorePatterns = [...preset.transformIgnorePatterns, '/packages/stylo-native/lib/'];

// jest-expo's platform preset (jest-expo/android) replaces the babel-jest entry with one that only has a caller,
// so in this app with no babel config file, the default babel preset added by the root preset disappears. Re-add the root one with only the platform changed.
const babelKey = '\\.[jt]sx?$';
const [, babelOpts] = preset.transform[babelKey];
android.transform[babelKey] = ['babel-jest', { ...babelOpts, caller: { ...babelOpts.caller, platform: 'android' } }];

module.exports = {
  projects: [
    { preset: 'jest-expo', transformIgnorePatterns },
    // Only the screen that branches on Platform.OS (dynamic-color) is also run once with the Android preset.
    { ...android, transformIgnorePatterns, testMatch: ['<rootDir>/__tests__/dynamic-color.test.tsx'] },
  ],
};
