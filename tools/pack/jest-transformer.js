/**
 * Jest's transform for the generated map data. The files are literals with type annotations, so all they
 * need is the types taken off: TypeScript does that in milliseconds where Babel took most of the test run.
 */
const crypto = require('node:crypto');
const ts = require('typescript');

module.exports = {
  process: (src, fileName) => ({
    code: ts.transpileModule(src, { fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
  }),
  getCacheKey: (src) => crypto.createHash('sha1').update(ts.version).update(src).digest('hex'),
};
