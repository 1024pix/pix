import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';

import { expect } from 'chai';

import {
  createSimulationStorage,
  readStorageConfiguration,
  splitLines,
  toJsonLines,
} from '../../../../../scripts/simulations/shared/storage.js';
import { createFakeS3 } from '../helpers/fake-s3.js';

const CONFIGURATION = {
  accessKeyId: 'key',
  secretAccessKey: 'secret',
  endpoint: 'https://s3.example',
  region: 'fr-par',
  bucket: 'diag-nextgen',
};

function buildStorage(options) {
  const fakeS3 = createFakeS3(options);
  return {
    fakeS3,
    storage: createSimulationStorage({ configuration: CONFIGURATION, dependencies: fakeS3.dependencies }),
  };
}

async function collect(asyncIterable) {
  const items = [];
  for await (const item of asyncIterable) {
    items.push(item);
  }
  return items;
}

describe('Unit | Scripts | Simulations | shared | storage', function () {
  describe('#readStorageConfiguration', function () {
    it('reads the DIAG_NEXTGEN_STORAGE_* variables', function () {
      const configuration = readStorageConfiguration({
        DIAG_NEXTGEN_STORAGE_ACCESS_KEY_ID: 'key',
        DIAG_NEXTGEN_STORAGE_SECRET_ACCESS_KEY: 'secret',
        DIAG_NEXTGEN_STORAGE_ENDPOINT: 'https://s3.example',
        DIAG_NEXTGEN_STORAGE_REGION: 'fr-par',
        DIAG_NEXTGEN_STORAGE_BUCKET_NAME: 'diag-nextgen',
        OTHER_VARIABLE: 'ignored',
      });

      expect(configuration).to.deep.equal(CONFIGURATION);
    });

    it('lists every missing variable', function () {
      expect(() =>
        readStorageConfiguration({ DIAG_NEXTGEN_STORAGE_ACCESS_KEY_ID: 'key', DIAG_NEXTGEN_STORAGE_REGION: '' }),
      ).to.throw(
        'Missing bucket environment variables: DIAG_NEXTGEN_STORAGE_SECRET_ACCESS_KEY, DIAG_NEXTGEN_STORAGE_ENDPOINT, DIAG_NEXTGEN_STORAGE_REGION, DIAG_NEXTGEN_STORAGE_BUCKET_NAME',
      );
    });
  });

  describe('#toJsonLines', function () {
    it('gives one JSON line per record', async function () {
      expect(await collect(toJsonLines([{ a: 1 }, { b: 'x' }]))).to.deep.equal(['{"a":1}\n', '{"b":"x"}\n']);
    });
  });

  describe('#splitLines', function () {
    it('rebuilds lines and characters cut between chunks', async function () {
      const text = 'première ligne\ndeuxième\n\ndernière';
      const bytes = Buffer.from(text, 'utf8');
      const cutInsideCharacter = bytes.indexOf(Buffer.from('è', 'utf8')) + 1;
      const chunks = [bytes.subarray(0, cutInsideCharacter), bytes.subarray(cutInsideCharacter)];

      expect(await collect(splitLines(chunks))).to.deep.equal(['première ligne', 'deuxième', '', 'dernière']);
    });

    it('rejects when the chunks fail', async function () {
      async function* generateFailingChunks() {
        yield Buffer.from('ligne\n');
        throw new Error('ECONNRESET');
      }

      await expect(collect(splitLines(generateFailingChunks()))).to.be.rejectedWith('ECONNRESET');
    });
  });

  describe('#createSimulationStorage', function () {
    it('configures the client with path-style addressing', function () {
      const { fakeS3 } = buildStorage();

      expect(fakeS3.clientConfigurations).to.deep.equal([
        {
          credentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
          endpoint: 'https://s3.example',
          region: 'fr-par',
          forcePathStyle: true,
        },
      ]);
    });

    it('uploads and reads back JSON, with a JSON content type', async function () {
      const { fakeS3, storage } = buildStorage();

      await storage.uploadJson({ key: 'simulations/id-1/manifest.json', value: { status: 'en-cours' } });

      expect(await storage.readJson({ key: 'simulations/id-1/manifest.json' })).to.deep.equal({ status: 'en-cours' });
      expect(fakeS3.objects.get('simulations/id-1/manifest.json').contentType).to.equal(
        'application/json; charset=utf-8',
      );
    });

    it('reads back a file as raw text, unchanged', async function () {
      const { storage } = buildStorage();
      const planText = '{\n  "name": "famille-1"\n}\n';
      await storage.uploadHtml({ key: 'plans/famille-1.json', html: planText });

      expect(await storage.readText({ key: 'plans/famille-1.json' })).to.equal(planText);
    });

    it('uploads HTML with an HTML content type', async function () {
      const { fakeS3, storage } = buildStorage();

      await storage.uploadHtml({ key: 'rapport/index.html', html: '<p>ok</p>' });

      expect(fakeS3.objects.get('rapport/index.html')).to.deep.include({ contentType: 'text/html; charset=utf-8' });
      expect(fakeS3.objects.get('rapport/index.html').body.toString()).to.equal('<p>ok</p>');
    });

    it('streams records as gzip JSON lines, and reads them back one by one', async function () {
      const { fakeS3, storage } = buildStorage();
      async function* generateRecords() {
        yield { passationIndex: 0 };
        yield { passationIndex: 1, answers: [{ answerStatus: 'ok' }] };
      }

      await storage.uploadJsonLinesGzip({ key: 'passations.jsonl.gz', records: generateRecords() });

      const storedObject = fakeS3.objects.get('passations.jsonl.gz');
      expect(storedObject.contentType).to.equal('application/gzip');
      expect((await promisify(gunzip)(storedObject.body)).toString()).to.equal(
        '{"passationIndex":0}\n{"passationIndex":1,"answers":[{"answerStatus":"ok"}]}\n',
      );
      expect(await collect(storage.readJsonLinesGzip({ key: 'passations.jsonl.gz' }))).to.deep.equal([
        { passationIndex: 0 },
        { passationIndex: 1, answers: [{ answerStatus: 'ok' }] },
      ]);
    });

    it('fails the read, instead of hanging, when the bucket stream fails midway', async function () {
      const { storage } = buildStorage({ brokenKeys: ['passations.jsonl.gz'] });
      const records = Array.from({ length: 2000 }, (_, passationIndex) => ({
        passationIndex,
        seed: passationIndex * 7,
      }));
      await storage.uploadJsonLinesGzip({ key: 'passations.jsonl.gz', records });

      await expect(collect(storage.readJsonLinesGzip({ key: 'passations.jsonl.gz' }))).to.be.rejectedWith(
        /ECONNRESET|unexpected end of file/,
      );
    });

    it('fails the upload, and stores nothing, when the records fail midway', async function () {
      const { fakeS3, storage } = buildStorage();
      async function* generateFailingRecords() {
        yield { passationIndex: 0 };
        throw new Error('simulation failed');
      }

      const upload = storage.uploadJsonLinesGzip({ key: 'passations.jsonl.gz', records: generateFailingRecords() });

      await expect(upload).to.be.rejectedWith('simulation failed');
      expect(fakeS3.objects.has('passations.jsonl.gz')).to.be.false;
    });

    it('lists every key under a prefix, across pages', async function () {
      const { storage } = buildStorage({ pageSize: 2 });
      const keys = ['simulations/a/1', 'simulations/a/2', 'simulations/a/3', 'simulations/a/4', 'simulations/a/5'];
      await Promise.all([...keys, 'analyses/b/1'].map((key) => storage.uploadJson({ key, value: {} })));

      expect(await storage.listKeys({ prefix: 'simulations/' })).to.deep.equal(keys);
      expect(await storage.listKeys({ prefix: 'nothing/' })).to.deep.equal([]);
    });
  });
});
