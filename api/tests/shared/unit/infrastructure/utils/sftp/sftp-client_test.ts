import { expect } from 'chai';
import sinon from 'sinon';

import { uploadFile } from '../../../../../../src/shared/infrastructure/utils/sftp/sftp-client.ts';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Shared | Unit | Infrastructure | Utils | SFTP | sftp-client', function () {
  describe('#uploadFile', function () {
    const connection = { host: 'sftp.example.net', port: 22, username: 'pix', privateKey: 'private-key' };
    let client: { connect: sinon.SinonStub; put: sinon.SinonStub; end: sinon.SinonStub };

    beforeEach(function () {
      client = {
        connect: sinon.stub().resolves(),
        put: sinon.stub().resolves(),
        end: sinon.stub().resolves(),
      };
    });

    it('uploads the content to the remote path then closes the connection', async function () {
      // when
      await uploadFile(
        { connection, content: '<xml/>', remotePath: '/depot/file.xml' },
        { createClient: () => client },
      );

      // then
      expect(client.connect).to.have.been.calledOnceWithExactly(connection);
      expect(client.put).to.have.been.calledOnceWithExactly(Buffer.from('<xml/>'), '/depot/file.xml');
      expect(client.end).to.have.been.calledOnceWithExactly();
      sinon.assert.callOrder(client.connect, client.put, client.end);
    });

    it('closes the connection when the upload fails', async function () {
      // given
      const uploadError = new Error('upload failed');
      client.put.rejects(uploadError);

      // when
      const error = await catchErr(uploadFile)(
        { connection, content: '<xml/>', remotePath: '/depot/file.xml' },
        { createClient: () => client },
      );

      // then
      expect(error).to.equal(uploadError);
      expect(client.end).to.have.been.calledOnceWithExactly();
    });
  });
});
