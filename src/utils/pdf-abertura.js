'use strict';

// Issue #139 (2026-12-22, pedido do usuário): os PDFs de catálogo abrem em 100%
// de zoom por padrão. O PDF não tem "configuração de zoom" própria: a forma
// padrão é a ação de abertura do catálogo do documento (/OpenAction) apontando
// para a 1ª página com zoom 1 (= 100%); esquerda/topo nulos mantêm a posição
// atual. É um pedido ao leitor — leitores que ignoram /OpenAction (alguns de
// celular e de navegador) seguem com o zoom deles.
//
// Chame logo depois de criar o PDFDocument (antes da 1ª página): o destino é
// registrado quando a 1ª página nasce e gravado pelo pdfkit no doc.end().
function abrirEm100(doc) {
  doc.once('pageAdded', () => {
    doc._root.data.OpenAction = [doc.page.dictionary, 'XYZ', null, null, 1];
  });
  return doc;
}

module.exports = { abrirEm100 };
