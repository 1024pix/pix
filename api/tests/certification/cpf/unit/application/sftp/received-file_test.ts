import { expect } from 'chai';

import { ReceivedFile } from '../../../../../../src/certification/cpf/application/sftp/received-file.ts';

describe('Certification | CPF | Unit | Application | SFTP | ReceivedFile', function () {
  it('puts the chunks back in order', function () {
    const file = new ReceivedFile({ filename: 'receipt.xml', maxSize: 100 });
    file.write(3, Buffer.from('def'));
    file.write(0, Buffer.from('abc'));

    expect(file.toBuffer().toString()).to.equal('abcdef');
  });

  it('refuses a file with a missing chunk', function () {
    const file = new ReceivedFile({ filename: 'receipt.xml', maxSize: 100 });
    file.write(3, Buffer.from('def'));

    expect(() => file.toBuffer()).to.throw('File is incomplete');
  });

  it('stays unusable once a chunk was refused', function () {
    const file = new ReceivedFile({ filename: 'receipt.xml', maxSize: 4 });
    file.write(0, Buffer.from('abc'));

    expect(() => file.write(3, Buffer.from('def'))).to.throw('File is larger than 4 bytes');
    expect(() => file.toBuffer()).to.throw('File is incomplete');
  });
});
