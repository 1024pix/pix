import xmldom from '@xmldom/xmldom';
import { expect } from 'chai';

import { OdsUtilsBuilder } from '../../../../../../../src/certification/enrolment/infrastructure/utils/ods/write-ods-utils.js';

const NAMESPACES = 'xmlns:table="table namespace" xmlns:text="text namespace" xmlns:office="office namespace"';

describe('Unit | Certification | Enrolment | Infrastructure | Utils | Ods | OdsUtilsBuilder', function () {
  describe('#withData', function () {
    it('should replace the placeholders with the data', function () {
      // given
      const builder = _createBuilder('<text:p>SESSION_ID</text:p><text:p>Some text</text:p><text:p>ROOM</text:p>');

      // when
      builder.withData({ id: '123', room: 'Salle 1' }, [
        { placeholder: 'SESSION_ID', propertyName: 'id' },
        { placeholder: 'ROOM', propertyName: 'room' },
      ]);

      // then
      _expectContent(builder, '<text:p>123</text:p><text:p>Some text</text:p><text:p>Salle 1</text:p>');
    });

    it('should ignore the placeholders missing from the template', function () {
      // given
      const builder = _createBuilder('<text:p>SESSION_ID</text:p>');

      // when
      builder.withData({ id: '123', room: 'Salle 1' }, [
        { placeholder: 'ROOM', propertyName: 'room' },
        { placeholder: 'SESSION_ID', propertyName: 'id' },
      ]);

      // then
      _expectContent(builder, '<text:p>123</text:p>');
    });
  });

  describe('#withValidatorRestrictedList', function () {
    [true, false].forEach((allowEmptyCell) => {
      it(`should restrict the cell to the list when allowEmptyCell is ${allowEmptyCell}`, function () {
        // given
        const builder = _createBuilder('<table:content-validations/>');

        // when
        builder.withValidatorRestrictedList({
          validatorName: 'billingModeValidator',
          restrictedList: ['Gratuite', 'Payante'],
          allowEmptyCell,
          tooltipTitle: 'Tarification',
          tooltipContentLines: ['Options possibles', '- Gratuite'],
        });

        // then
        _expectContent(
          builder,
          `<table:content-validations>
            <table:content-validation table:name="billingModeValidator" table:condition="of:cell-content-is-in-list(&quot;Gratuite&quot;;&quot;Payante&quot;)" table:allow-empty-cell="${allowEmptyCell}">
              <table:help-message table:title="Tarification" table:display="true">
                <text:p>Options possibles</text:p>
                <text:p>- Gratuite</text:p>
              </table:help-message>
              <table:error-message table:display="true" table:message-type="stop"/>
            </table:content-validation>
          </table:content-validations>`,
        );
      });
    });

    it('should only add the tooltip when there is no list', function () {
      // given
      const builder = _createBuilder('<table:content-validations/>');

      // when
      builder.withValidatorRestrictedList({
        validatorName: 'val-prepayment-code',
        restrictedList: undefined,
        tooltipTitle: 'Code de prépaiement',
        tooltipContentLines: ['Requis pour un achat de crédits combinés'],
      });

      // then
      _expectContent(
        builder,
        `<table:content-validations>
          <table:content-validation table:name="val-prepayment-code">
            <table:help-message table:title="Code de prépaiement" table:display="true">
              <text:p>Requis pour un achat de crédits combinés</text:p>
            </table:help-message>
            <table:error-message table:display="true" table:message-type="stop"/>
          </table:content-validation>
        </table:content-validations>`,
      );
    });
  });

  describe('#incrementRowsColumnSpan', function () {
    it('should only widen the last spanned cell of the targeted rows', function () {
      // given
      const builder = _createBuilder(
        `<table:table-row><table:table-cell table:number-columns-spanned="5"/></table:table-row>
        <table:table-row>
          <table:table-cell table:number-columns-spanned="3"/>
          <table:table-cell table:number-columns-spanned="2"/>
          <table:table-cell table:number-columns-repeated="10"/>
        </table:table-row>
        <table:table-row><table:table-cell table:number-columns-repeated="10"/></table:table-row>
        <table:table-row><table:table-cell table:number-columns-spanned="5"/></table:table-row>`,
      );

      // when
      builder.incrementRowsColumnSpan({ startLine: 1, endLine: 2, increment: 2 });

      // then
      _expectContent(
        builder,
        `<table:table-row><table:table-cell table:number-columns-spanned="5"/></table:table-row>
        <table:table-row>
          <table:table-cell table:number-columns-spanned="3"/>
          <table:table-cell table:number-columns-spanned="4"/>
          <table:table-cell table:number-columns-repeated="10"/>
        </table:table-row>
        <table:table-row><table:table-cell table:number-columns-repeated="10"/></table:table-row>
        <table:table-row><table:table-cell table:number-columns-spanned="5"/></table:table-row>`,
      );
    });
  });

  describe('#withColumnGroupHeader', function () {
    it('should add a header before the last two cells, with the style of the birthplace header', function () {
      // given
      const builder = _createBuilder(
        `<table:table-row><table:table-cell><text:p>Title</text:p></table:table-cell></table:table-row>
        <table:table-row>
          <table:table-cell table:style-name="ce123">
            <text:p>candidate-list-template.headers.birthplace</text:p>
          </table:table-cell>
          <table:table-cell table:number-columns-repeated="10"/>
          <table:table-cell/>
        </table:table-row>`,
      );

      // when
      builder.withColumnGroupHeader({
        headerLabels: ['Certification', 'complémentaire'],
        numberOfColumns: 3,
        lineNumber: 1,
        rowspan: 2,
      });

      // then
      _expectContent(
        builder,
        `<table:table-row><table:table-cell><text:p>Title</text:p></table:table-cell></table:table-row>
        <table:table-row>
          <table:table-cell table:style-name="ce123">
            <text:p>candidate-list-template.headers.birthplace</text:p>
          </table:table-cell>
          <table:table-cell table:style-name="ce123" table:number-rows-spanned="2" table:number-columns-spanned="3">
            <text:p>Certification</text:p>
            <text:p>complémentaire</text:p>
          </table:table-cell>
          <table:covered-table-cell table:number-columns-repeated="2"/>
          <table:table-cell table:number-columns-repeated="10"/>
          <table:table-cell/>
        </table:table-row>`,
      );
    });
  });

  describe('#updateXmlRows', function () {
    it('should replace the template row with one row per data', function () {
      // given
      const builder = _createBuilder(
        `<table:table>
          <table:table-row><table:table-cell><text:p>Header</text:p></table:table-cell></table:table-row>
          <table:table-row>
            <table:table-cell office:value-type="string"><text:p>LAST_NAME</text:p></table:table-cell>
          </table:table-row>
        </table:table>`,
      );

      // when
      builder.updateXmlRows({
        rowMarkerPlaceholder: 'LAST_NAME',
        rowTemplateValues: [{ placeholder: 'LAST_NAME', propertyName: 'lastName' }],
        dataToInject: [{ lastName: 'Lovelace' }, { lastName: 'Hopper' }],
      });

      // then
      _expectContent(
        builder,
        `<table:table>
          <table:table-row><table:table-cell><text:p>Header</text:p></table:table-cell></table:table-row>
          <table:table-row>
            <table:table-cell office:value-type="string"><text:p>Lovelace</text:p></table:table-cell>
          </table:table-row>
          <table:table-row>
            <table:table-cell office:value-type="string"><text:p>Hopper</text:p></table:table-cell>
          </table:table-row>
        </table:table>`,
      );
    });

    it('should set both the value and the displayed text of a date', function () {
      // given
      const builder = _createBuilder(_buildRow('<table:table-cell office:value-type="date"><text:p>VALUE</text:p>'));

      // when
      _updateRow(builder, { value: '2001-02-03' });

      // then
      _expectContent(
        builder,
        _buildRow(
          '<table:table-cell office:value-type="date" office:date-value="2001-02-03"><text:p>03/02/2001</text:p>',
        ),
      );
    });

    it('should set both the value and the displayed text of a percentage', function () {
      // given
      const builder = _createBuilder(
        _buildRow('<table:table-cell office:value-type="percentage"><text:p>VALUE</text:p>'),
      );

      // when
      _updateRow(builder, { value: 0.15 });

      // then
      _expectContent(
        builder,
        _buildRow('<table:table-cell office:value-type="percentage" office:value="0.15"><text:p>15 %</text:p>'),
      );
    });

    it('should clear the cell when the value is empty', function () {
      // given
      const builder = _createBuilder(
        _buildRow(
          '<table:table-cell table:style-name="ce1" office:value-type="percentage" office:value="1"><text:p>VALUE</text:p>',
        ),
      );

      // when
      _updateRow(builder, { value: '' });

      // then
      _expectContent(builder, _buildRow('<table:table-cell table:style-name="ce1">'));
    });

    it('should link the cell to its validator', function () {
      // given
      const builder = _createBuilder(_buildRow('<table:table-cell office:value-type="string"><text:p>VALUE</text:p>'));

      // when
      _updateRow(builder, { value: 'Gratuite', validator: 'billingModeValidator' });

      // then
      _expectContent(
        builder,
        _buildRow(
          '<table:table-cell office:value-type="string" table:content-validation-name="billingModeValidator"><text:p>Gratuite</text:p>',
        ),
      );
    });
  });
});

function _createBuilder(content: string) {
  return new OdsUtilsBuilder({ template: _buildXml(content), translate: (key: string) => key });
}

function _buildRow(openedCell: string) {
  return `<table:table-row>
    <table:table-cell><text:p>MARKER</text:p></table:table-cell>
    ${openedCell}</table:table-cell>
  </table:table-row>`;
}

function _updateRow(builder: OdsUtilsBuilder, { value, validator }: { value: string | number; validator?: string }) {
  builder.updateXmlRows({
    rowMarkerPlaceholder: 'MARKER',
    rowTemplateValues: [{ placeholder: 'VALUE', propertyName: 'value', validator }],
    dataToInject: [{ value }],
  });
}

function _expectContent(builder: OdsUtilsBuilder, expectedContent: string) {
  const actualXml = new xmldom.XMLSerializer().serializeToString(builder.xmlDom);
  const expectedDom = new xmldom.DOMParser().parseFromString(_buildXml(expectedContent), 'text/xml');
  expect(actualXml).to.equal(new xmldom.XMLSerializer().serializeToString(expectedDom));
}

function _buildXml(content: string) {
  return `<xml ${NAMESPACES}>${content}</xml>`.replaceAll(/>\s+</g, '><');
}
