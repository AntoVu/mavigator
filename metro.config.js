const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The generated map data goes into the build packed: see tools/pack.
config.transformer.babelTransformerPath = require.resolve('./tools/pack/metro-transformer.js');
// A module runs when something in it is first used rather than when the page opens: most of what a
// navigation library brings along is never reached on the first screen.
config.transformer.getTransformOptions = async () => ({ transform: { experimentalImportSupport: true, inlineRequires: true } });

// The website gets small versions of these libraries, holding just what the app uses (src/web/): on the
// web the full ones were a third of the code a phone had to download. Native builds use the real ones.
const WEB = {
  'react-native-reanimated': 'reanimated.tsx',
  'react-native-worklets': 'worklets.ts',
  'react-native-gesture-handler': 'gesture-handler.tsx',
  'react-native-svg': 'svg.tsx',
};
config.resolver.resolveRequest = (context, moduleName, platform) =>
  platform === 'web' && WEB[moduleName]
    ? { type: 'sourceFile', filePath: path.join(__dirname, 'src/web', WEB[moduleName]) }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;
