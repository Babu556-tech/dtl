import assert from 'node:assert/strict';
import { translations } from '../../client/src/shared/translations.js';

const langs = Object.keys(translations);
assert.deepEqual(langs.sort(), ['en', 'hi', 'kn'], 'Expected exact languages en, hi, kn');

const enKeys = Object.keys(translations.en).sort();
const knKeys = Object.keys(translations.kn).sort();
const hiKeys = Object.keys(translations.hi).sort();

assert.deepEqual(knKeys, enKeys, 'Kannada translation keys must match English keys exactly');
assert.deepEqual(hiKeys, enKeys, 'Hindi translation keys must match English keys exactly');

for (const lang of langs) {
  for (const key of enKeys) {
    assert.equal(typeof translations[lang][key], 'string', `Missing string value for ${lang}.${key}`);
    assert.ok(translations[lang][key].trim().length > 0, `Empty translation for ${lang}.${key}`);
  }
}

console.log(`✅ i18n parity check passed: ${enKeys.length} synchronized keys across en, kn, hi.`);

