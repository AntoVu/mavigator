/* global __dirname, __filename */
/**
 * Metro's Babel step for the generated map data (src/data/campus-*.ts, src/data/indoor/*.ts): packs it
 * (pack.js) into a string that is unpacked the first time it is read. Everything else goes to Expo's own
 * transformer untouched. The .ts files stay the source: the importer writes them and the tests read them.
 *
 * This matters twice: the page downloads and starts far less code, and Babel and Terser no longer walk
 * 5 MB of object literals, which was most of a deploy's build.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const upstream = require('@expo/metro-config/babel-transformer');
const ts = require('typescript');

const { pack } = require('./pack');

const isPacked = (filename) => /(^|[\\/])src[\\/]data[\\/](campus-(streets|pois|lots|walkways)|indoor[\\/][^\\/]+)\.ts$/.test(filename);

/** The data module's exports, by running it: these files are literals with type-only imports. */
function evaluate(src, filename) {
  const { outputText } = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  new Function('exports', 'require', outputText)(exports, (id) => {
    throw new Error(`${filename} imports ${id}: packed data files may only import types`);
  });
  return exports;
}

function packedSource(src, filename) {
  const lines = Object.entries(evaluate(src, filename)).map(([name, value]) => {
    const [schema, body] = pack(value);
    // A getter, so nothing is unpacked until something asks for it.
    return (
      `var ${name === 'default' ? '_default' : name};\n` +
      `Object.defineProperty(exports, ${JSON.stringify(name)}, { enumerable: true, get: function () { ` +
      `return ${name === 'default' ? '_default' : name} ||= unpack([JSON.parse(${JSON.stringify(JSON.stringify(schema))}), ${JSON.stringify(body)}]); } });`
    );
  });
  return `Object.defineProperty(exports, '__esModule', { value: true });\nvar unpack = require('@/data/unpack').unpack;\n${lines.join('\n')}\n`;
}

module.exports.transform = (args) =>
  upstream.transform(isPacked(args.filename) ? { ...args, src: packedSource(args.src, args.filename) } : args);

module.exports.getCacheKey = (...args) => {
  const hash = crypto.createHash('sha1').update(upstream.getCacheKey?.(...args) ?? '');
  for (const file of [__filename, path.join(__dirname, 'pack.js'), path.join(__dirname, '../../src/data/unpack.js')]) hash.update(fs.readFileSync(file));
  return hash.digest('hex');
};
module.exports.packedSource = packedSource;
