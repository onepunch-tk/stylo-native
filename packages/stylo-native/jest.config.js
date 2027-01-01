/** Two projects: native (@react-native/jest-preset) / web (react-native-web + jsdom). */
module.exports = {
  projects: [
    {
      displayName: 'native',
      preset: 'react-native',
      rootDir: __dirname,
      testMatch: ['<rootDir>/src/__tests__/**/*.test.[jt]s?(x)'],
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/src/__tests__/web/'],
    },
    {
      displayName: 'web',
      rootDir: __dirname,
      testEnvironment: 'node', // SSR (renderToString) path. Tests the RNW server sheet without a DOM
      testMatch: ['<rootDir>/src/__tests__/web/**/*.test.[jt]s?(x)'],
      moduleNameMapper: { '^react-native$': 'react-native-web' },
      transform: { '\\.[jt]sx?$': 'babel-jest' },
      setupFiles: ['<rootDir>/jest.web.setup.js'],
    },
  ],
};
