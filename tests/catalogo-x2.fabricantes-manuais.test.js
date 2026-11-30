/**
 * Issue #126 — marcas com manual próprio que ficavam sem catálogo no app.
 */
jest.mock("fs", () => {
  const actual = jest.requireActual("fs");
  return { ...actual, readdirSync: jest.fn(), readFileSync: jest.fn() };
});

const fs = require("fs");

const mk = (codigo, nome) => ({
  codigo, nome, secao: "MECANICA", linha: "X", ficha: { referencia: codigo, aplicacao: "", equivalentesLista: [], referenciasCruzadas: {} },
});
const FIXTURE = [
  mk("1", "BOMBA D AGUA - DS 1234"),
  mk("2", "BOMBA D AGUA - DS 1235"),
  mk("3", "BOMBA D AGUA - DS 1236"),
  mk("4", "BOMBA D AGUA - DS 1237"),
  mk("5", "BOMBA D AGUA - DS 1238"),
  mk("6", "FILTRO - ZM 77"),
  mk("7", "FILTRO - VP 10"),
  mk("8", "PECA - DIAL - D1"),
  mk("9", "PECA - OUTRA - O1"),
  ...[1, 2, 3, 4, 5].map(i => mk("o" + i, "ORBI BOIND - ORB " + i)),
  ...[1, 2, 3, 4, 5].map(i => mk("a" + i, "BLUE SPOT - ASX610" + i)),
  ...[1, 2, 3, 4, 5].map(i => mk("d" + i, "BOBINA - DML-00" + i)),
  ...[1, 2, 3, 4, 5].map(i => mk("t" + i, "ENGATE -TORPA - TP-07" + i)).slice(0, 4),
  ...[1, 2, 3, 4, 5].map(i => mk("f" + i, "ABRAC - 50PCS - FERTAK - FK 13" + i)),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(i =>
    mk("r" + i, "INTERRUPTOR - 3RHO - I " + (100 + i))),
  mk("r30", "INTERRUPTOR - 3RHO -I 3338"),
  mk("r31", "INTERRUPTOR PRESSAO 3RHO - I 3392"),
  mk("r33", "TERMOMETRO DA AGUA 40 - 120C 60MM - 3RHO - I 5001"),
  mk("r32", "SENSOR - 3RHO - COM 03 SAIDAS - I 7722"),
  mk("s1", "FX PCH - FAIXA REFLETIVA - SHERMAN - A136-24"),
  ...[1, 2, 3, 4, 5].map(i => mk("ap" + i, "LAMPADA LED BA15S 3.5W - 1141 12V - CX C/ 10 - AUTOPOLI - AP120" + i)),
  mk("ap6", "LAMPADA LED BAY15D - CX C/ 10 - AUTOPÓLI - AP197"),
  mk("ap9", "LAMPADA LED BAY15D 12V VM - 1034 VEMELHA - AUTOPOLI - EMB C/ 02 - AP198"),
  mk("vp1", "FLANGE BOMBA COMB PEUGEOT 206 FLEX - VP7095"),
  mk("vp2", "SENSOR DE NIVEL GM S10 2.8 - PCT C/ 10 UN - VP8174"),
  mk("zm1", "REPARO MOTOR - MANCAL DE ACIONAMENTO MITSUBISHI - ZM 89.890.00"),
  mk("lcg1", "CHAVE DE LUZ 5 TERMS. ROSCA 14MM - LCG1062"),
  mk("sp1", "CHAVE DE LUZ SEM REOSTATO GM 12V – DNI 2171"),
  mk("sp2", "MOTOR DE PARTIDA VW DS 32015"),
  mk("sp3", "CHICOTE PCT C/ 10 -USIFIO - UF-78"),
  mk("sp4", "TRAVA ROSCA TORQUE MEDIO 10G AZUL - CAR 8030"),
  mk("ap7", "LAMPADA LED BA15S-67 10W 12V BC - CX C/ 10 - AUTOPOLI - AP1324 - 67 BRANCO"),
  mk("ap8", "LAMPADA LED TORPEDO 6L 42MM UN 12V BRANCO- CX 10- AUTOPOLI - AP1576 - LTG"),
  mk("us1", "CHICOTE - PCT C/ 10 - USIFIO - UF-77"),
  ...[1, 2, 3, 4, 5].map(i => mk("cb" + i, "CABO BCFLEX AU ESP C 1X0,75MM - CABOS BC - CAU00" + i)),
  mk("cb6", "CABO PP REDONDO BCFLEX 70 300V ESPECIAL - BC CABOS - CAUPP240PT - 2"),
  ...[1, 2, 3, 4, 5].map(i => mk("c8" + i, "SPRAY SILICONE CARRO NOVO 300ML - CAR 80 SILSPRCN" + i)),
  mk("pp1", "ADITIVO PARA RADIADOR ROSA 1L - EMB C/ 12 - PRIME PARTS - PQM06002"),
  ...[1, 2, 3, 4, 5].map(i => mk("pb" + i, "BOBINA DE CAMPO - PREMIER BOBINAS - 270" + i)),
  mk("pb6", "BOBINA - PME2703 - PCT C/ 02 - PREMIER BOBINAS - 2709"),
];
fs.readdirSync.mockReturnValue(["produtos-teste.json"]);
fs.readFileSync.mockReturnValue(JSON.stringify(FIXTURE));

