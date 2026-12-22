'use strict';

// Issue #139: os PDFs de catálogo declaram abertura em 100% de zoom.
const { Writable } = require('stream');
const PDFDocument = require('pdfkit');
const { abrirEm100 } = require('../src/utils/pdf-abertura');

jest.mock('../src/services/catalogo-fotos.service', () => ({
  obterFoto: jest.fn(() => null),
  listarFotos: jest.fn(() => []),
  temMultiplasFotos: jest.fn(() => false),
  temAlgumaFoto: jest.fn(() => true),
  obterVersaoFotos: jest.fn(() => 1),
}));
jest.mock('../src/services/catalogo-x2.service', () => ({
  listarMarcasVeiculoConhecidas: jest.fn(() => []),
}));

function coletar(gerar) {
  return new Promise((resolve, reject) => {
    const partes = [];
    const destino = new Writable({ write(c, _e, cb) { partes.push(c); cb(); } });
    destino.on('finish', () => resolve(Buffer.concat(partes).toString('latin1')));
    destino.on('error', reject);
    gerar(destino);
  });
}

// "/OpenAction [N 0 R /XYZ null null 1]" -> N
const alvoDaAbertura = (pdf) => {
  const m = pdf.match(/\/OpenAction \[\s*(\d+) 0 R \/XYZ null null 1\s*\]/);
  return m ? Number(m[1]) : null;
};

test('helper: OpenAction aponta para a 1ª página com zoom 1 (100%)', async () => {
  const pdf = await coletar((destino) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false });
    doc.pipe(destino);
    abrirEm100(doc);
    doc.addPage().text('um', 10, 10);
    doc.addPage().text('dois', 10, 10);
    doc.end();
  });
  const alvo = alvoDaAbertura(pdf);
  expect(alvo).not.toBeNull();
  // O objeto apontado é uma página (e a 1ª: vem antes da 2ª no arquivo).
  const paginas = [...pdf.matchAll(/(\d+) 0 obj\s*<<[^>]*\/Type \/Page\b(?!s)/g)].map((m) => Number(m[1]));
  expect(paginas).toHaveLength(2);
  expect(alvo).toBe(paginas[0]);
});

test('Catálogo Completo gerado declara abertura em 100%', async () => {
  const { gerarPdfCatalogoCompleto } = require('../src/services/catalogo-pdf.service');
  const produtos = [{ codigo: 'P1', nome: 'PRODUTO 1', linha: 'AMORTECEDOR', equivalentes: [], aplicacaoOrganizada: 'Fiat: Uno 2000/2010.' }];
  const pdf = await coletar((destino) => {
    Promise.resolve(gerarPdfCatalogoCompleto(produtos, 'TESTE', destino)).catch((e) => destino.destroy(e));
  });
  expect(alvoDaAbertura(pdf)).not.toBeNull();
});
