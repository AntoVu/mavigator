/**
 * Reads the map data tools/pack packed into the build: a schema saying what each piece is, and one
 * string holding every number. The browser gets a string to walk instead of 600 KB of object literals
 * to download, parse and compile. Plain JavaScript because the packer runs this same file to check
 * that what it packed reads back exactly.
 *
 * Every schema node describes a list of values: `n` of them, which the caller knows.
 * - `['=', v]`       all of them are `v`
 * - `['#', d, diff]` numbers with `d` decimals, stored as they are or as steps from the last one
 * - `['s', p, diff]` strings that are `p` and a number: "n0", "n1"
 * - `['e', [..]]`    each one of a few distinct values
 * - `['j', [..]]`    just the values
 * - `['c']`          coordinates to six decimals
 * - `['[', len, of]` lists: their lengths, then everything in them end to end
 * - `['{', keys]`    objects, key by key; a key some lack comes with which ones have it
 */
function unpack([schema, body]) {
  let at = 0;
  /** The next number: 5 bits a character, the 6th saying more follow, the sign in the lowest bit. */
  const next = () => {
    let value = 0;
    let scale = 1;
    for (;;) {
      let code = body.charCodeAt(at++) - 35;
      if (code > 57) code--;
      value += (code & 31) * scale;
      if (code < 32) break;
      scale *= 32;
    }
    return value % 2 === 1 ? -(value - 1) / 2 : value / 2;
  };
  const numbers = (n, diff) => {
    const out = new Array(n);
    let last = 0;
    for (let i = 0; i < n; i++) out[i] = last = diff ? last + next() : next();
    return out;
  };

  const read = (node, n) => {
    const [kind, a, b] = node;
    if (kind === '=') return new Array(n).fill(a);
    if (kind === 'j') return a;
    if (kind === 'e') return numbers(n, 0).map((i) => a[i]);
    if (kind === 's') return numbers(n, b).map((i) => a + i);
    if (kind === '#') {
      const scale = 10 ** a;
      const out = numbers(n, b);
      if (a) for (let i = 0; i < n; i++) out[i] /= scale;
      return out;
    }
    if (kind === 'c') {
      const out = new Array(n);
      let lat = 0;
      let lng = 0;
      for (let i = 0; i < n; i++) {
        lat += next();
        lng += next();
        out[i] = { lat: lat / 1e6, lng: lng / 1e6 };
      }
      return out;
    }
    if (kind === '[') {
      const lengths = read(a, n);
      let total = 0;
      for (const length of lengths) total += length;
      const flat = read(b, total);
      let from = 0;
      return lengths.map((length) => flat.slice(from, (from += length)));
    }
    const out = Array.from({ length: n }, () => ({}));
    for (const [key, values, has] of a) {
      const owners = has ? read(has, n) : null;
      let count = n;
      if (owners) {
        count = 0;
        for (const owner of owners) count += owner;
      }
      const list = read(values, count);
      for (let i = 0, k = 0; i < n; i++) if (!owners || owners[i]) out[i][key] = list[k++];
    }
    return out;
  };
  return read(schema, 1)[0];
}

module.exports = { unpack };
