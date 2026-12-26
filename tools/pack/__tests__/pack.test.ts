import fs from 'node:fs';
import path from 'node:path';

import { pack } from '../pack';
import { packedSource } from '../metro-transformer';
import { unpack } from '../../../src/data/unpack';

const roundTrip = (value: unknown) => unpack(JSON.parse(JSON.stringify(pack(value))));

describe('packing map data', () => {
  it.each([
    ['numbers of every kind', [0, -1, 5.39, 1e-6, 123456789, 0.1 + 0.2, -97.118205]],
    ['ids in and out of order', ['n0', 'n1', 'n7', 'n3', 'n10', 'n007', 'other']],
    ['repeated and one-off words', ['1', 'B', '1', '1', '2', 'B', '1', 'Room "9\\"']],
    ['objects missing keys', [{ a: 1 }, { b: true }, { a: 2, b: false, c: [] }, {}]],
    ['coordinates, coarse and too fine to round', [{ lat: 32.733062, lng: -97.118205 }, { lat: 1.23456789, lng: 2 }]],
    ['nested lists', { rings: [[[1, 2], []], []], name: null, floors: { '1': { rooms: [] }, B: { rooms: [{ room: '9' }] } } }],
  ])('brings back %s exactly', (_name, value) => {
    expect(roundTrip(value)).toStrictEqual(value);
  });

  // The build checks every file this way too; this says so before a deploy does.
  it.each(['campus-streets', 'campus-pois', 'campus-lots', 'campus-walkways', 'indoor/academic-nedderman-hall'])('packs %s to under half its size', (name) => {
    const file = path.join(__dirname, '../../../src/data', `${name}.ts`);
    const source = fs.readFileSync(file, 'utf8');
    expect(packedSource(source, file).length).toBeLessThan(source.length / 2);
  });
});
