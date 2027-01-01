// Jest (babel-jest) only. The bob build uses bob's own preset (configFile:false).
// Both presets strip type-only class fields without initializers (ThemedSheet.__stylo) (allowDeclareFields=false).
module.exports = {
  presets: ['module:@react-native/babel-preset'],
};
