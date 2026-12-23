/** The generated map data is only literals with types: no need for Babel (tools/pack/jest-transformer.js). */
const MAP_DATA = { '/src/data/(campus-(streets|pois|lots|walkways)|indoor/[^/]+)\\.ts$': '<rootDir>/tools/pack/jest-transformer.js' };
const shared = {
  roots: ['<rootDir>/src', '<rootDir>/tools'],
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

// Two kinds of test, told apart by their extension. Starting a pretend phone takes longer than most test
// files take to run, so only the ones that need React Native get one.
module.exports = {
  projects: [
    {
      ...shared,
      displayName: 'logic',
      testMatch: ['**/*.test.ts'],
      testEnvironment: 'node',
      transform: { ...MAP_DATA, '\\.[jt]sx?$': ['babel-jest', { caller: { name: 'metro', bundler: 'metro', platform: 'web' } }] },
      transformIgnorePatterns: ['/node_modules/(?!(react-native|@react-native|expo))'],
    },
    {
      ...shared,
      displayName: 'screens',
      testMatch: ['**/*.test.tsx'],
      preset: 'jest-expo',
      resolver: 'react-native-worklets/jest/resolver.js',
      transform: MAP_DATA,
    },
  ],
};
