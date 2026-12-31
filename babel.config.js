module.exports = (api) => {
  const web = api.caller((caller) => caller?.platform) === 'web';
  api.cache.using(() => String(web));
  return {
    // Worklets are for the phones' second thread; on the web they only add a copy of each function as text.
    presets: [['babel-preset-expo', web ? { reanimated: false, worklets: false } : {}]],
  };
};
