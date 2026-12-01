// ACHADO 2026-12-01 (ao vivo no servidor da loja): o reenvio ao Drive baixava
// o PDF com o `fetch` global do Node, que derruba a conexão com "terminated"
// depois de 300 s sem cabeçalho ou sem chunk novo. O Catálogo Completo do
// GAUSS (749 peças) passa disso para gerar na máquina da loja —
// `--todos --so=GAUSS` falhou com `GAUSS: terminated` depois de ~7 min — e,
// como o erro é tratado por fabricante, a falha ficava calada e o GAUSS.pdf
// do Drive seguia parado em 11/11.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { instalarMockHttpPdf } = require('./helpers/mock-http-pdf');

describe('download do Catálogo Completo para o Drive', () => {
  const envOriginal = { ...process.env };
  let tokenPath;
  let filesCreate;

  function prepararAmbiente() {
    tokenPath = path.join(os.tmpdir(), `drive-token-download-${process.pid}.json`);
    fs.writeFileSync(tokenPath, '{"refresh_token":"a"}');
    Object.assign(process.env, {
      API_TOKEN: 'x'.repeat(70),
      GOOGLE_OAUTH_CLIENT_ID: 'id',
      GOOGLE_OAUTH_CLIENT_SECRET: 'secret',
      GOOGLE_DRIVE_OAUTH_TOKEN_PATH: tokenPath,
      GOOGLE_DRIVE_PASTA_LANCAMENTOS_ID: 'pasta',
    });
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ opcoes: [{ value: 'GAUSS' }] }) }));
    filesCreate = jest.fn(async () => ({ data: { id: 'novo' } }));
    jest.doMock('googleapis', () => ({
      google: {
        auth: { OAuth2: class { setCredentials() {} } },
        drive: jest.fn(() => ({
          files: {
            list: jest.fn(async () => ({ data: { files: [] } })),
            create: filesCreate,
            update: jest.fn(async () => ({})),
          },
        })),
      },
    }));
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  }

  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.dontMock('googleapis');
    jest.dontMock('http');
    process.env = { ...envOriginal };
    try { fs.unlinkSync(tokenPath); } catch { /* ok */ }
  });

  test('catálogo grande não é cortado por tempo: o PDF inteiro chega e sobe', async () => {
    // 30 MB de corpo, entregue sem nenhum teto de 300 s pelo caminho.
    const grande = Buffer.alloc(30 * 1024 * 1024, 7);
    instalarMockHttpPdf({ corpo: grande });
    prepararAmbiente();
    const drive = require('../scripts/x2-drive-lancamentos');
    const r = await drive.rodarUploadTodosFabricantes({ pausaSegundos: 0 });
    expect(r.erros).toEqual([]);
    expect(r.enviados).toHaveLength(1);
    expect(filesCreate.mock.calls[0][0].requestBody.name).toBe('GAUSS.pdf');
  });

  test('resposta de erro do catálogo vira erro com o código HTTP', async () => {
    instalarMockHttpPdf({ statusCode: 500, corpo: Buffer.from('boom') });
    prepararAmbiente();
    const drive = require('../scripts/x2-drive-lancamentos');
    const r = await drive.rodarUploadTodosFabricantes({ pausaSegundos: 0 });
    expect(r.enviados).toEqual([]);
    expect(r.erros).toHaveLength(1);
    expect(r.erros[0].erro).toMatch(/HTTP 500/);
    expect(filesCreate).not.toHaveBeenCalled();
  });

  test('catálogo que trava sem mandar nada falha com mensagem clara, não com "terminated"', async () => {
    instalarMockHttpPdf({ nuncaResponde: true });
    prepararAmbiente();
    process.env.DRIVE_PDF_INATIVIDADE_MS = '20';
    const drive = require('../scripts/x2-drive-lancamentos');
    const r = await drive.rodarUploadTodosFabricantes({ pausaSegundos: 0 });
    expect(r.enviados).toEqual([]);
    expect(r.erros).toHaveLength(1);
    expect(r.erros[0].erro).toMatch(/sem resposta do catálogo/);
    expect(r.erros[0].erro).not.toMatch(/terminated/);
  });
});
