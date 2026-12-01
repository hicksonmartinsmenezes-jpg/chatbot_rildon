// 2026-12-01: o download do PDF do Catálogo Completo deixou de usar o `fetch`
// global e passou a usar node:http direto (ver _baixarPdfFabricante em
// scripts/x2-drive-lancamentos.js) — o `fetch` do Node derruba a conexão com
// "terminated" depois de 300 s e catálogo grande (GAUSS) passa disso. Este
// helper põe no lugar um `http.get` de mentira, para os testes do envio ao
// Drive continuarem offline.
//
// Chame DEPOIS de jest.resetModules() e ANTES de require() do script.
const { Readable } = require('stream');

// `nuncaResponde: true` simula o catálogo que fica gerando e não manda nada:
// o mock guarda o callback de setTimeout e o dispara, como o socket faria, pra
// o teste checar o limite de inatividade sem esperar de verdade.
function instalarMockHttpPdf({ corpo = Buffer.from([1, 2, 3]), statusCode = 200, nuncaResponde = false } = {}) {
  const get = jest.fn((url, opcoes, cb) => {
    const req = {
      _erro: null,
      setTimeout(ms, aoEstourar) {
        if (nuncaResponde) setTimeout(aoEstourar, 5);
      },
      on(evento, fn) {
        if (evento === 'error') req._aoErrar = fn;
      },
      destroy(err) {
        if (req._aoErrar) req._aoErrar(err);
      },
    };
    if (!nuncaResponde) {
      const res = new Readable({ read() {} });
      res.statusCode = statusCode;
      // Entrega a resposta no próximo tick, como a rede faria.
      process.nextTick(() => {
        cb(res);
        res.push(corpo);
        res.push(null);
      });
    }
    return req;
  });
  jest.doMock('http', () => ({ ...jest.requireActual('http'), get }));
  return get;
}

// Os `fabricante=` pedidos ao catálogo, na ordem, já decodificados.
function fabricantesPedidos(get) {
  return get.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('fabricante'));
}

module.exports = { instalarMockHttpPdf, fabricantesPedidos };
