// babel-preset-expo (SDK 57) automatically includes the worklets plugin when react-native-worklets is installed. Listing it explicitly surfaces the Reanimated 4 requirement; the transform output is identical.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-worklets/plugin'],
  };
};