const { listarFabricantes } = require("../src/services/catalogo-x2.service");

describe("fabricantes de manuais (Issue #126)", () => {
  test("reconhece marcas do padrão de 2 blocos pela seed manual", () => {
    expect(listarFabricantes()).toContain("DS");
  });
  test("marcas pequenas da lista sempre-visível aparecem mesmo com <5 produtos", () => {
    const l = listarFabricantes();
    expect(l).toEqual(expect.arrayContaining(["VP", "DIAL"]));
  });
  test("marca pequena fora da lista continua escondida", () => {
    expect(listarFabricantes()).not.toContain("OUTRA");
  });
  test("reconhece padrões de nome distintos (Issue #128)", () => {
    expect(listarFabricantes()).toEqual(
      expect.arrayContaining(["ORBI", "ASX", "DML", "TORPA", "FERTAK", "SHERMAN"])
    );
  });
  test("3RHO: hífen colado, marca na descrição e 4 blocos (código do fabricante)", () => {
    const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
    const r = buscarProdutosPainel({ fabricante: "3RHO", limite: 500 });
    const lista = Array.isArray(r) ? r : (r.produtos || r.resultados || []);
    const cod = c => (lista.find(p => p.codigo === c) || {}).codigoFabricante;
    expect(cod("r30")).toBe("I 3338");
    expect(cod("r31")).toBe("I 3392");
    expect(cod("r32")).toBe("I 7722");
    expect(cod("r33")).toBe("I 5001");
  });

  test("marcas pequenas em nomes de 4+ blocos (AUTOPOLI, AUTOPÓLI com acento, USIFIO)", () => {
    const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
    const r = buscarProdutosPainel({ fabricante: "AUTOPOLI", limite: 100 });
    expect(r.total).toBe(9);
    const cods = r.produtos.map(p => p.codigoFabricante);
    expect(cods).toEqual(expect.arrayContaining(["AP1201", "AP1205", "AP197", "AP1324", "AP1576", "AP198"]));
    expect(buscarProdutosPainel({ fabricante: "USIFIO", limite: 100 }).total).toBe(2);
  });

  test("marca colada no código do fim do nome (VP7095, LCG1062, ZM 89.890.00)", () => {
    const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
    expect(buscarProdutosPainel({ fabricante: "VP", limite: 100 }).total).toBe(3);
    expect(buscarProdutosPainel({ fabricante: "LCG", limite: 100 }).total).toBe(1);
    const zm = buscarProdutosPainel({ fabricante: "ZM", limite: 100 });
    expect(zm.produtos.map(p => p.codigoFabricante)).toContain("ZM 89.890.00");
  });

  test("separadores fora do padrão: travessão, hífen colado antes da marca, marca no fim sem hífen, CAR 8030", () => {
    const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
    const cods = f => buscarProdutosPainel({ fabricante: f, limite: 200 }).produtos.map(p => p.codigoFabricante);
    expect(buscarProdutosPainel({ fabricante: "DNI", limite: 200 }).produtos.map(p => p.nome)).toContain("CHAVE DE LUZ SEM REOSTATO GM 12V – DNI 2171");
    expect(cods("DS")).toContain("DS 32015");
    expect(cods("USIFIO")).toContain("UF-78");
    expect(cods("CAR 80")).toContain("CAR 8030");
  });

  test("marcas com espaço: BC CABOS vira CABOS BC, PRIME PARTS, PREMIER BOBINAS em 4+ blocos", () => {
    const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
    expect(buscarProdutosPainel({ fabricante: "CABOS BC", limite: 100 }).total).toBe(6);
    expect(buscarProdutosPainel({ fabricante: "PRIME PARTS", limite: 100 }).total).toBe(1);
    expect(buscarProdutosPainel({ fabricante: "PREMIER BOBINAS", limite: 100 }).total).toBe(6);
    expect(listarFabricantes()).toContain("PRIME PARTS");
  });
  test("CAR 80: marca composta no padrão de 2 blocos", () => {
    const { buscarProdutosPainel } = require("../src/services/catalogo-x2.service");
    const r = buscarProdutosPainel({ fabricante: "CAR 80", limite: 100 });
    expect(r.total).toBe(6);
    expect(r.produtos[0].codigoFabricante).toMatch(/^SILSPRCN/);
  });
});
