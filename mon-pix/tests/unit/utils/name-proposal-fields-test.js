import nameProposalFields from 'mon-pix/utils/name-proposal-fields';
import { module, test } from 'qunit';

module('Unit | Utility | name-proposal-fields', function () {
  const intl = { t: (key, { number }) => `Réponse ${number}` };

  test('should name a numbered field with its number and the text before it', function (assert) {
    const blocks = [
      { type: 'text', text: 'Nom :' },
      { type: 'input', input: 'rep1', ariaLabel: '1', autoAriaLabel: true },
    ];

    const [text, field] = nameProposalFields(blocks, intl);

    assert.strictEqual(text.textId, 'rep1-text');
    assert.strictEqual(field.ariaLabel, 'Réponse 1');
    assert.strictEqual(field.precedingText, 'Nom :');
    assert.strictEqual(field.labelledBy, 'rep1-text rep1');
  });

  test('should only number a field without readable text before it', function (assert) {
    const blocks = [
      { type: 'text', text: '<br>' },
      { type: 'input', input: 'rep1', ariaLabel: '1', autoAriaLabel: true },
    ];

    const [text, field] = nameProposalFields(blocks, intl);

    assert.strictEqual(text.textId, undefined);
    assert.strictEqual(field.ariaLabel, 'Réponse 1');
    assert.strictEqual(field.labelledBy, undefined);
  });

  test('should keep the label written by the author, without its default value', function (assert) {
    const blocks = [
      { type: 'text', text: 'Nom :' },
      { type: 'input', input: 'rep1', ariaLabel: 'Votre nom#Dupont', autoAriaLabel: false },
    ];

    const [, field] = nameProposalFields(blocks, intl);

    assert.strictEqual(field.ariaLabel, 'Votre nom');
    assert.strictEqual(field.labelledBy, undefined);
  });
});
