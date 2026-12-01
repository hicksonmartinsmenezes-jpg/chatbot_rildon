// DECISÃO DO USUÁRIO (2026-12-01): marca com as duas divisões passa a ter dois
// arquivos no Drive — "<marca>.pdf" (Mecânica) e "<marca> - Elétrica.pdf".
// Antes só a Mecânica subia e as 1432 peças de Elétrica de ZM, VETOR, ZEN,
// PERFECT, VOLDA e outras nunca chegavam ao Drive. Nada aqui fala com o Drive
// real.
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('envio ao Drive: Mecânica e Elétrica em arquivos separados', () => {
  const envOriginal = { ...process.env };
  let tokenPath;
  let filesCreate;

  // ZM tem as duas divisões; AUTOPOLI só tem uma.
  const OPCOES = [
    { value: 'AUTOPOLI' },
    { value: 'ZM::mecanica' },
    { value: 'ZM::eletrica' },
  ];

  beforeEach(() => {
    jest.resetModules();
    tokenPath = path.join(os.tmpdir(), `drive-token-eletrica-${process.pid}.json`);
    fs.writeFileSync(tokenPath, '{"refresh_token":"a"}');
    Object.assign(process.env, {
      API_TOKEN: 'x'.repeat(70),
      GOOGLE_OAUTH_CLIENT_ID: 'id',
      GOOGLE_OAUTH_CLIENT_SECRET: 'secret',
      GOOGLE_DRIVE_OAUTH_TOKEN_PATH: tokenPath,
      GOOGLE_DRIVE_PASTA_LANCAMENTOS_ID: 'pasta',
    });
    global.fetch = jest.fn(async (url) => {
      const u = String(url);
      if (u.includes('exportar-pdf')) {
        return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
      }
      if (u.includes('buscar-codigo')) {
        return { ok: true, json: async () => ({ produtos: [{ codigo: '1', fabricante: 'ZM' }] }) };
      }
      return { ok: true, json: async () => ({ opcoes: OPCOES }) };
    });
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
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.dontMock('googleapis');
    process.env = { ...envOriginal };
    try { fs.unlinkSync(tokenPath); } catch { /* ok */ }
  });

  const nomesCriados = () => filesCreate.mock.calls.map(([a]) => a.requestBody.name);

  test('reenvio completo sobe os dois arquivos da marca com duas divisões', async () => {
    const drive = require('../scripts/x2-drive-lancamentos');
    const r = await drive.rodarUploadTodosFabricantes({ pausaSegundos: 0 });
    expect(r.erros).toEqual([]);
    expect(nomesCriados()).toEqual(['AUTOPOLI.pdf', 'ZM.pdf', 'ZM - Elétrica.pdf']);
  });

  test('cada arquivo é gerado a partir da sua própria versão do catálogo', async () => {
    const drive = require('../scripts/x2-drive-lancamentos');
    await drive.rodarUploadTodosFabricantes({ pausaSegundos: 0 });
    const pedidos = global.fetch.mock.calls
      .map(([u]) => String(u))
      .filter((u) => u.includes('exportar-pdf'))
      .map((u) => decodeURIComponent(new URL(u).searchParams.get('fabricante')));
    expect(pedidos).toEqual(['AUTOPOLI', 'ZM::mecanica', 'ZM::eletrica']);
  });

  test('a simulação lista os dois nomes de arquivo e não envia nada', async () => {
    const drive = require('../scripts/x2-drive-lancamentos');
    const r = await drive.rodarUploadTodosFabricantes({ pausaSegundos: 0, dryRun: true });
    expect(r.enviados).toEqual([]);
    expect(filesCreate).not.toHaveBeenCalled();
    const linhas = console.log.mock.calls.map(([l]) => String(l)).join('\n');
    expect(linhas).toContain('ZM.pdf');
    expect(linhas).toContain('ZM - Elétrica.pdf');
  });

  test('envio pós-Lançamentos de um código de ZM também sobe as duas versões', async () => {
    const drive = require('../scripts/x2-drive-lancamentos');
    const r = await drive.rodarUploadDrive(['123480']);
    expect(r.erros).toEqual([]);
    expect(nomesCriados()).toEqual(['ZM.pdf', 'ZM - Elétrica.pdf']);
  });
});
