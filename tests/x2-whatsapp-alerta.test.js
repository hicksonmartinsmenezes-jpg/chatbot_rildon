const { humanizarErro, formatarAlerta } = require('../scripts/x2-whatsapp-alerta');

describe('humanizarErro', () => {
  test('traduz timeout de locator e remove códigos de cor/call log', () => {
    const bruto = 'locator.click: Timeout 10000ms exceeded.\nCall log:\n[2m  - waiting for locator(\'a:has-text("Logística")\').first()[22m';
    const out = humanizarErro(bruto);
    expect(out).toContain('"Logística"');
    expect(out).not.toMatch(/\[2m|Call log|locator\./);
  });
  test('janela fechada e rede', () => {
    expect(humanizarErro('page.goto: Target closed')).toMatch(/Chrome/);
    expect(humanizarErro('page.goto: net::ERR_NAME_NOT_RESOLVED at x')).toMatch(/conexão/);
  });
  test('limita o tamanho', () => {
    expect(humanizarErro('x'.repeat(500)).length).toBeLessThanOrEqual(220);
  });
});

describe('formatarAlerta', () => {
  test('uma linha vira parágrafo, capitalizada; várias viram lista', () => {
    expect(formatarAlerta({ titulo: 'T', linhas: ['o estoque parou'] })).toContain('\n\nO estoque parou\n\n');
    expect(formatarAlerta({ titulo: 'T', linhas: ['a', 'b'] })).toContain('• A\n• B');
  });
});

describe('BASE_URL (Issue #121: bot na VPS, automações na loja)', () => {
  const carregar = (env) => {
    const antes = { BOT_URL: process.env.BOT_URL, PORT: process.env.PORT };
    Object.assign(process.env, env);
    for (const k of Object.keys(env)) if (env[k] === undefined) delete process.env[k];
    let mod;
    jest.isolateModules(() => { mod = require('../scripts/x2-whatsapp-alerta'); });
    for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    return mod.BASE_URL;
  };
  test('sem BOT_URL continua no localhost:PORT', () => {
    expect(carregar({ BOT_URL: undefined, PORT: '3000' })).toBe('http://localhost:3000');
  });
  test('BOT_URL aponta pro bot remoto, sem barra no fim', () => {
    expect(carregar({ BOT_URL: 'https://chatbot.rildoneletro.tech/' })).toBe('https://chatbot.rildoneletro.tech');
  });
});
