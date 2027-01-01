import hasReadableText from 'mon-pix/utils/proposals-parser/has-readable-text';
import { module, test } from 'qunit';

module('Unit | Utils | Proposals Parser | hasReadableText', function () {
  [
    { text: 'Nom :', expected: true },
    { text: '<br/>1.', expected: true },
    { text: '<br/><br/>', expected: false },
    { text: '<br/>&nbsp;- ', expected: false },
    { text: '', expected: false },
    { text: null, expected: false },
    { text: undefined, expected: false },
  ].forEach(({ text, expected }) => {
    test(`should return ${expected} for ${JSON.stringify(text)}`, function (assert) {
      assert.strictEqual(hasReadableText(text), expected);
    });
  });
});
