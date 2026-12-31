const assert = require('node:assert');

const { unpack } = require('../../src/data/unpack');

/** Packs a plain value (JSON-like, no undefined inside lists) for src/data/unpack.js, which lists the node kinds. */
function pack(value) {
  const body = [];
  const digits = (number) => {
    let out = '';
    let left = number < 0 ? -number * 2 + 1 : number * 2;
    do {
      const more = left >= 32;
      const code = (left % 32) + (more ? 32 : 0) + 35;
      // Skips the backslash, so the string needs no escapes.
      out += String.fromCharCode(code >= 92 ? code + 1 : code);
      left = Math.floor(left / 32);
    } while (left > 0);
    return out;
  };
  const plain = (list) => list.map(digits).join('');
  const steps = (list) => list.map((v, i) => digits(v - (i ? list[i - 1] : 0))).join('');
  /** Writes whole numbers whichever way is shorter; returns 1 when that is as steps. */
  const write = (list) => {
    const [a, b] = [plain(list), steps(list)];
    body.push(b.length < a.length ? b : a);
    return b.length < a.length ? 1 : 0;
  };
  const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
  const six = (v) => Math.round(v * 1e6);
  const isCoordinate = (v) =>
    Object.keys(v).length === 2 && [v.lat, v.lng].every((d) => typeof d === 'number' && six(d) / 1e6 === d);

  const list = (values) => {
    if (values.length === 0) return ['j', []];
    const first = values[0];
    if (!(typeof first === 'object' && first !== null) && values.every((v) => Object.is(v, first))) return ['=', first];
    if (values.every((v) => typeof v === 'number')) {
      for (let d = 0; d <= 6; d++) {
        const whole = values.map((v) => Math.round(v * 10 ** d));
        if (whole.every((v, i) => Number.isSafeInteger(v) && Object.is(d ? v / 10 ** d : v, values[i]))) return ['#', d, write(whole)];
      }
      return ['j', values];
    }
    if (values.every((v) => typeof v === 'string')) {
      const parts = values.map((v) => /^(.*?)(0|[1-9]\d{0,8})$/.exec(v));
      if (parts.every((p) => p && p[1] === parts[0]?.[1])) return ['s', parts[0][1], write(parts.map((p) => Number(p[2])))];
    }
    if (values.every((v) => Array.isArray(v))) {
      const lengths = list(values.map((v) => v.length));
      return ['[', lengths, list(values.flat())];
    }
    if (values.every(isObject)) {
      if (values.every(isCoordinate)) {
        let [lat, lng] = [0, 0];
        for (const v of values) {
          body.push(digits(six(v.lat) - lat), digits(six(v.lng) - lng));
          [lat, lng] = [six(v.lat), six(v.lng)];
        }
        return ['c'];
      }
      return [
        '{',
        [...new Set(values.flatMap(Object.keys))].map((key) => {
          const owners = values.map((v) => (key in v ? 1 : 0));
          const has = owners.includes(0) ? list(owners) : null;
          const column = list(values.filter((v) => key in v).map((v) => v[key]));
          return has ? [key, column, has] : [key, column];
        }),
      ];
    }
    if (values.some((v) => typeof v === 'object' && v !== null)) return ['j', values];
    const distinct = [...new Set(values)];
    if (distinct.length * 2 > values.length) return ['j', values];
    body.push(plain(values.map((v) => distinct.indexOf(v))));
    return ['e', distinct];
  };

  const schema = list([value]);
  const packed = [schema, body.join('')];
  // The whole point: not one value may change. JSON.parse, because that is how the build carries it.
  assert.deepStrictEqual(unpack(JSON.parse(JSON.stringify(packed))), value);
  return packed;
}

module.exports = { pack };
