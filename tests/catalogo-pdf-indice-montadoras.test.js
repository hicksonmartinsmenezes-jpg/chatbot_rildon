'use strict';

// Issue #119: índice do Catálogo Completo com chips de montadoras (página onde
// cada uma começa), links clicáveis e marcadores (outline) do PDF.
const { Writable } = require('stream');

jest.mock('../src/services/catalogo-fotos.service', () => ({
  obterFoto: jest.fn(() => ({
    buffer: require('jpeg-js').encode({ data: Buffer.alloc(16 * 16 * 4, 255), width: 16, height: 16 }, 85).data,
    mimetype: 'image/jpeg',
  })),
  listarFotos: jest.fn(() => []),
  temMultiplasFotos: jest.fn(() => false),
  temAlgumaFoto: jest.fn(() => true),
  obterVersaoFotos: jest.fn(() => 1),
}));
jest.mock('../src/services/catalogo-x2.service', () => ({
  listarMarcasVeiculoConhecidas: jest.fn(() => []),
}));

const { gerarPdfCatalogoCompleto, _montarLayoutIndice, _resolverIndice, _nomeMontadoraParaChip } = require('../src/services/catalogo-pdf.service');
const PDFDocument = require('pdfkit');

function gerar(produtos, fabricante = 'TESTE') {
  return new Promise((resolve, reject) => {
    const partes = [];
    const destino = new Writable({ write(c, _e, cb) { partes.push(c); cb(); } });
    destino.on('finish', () => resolve(Buffer.concat(partes)));
    destino.on('error', reject);
    Promise.resolve(gerarPdfCatalogoCompleto(produtos, fabricante, destino)).catch(reject);
  });
}

const prod = (i, linha, aplic) => ({ codigo: `P${i}`, nome: `PRODUTO ${i}`, linha, equivalentes: [], aplicacaoOrganizada: aplic });

test('nome de montadora vira "Title Case" para o chip', () => {
  expect(_nomeMontadoraParaChip('UNIVERSAL // DIVERSOS')).toBe('Universal // Diversos');
  expect(_nomeMontadoraParaChip('VOLKSWAGEN')).toBe('Volkswagen');
});

test('layout do índice: linha sem chips ocupa só a altura básica; chips quebram em várias linhas', () => {
  const doc = new PDFDocument({ size: 'A4', margin: 0 });
  const marcas = Array.from({ length: 30 }, (_, i) => ({ nome: `MARCA ${i}`, pagina: 10 + i }));
  const paginas = _montarLayoutIndice(doc, [{ pagina: 2, marcas: [] }, { pagina: 3, marcas }], 100, 800, 575);
  expect(paginas).toHaveLength(1);
  const [a, b] = paginas[0];
  expect(b.y - a.y).toBe(36);
  expect(Math.max(...b.chips.map((c) => c.linha))).toBeGreaterThan(0);
});

test('índice maior que uma página converge: nº de páginas do índice e números dos chips batem', () => {
  const doc = new PDFDocument({ size: 'A4', margin: 0 });
  const info = Array.from({ length: 40 }, (_, i) => ({
    pagina: i, marcas: [{ nome: 'FIAT', pagina: i }, { nome: 'FORD', pagina: i + 1 }],
  }));
  const r = _resolverIndice(doc, info, 100, 790, 575);
  expect(r.paginasIndice).toBe(r.paginas.length);
  expect(r.paginasIndice).toBeGreaterThan(1);
  expect(r.info[0].pagina).toBe(r.paginasIndice + 1);
});

test('PDF gerado traz destinos nomeados, links internos e marcadores Linha -> montadora', async () => {
  const produtos = [
    prod(1, 'AMORTECEDOR', 'Chevrolet: Corsa 1995/2003.'),
    prod(2, 'AMORTECEDOR', 'Fiat: Uno 2000/2010.'),
    prod(3, 'BANDEJA', 'Ford: Fiesta 2008/2014.'),
  ];
  const pdf = (await gerar(produtos)).toString('latin1');
  expect(pdf).toMatch(/pg-2/);
  expect((pdf.match(/\/Subtype \/Link/g) || []).length).toBeGreaterThanOrEqual(3);
  expect(pdf).toMatch(/\/Outlines \d+ 0 R/);
  expect(pdf).toMatch(/AMORTECEDOR/);
});
