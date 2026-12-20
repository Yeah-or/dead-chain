import test from 'node:test';
import assert from 'node:assert/strict';
import { HalfFloatType, UnsignedByteType } from 'three';
import { sceneFormat } from '../src/render.js';

test('MSAA samples must be supported by colour and depth buffers', () => {
  const gl = {
    RGBA16F: [4,2], RGBA8: [4], DEPTH_COMPONENT24: [4,2],
    getExtension: () => true, getInternalformatParameter: (_, f) => f,
  };
  assert.deepEqual(sceneFormat(gl), { type: HalfFloatType, samples: 4, reduced: 2 });
  gl.DEPTH_COMPONENT24 = [2];
  assert.equal(sceneFormat(gl).samples, 2);
  gl.getExtension = () => false;
  assert.deepEqual(sceneFormat(gl), { type: UnsignedByteType, samples: 0, reduced: 0 });
});
