import pg from 'pg';
import type { Classificador, PedidoClassificacao } from '../src/modules/triagem/classificador.js';
import type { Classificacao } from '../src/modules/triagem/esquema.js';
import { criarPool, migrar } from '../src/shared/banco.js';

export const respostaBoa: Classificacao = {
  categoria: 'entrega',
  urgencia: 'media',
  confianca: 0.93,
  sensivel: false,
  resumo: 'Pedido atrasado.',
  respostaSugerida: 'Vamos consultar a transportadora.',
};

type Passo = unknown | ((pedido: PedidoClassificacao) => unknown);

/** IA de mentira: devolve cada passo na ordem e guarda o que recebeu. */
export class ClassificadorFalso implements Classificador {
  readonly nome = 'falso';
  readonly pedidos: PedidoClassificacao[] = [];

  constructor(private readonly passos: Passo[]) {}

  async classificar(pedido: PedidoClassificacao): Promise<unknown> {
    const passo = this.passos[Math.min(this.pedidos.length, this.passos.length - 1)];
    this.pedidos.push(pedido);
    return typeof passo === 'function' ? passo(pedido) : passo;
  }
}

/** Cria um banco limpo só para o arquivo de teste. */
export async function bancoDeTeste(nome: string) {
  const base = process.env.TEST_DATABASE_URL ?? 'postgres://triagem:triagem@localhost:5433/triagem';
  const admin = new pg.Client({ connectionString: base });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${nome} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${nome}`);
  await admin.end();
  const url = new URL(base);
  url.pathname = `/${nome}`;
  const pool = criarPool(url.toString());
  await migrar(pool);
  return pool;
}
