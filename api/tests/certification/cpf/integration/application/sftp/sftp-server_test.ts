import type { AddressInfo } from 'node:net';

import { expect } from 'chai';
import sinon from 'sinon';
import ssh2, { type Server } from 'ssh2';
import SftpClient from 'ssh2-sftp-client';

import { createSftpServer } from '../../../../../../src/certification/cpf/application/sftp/sftp-server.ts';

const MAX_FILE_SIZE = 200_000;

describe('Certification | CPF | Integration | Application | SFTP | sftp-server', function () {
  let cdcKeys: { private: string; public: string };
  let storeFile: sinon.SinonStub;
  let server: Server;
  let client: SftpClient;

  beforeEach(async function () {
    cdcKeys = generateKeyPair();
    storeFile = sinon.stub().resolves();
    server = createSftpServer({
      hostPrivateKey: generateKeyPair().private,
      username: 'cdc',
      authorizedKeys: [cdcKeys.public],
      maxFileSize: MAX_FILE_SIZE,
      storeFile,
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    client = new SftpClient();
  });

  afterEach(async function () {
    await client.end().catch(() => undefined);
    server.close();
  });

  function getConnection() {
    const { port } = server.address() as AddressInfo;
    return { host: '127.0.0.1', port, username: 'cdc', privateKey: cdcKeys.private };
  }

  describe('authentication', function () {
    it('refuses an unknown key', async function () {
      const { private: privateKey } = generateKeyPair();

      await expect(client.connect({ ...getConnection(), privateKey })).to.be.rejectedWith(/authentication/i);
    });

    it('refuses another username', async function () {
      await expect(client.connect({ ...getConnection(), username: 'root' })).to.be.rejectedWith(/authentication/i);
    });

    it('refuses a password', async function () {
      const connection = { ...getConnection(), privateKey: undefined, password: 'cdc' };

      await expect(client.connect(connection)).to.be.rejectedWith(/authentication/i);
    });
  });

  describe('upload', function () {
    it('stores a file sent in several chunks', async function () {
      const content = Buffer.alloc(150_000, 'é<rapport/>');
      await client.connect(getConnection());

      await client.put(content, '/receipt.xml');

      expect(storeFile).to.have.callCount(1);
      const [storedFile] = storeFile.firstCall.args as [{ filename: string; content: Buffer }];
      expect(storedFile.filename).to.equal('receipt.xml');
      // Comparing such a large buffer with sinon or chai takes several seconds
      expect(storedFile.content.equals(content)).to.equal(true);
      expect((await client.stat('/receipt.xml')).size).to.equal(150_000);
    });

    it('reports a failure when the file cannot be stored', async function () {
      storeFile.rejects(new Error('S3 is down'));
      await client.connect(getConnection());

      await expect(client.put(Buffer.from('<rapport/>'), '/receipt.xml')).to.be.rejectedWith(Error);
    });

    it('never stores a file that is too large', async function () {
      await client.connect(getConnection());

      await expect(client.put(Buffer.alloc(MAX_FILE_SIZE + 1), '/receipt.xml')).to.be.rejectedWith(Error);

      expect(storeFile).to.have.callCount(0);
    });

    ['/directory/receipt.xml', '/.hidden', '/with space.xml'].forEach((remotePath) => {
      it(`refuses the path ${remotePath}`, async function () {
        await client.connect(getConnection());

        await expect(client.put(Buffer.from('<rapport/>'), remotePath)).to.be.rejectedWith(Error);

        expect(storeFile).to.have.callCount(0);
      });
    });
  });

  describe('disconnection', function () {
    // OpenSSH waits for the server to close the channel, whereas ssh2-sftp-client closes the connection by itself
    it('closes the channel once the client has nothing more to send', async function () {
      const sshClient = new ssh2.Client();
      await new Promise<void>((resolve, reject) => {
        sshClient.on('ready', resolve).on('error', reject);
        sshClient.connect(getConnection());
      });

      try {
        await new Promise<void>((resolve, reject) => {
          sshClient.subsys('sftp', (error, channel) => {
            if (error) return reject(error);
            channel.on('close', resolve).resume();
            channel.end();
          });
        });
      } finally {
        sshClient.end();
      }
    });
  });

  describe('other operations', function () {
    it('does not let the client list, read or delete the stored files', async function () {
      await client.connect(getConnection());
      await client.put(Buffer.from('<rapport/>'), '/receipt.xml');

      expect(await client.list('/')).to.deep.equal([]);
      await expect(client.get('/receipt.xml')).to.be.rejectedWith(Error);
      await expect(client.delete('/receipt.xml')).to.be.rejectedWith(Error);
    });
  });
});

function generateKeyPair() {
  // eslint-disable-next-line n/no-sync
  return ssh2.utils.generateKeyPairSync('ed25519');
}
