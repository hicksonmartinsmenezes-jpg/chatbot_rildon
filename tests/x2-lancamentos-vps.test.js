// Envio da captura semanal de Lançamentos à VPS (tela de Lançamentos do catalogo.exe).
const { enviarLancamentosParaVps, capturaParaCorpo, dataBrParaIso } = require('../scripts/x2-lancamentos-vps');

const snapshot = {
  periodoRecebimento: { de: '14/12/2026', ate: '19/12/2026' },
  produtos: [{ codigo: '129609' }, { codigo: 129632 }, { codigo: '129609' }, { codigo: '' }],
};
const resp = (status, corpo = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => corpo });

describe('capturaParaCorpo', () => {
  test('converte período dd/mm/aaaa e tira códigos repetidos/vazios', () => {
    expect(capturaParaCorpo(snapshot)).toEqual({ de: '2026-12-14', ate: '2026-12-19', codigos: ['129609', '129632'] });
  });
  test('sem período válido devolve null', () => {
    expect(capturaParaCorpo({ produtos: [] })).toBeNull();
    expect(dataBrParaIso('2026-12-14')).toBeNull();
  });
});

describe('enviarLancamentosParaVps', () => {
  const base = 'https://vps.exemplo/';
  test('envia JSON com o token e devolve vps_ok', async () => {
    const fetchFn = jest.fn(async () => resp(200, { ok: true }));
    const log = jest.fn();
    expect(await enviarLancamentosParaVps(snapshot, { base, token: 'tok', fetchFn, log })).toBe('vps_ok');
    const [url, opts] = fetchFn.mock.calls[0];
    expect(url).toBe('https://vps.exemplo/api/catalogo/sync/lancamentos');
    expect(opts.headers['X-Interno-Token']).toBe('tok');
    expect(JSON.parse(opts.body)).toEqual({ de: '2026-12-14', ate: '2026-12-19', codigos: ['129609', '129632'] });
  });
  test('sem URL/token não chama a rede', async () => {
    const fetchFn = jest.fn();
    expect(await enviarLancamentosParaVps(snapshot, { base: '', token: '', fetchFn, log: jest.fn() })).toBe('vps_nao_configurada');
    expect(fetchFn).not.toHaveBeenCalled();
  });
  test('VPS recusando ou rede caindo não lança', async () => {
    expect(await enviarLancamentosParaVps(snapshot, { base, token: 't', fetchFn: async () => resp(403, { error: 'negado' }), log: jest.fn() })).toBe('vps_recusou');
    expect(await enviarLancamentosParaVps(snapshot, { base, token: 't', fetchFn: async () => { throw new Error('rede'); }, log: jest.fn() })).toBe('vps_falha');
  });
});
