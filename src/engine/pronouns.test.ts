import assert from 'node:assert/strict';
import { pro } from './pronouns.ts';
assert.equal(pro('He is slow. He lives in his fort.', 'she', 'Sara'), 'She is slow. She lives in her fort.');
assert.equal(pro('He is slow. He lives in his fort.', 'they', 'Sara'), 'Sara is slow. Sara lives in their fort.');
assert.equal(pro('Give him a hat. The theme is here.', 'she', 'Sara'), 'Give her a hat. The theme is here.');
assert.equal(pro('He did it himself.', 'he', 'Bob'), 'He did it himself.');
console.log('pronouns ok');
