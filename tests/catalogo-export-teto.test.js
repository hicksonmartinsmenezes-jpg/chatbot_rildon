/**
 * 2026-12-01 (catalogo-rildon Issue #150 / PR #151, correção gêmea aqui):
 * o teto de 1000 peças da exportação em PDF era aplicado também ao Catálogo
 * Completo. Depois das correções de reconhecimento de marca, RAINHA passou de
 * 863 pra 1086 peças e o catálogo dela começou a responder HTTP 400. Como é
 * ESTE painel que gera os PDFs enviados ao Drive
 * (scripts/x2-drive-lancamentos.js → localhost/api/catalogo/exportar-pdf), o
 * reenvio falhava calado e o RAINHA.pdf de 24/11 (841 peças) continuou no
 * Drive. O teto vale só pra busca livre.
 */
jest.mock("../src/services/catalogo-x2.service", () => ({
  buscarProdutosPainel: jest.fn(),
  buscarPorCodigoOriginal: jest.fn(),
  buscarPorVeiculo: jest.fn(),
  buscarPorCodigo: jest.fn(),
  buscarPorNomePainel: jest.fn(),
  listarFabricantes: jest.fn(),
  listarMarcasVeiculoConhecidas: jest.fn(() => []),
  listarFabricantesCatalogoCompleto: jest.fn(() => []),
  decodificarFabricanteCompleto: jest.fn((v) => ({ fabricante: String(v || ""), tipoCompleto: null })),
  recarregarIndices: jest.fn(),
  listarLinhasParaEdicaoCategoria: jest.fn(() => []),
  definirLinhaProduto: jest.fn(),
  PSEUDO_FABRICANTE_DIVERSOS: "__DIVERSOS__",
}));
jest.mock("../src/services/catalogo.service", () => ({
  listarSecoes: jest.fn(),
  buscarNoCatalogo: jest.fn(),
  listarLinhasPorSecao: jest.fn(),
}));
jest.mock("../src/services/catalogo-fotos.service", () => ({
  listarFotos: jest.fn(),
  obterFoto: jest.fn(),
  temMultiplasFotos: jest.fn(() => false),
  obterVersaoFotos: jest.fn(() => 1),
  adicionarFotoManual: jest.fn(),
  temAlgumaFoto: jest.fn(() => true),
}));
jest.mock("../src/services/estoque.service", () => ({
  carregarEstoque: jest.fn(),
  statusCache: jest.fn(),
}));
jest.mock("../src/services/catalogo-aplicacao-ia.service", () => ({
  anexarAplicacoesOrganizadas: jest.fn(async () => {}),
  obterAplicacaoOrganizadaCache: jest.fn(() => null),
}));
jest.mock("../src/services/catalogo-pdf.service", () => ({
  gerarPdfCatalogo: jest.fn(async (_p, _t, res) => { res.end("%PDF"); }),
  gerarPdfCatalogoCompleto: jest.fn(async (_p, _f, res) => { res.end("%PDF"); }),
  gerarPdfPromocional: jest.fn(),
  gerarPdfPromocionalContinuo: jest.fn(),
}));

const express = require("express");
const request = require("supertest");

const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
const { gerarPdfCatalogoCompleto } = require("../src/services/catalogo-pdf.service");
const catalogoRoutes = require("../src/routes/catalogo.routes");

function buildApp() {
  const app = express();
  app.use((req, res, next) => { req.user = { id: "u1", perfil: "atendente" }; next(); });
  app.use("/api", catalogoRoutes);
  return app;
}

function muitasPecas(n) {
  return {
    total: n,
    produtos: Array.from({ length: n }, (_, i) => ({
      codigo: `P${i}`,
      nome: `PECA ${i}`,
      estoque: { qtd: 1, unidade: "UN", precoVarejo: 10, precoAtacado: null },
    })),
  };
}

describe("GET /api/catalogo/exportar-pdf — teto de peças", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    buscarProdutosPainel.mockReturnValue(muitasPecas(1086));
  });

  test("Catálogo Completo com mais de 1000 peças é exportado", async () => {
    // semCache: é assim que o reenvio ao Drive pede o PDF na hora (fresco),
    // fora do caminho do "catálogo pronto" em disco.
    const res = await request(buildApp()).get("/api/catalogo/exportar-pdf")
      .query({ fabricante: "RAINHA", semCache: "1" });
    expect(res.status).toBe(200);
    expect(gerarPdfCatalogoCompleto).toHaveBeenCalled();
    expect(gerarPdfCatalogoCompleto.mock.calls[0][0]).toHaveLength(1086);
  });

  test("busca livre com mais de 1000 peças continua barrada em 400", async () => {
    const res = await request(buildApp()).get("/api/catalogo/exportar-pdf")
      .query({ marca: "FIAT", modelo: "UNO" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/refine os filtros/);
  });
});
