import { expect } from 'chai';
import sinon from 'sinon';
import SftpClient from 'ssh2-sftp-client';

import { uploadFile } from '../../../../../../src/shared/infrastructure/utils/sftp/sftp-client.ts';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Shared | Unit | Infrastructure | Utils | SFTP | sftp-client', function () {
  describe('#uploadFile', function () {
    const connection = { host: 'sftp.example.net', port: 22, username: 'pix', privateKey: 'private-key' };

    let connect: sinon.SinonStub;
    let put: sinon.SinonStub;
    let end: sinon.SinonStub;

    beforeEach(function () {
      connect = sinon.stub(SftpClient.prototype, 'connect').resolves();
      put = sinon.stub(SftpClient.prototype, 'put').resolves();
      end = sinon.stub(SftpClient.prototype, 'end').resolves();
    });

    it('uploads the content to the remote path then closes the connection', async function () {
      // when
      await uploadFile({ connection, content: '<xml/>', remotePath: '/depot/file.xml' });

      // then
      expect(connect).to.have.been.calledOnceWithExactly(connection);
      expect(put).to.have.been.calledOnceWithExactly(Buffer.from('<xml/>'), '/depot/file.xml');
      expect(end).to.have.been.calledOnceWithExactly();
      sinon.assert.callOrder(connect, put, end);
    });

    it('closes the connection when the upload fails', async function () {
      // given
      const uploadError = new Error('upload failed');
      put.rejects(uploadError);

      // when
      const error = await catchErr(uploadFile)({ connection, content: '<xml/>', remotePath: '/depot/file.xml' });

      // then
      expect(error).to.equal(uploadError);
      expect(end).to.have.been.calledOnceWithExactly();
    });
  });
});
