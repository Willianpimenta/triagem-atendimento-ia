import type { Pool } from 'pg';
import { DEPARTAMENTOS } from '../triagem/esquema.js';
import type { ResultadoTriagem } from '../triagem/triagem-service.js';
import type { Filtros, Mensagem, Metricas, NovaMensagem, Revisao } from './mensagens-schema.js';

type Linha = Record<string, any>;

function paraMensagem(l: Linha): Mensagem {
  return {
    id: Number(l.id),
    cliente: l.cliente,
    canal: l.canal,
    texto: l.texto,
    status: l.status,
    categoria: l.categoria,
    urgencia: l.urgencia,
    departamento: l.departamento,
    motivosRevisao: l.motivos_revisao,
    ia: {
      classificador: l.ia_classificador,
      categoria: l.ia_categoria,
      urgencia: l.ia_urgencia,
      confianca: l.ia_confianca === null ? null : Number(l.ia_confianca),
      resumo: l.ia_resumo,
      respostaSugerida: l.ia_resposta,
      tentativas: l.ia_tentativas,
    },
    criadaEm: l.criada_em.toISOString(),
    processadaEm: l.processada_em?.toISOString() ?? null,
    revisadaEm: l.revisada_em?.toISOString() ?? null,
  };
}

export class MensagensRepository {
  constructor(private readonly pool: Pool) {}

  async criar({ cliente, canal, texto }: NovaMensagem): Promise<Mensagem> {
    const { rows } = await this.pool.query(
      'INSERT INTO mensagens (cliente, canal, texto) VALUES ($1, $2, $3) RETURNING *',
      [cliente, canal, texto],
    );
    return paraMensagem(rows[0]);
  }

  async buscar(id: number): Promise<Mensagem | null> {
    const { rows } = await this.pool.query('SELECT * FROM mensagens WHERE id = $1', [id]);
    return rows[0] ? paraMensagem(rows[0]) : null;
  }

  async listar({ status, categoria, pagina, porPagina }: Filtros): Promise<{ total: number; itens: Mensagem[] }> {
    const onde = 'WHERE ($1::text IS NULL OR status = $1) AND ($2::text IS NULL OR categoria = $2)';
    const filtros = [status ?? null, categoria ?? null];
    const [contagem, pagina_] = await Promise.all([
      this.pool.query(`SELECT count(*)::int AS total FROM mensagens ${onde}`, filtros),
      this.pool.query(
        `SELECT * FROM mensagens ${onde}
         ORDER BY CASE urgencia WHEN 'alta' THEN 0 WHEN 'media' THEN 1 WHEN 'baixa' THEN 2 ELSE 0 END,
                  criada_em DESC, id DESC
         LIMIT $3 OFFSET $4`,
        [...filtros, porPagina, (pagina - 1) * porPagina],
      ),
    ]);
    return { total: contagem.rows[0].total, itens: pagina_.rows.map(paraMensagem) };
  }

  /** Só grava se ninguém revisou no meio do caminho: a decisão humana vence. */
  async salvarTriagem(id: number, classificador: string, r: ResultadoTriagem): Promise<Mensagem | null> {
    const c = r.classificacao;
    const { rows } = await this.pool.query(
      `UPDATE mensagens SET
         status = $2, motivos_revisao = $3, ia_classificador = $4, ia_tentativas = $5,
         ia_categoria = $6, ia_urgencia = $7, ia_confianca = $8, ia_resumo = $9, ia_resposta = $10,
         categoria = $6, urgencia = $7, departamento = $11, processada_em = now()
       WHERE id = $1 AND status IN ('recebida', 'revisao_humana')
       RETURNING *`,
      [
        id,
        r.destino,
        r.motivos,
        classificador,
        r.tentativas,
        c?.categoria ?? null,
        c?.urgencia ?? null,
        c?.confianca ?? null,
        c?.resumo ?? null,
        c?.respostaSugerida ?? null,
        r.departamento,
      ],
    );
    return rows[0] ? paraMensagem(rows[0]) : null;
  }

  async salvarRevisao(id: number, { categoria, urgencia }: Revisao): Promise<Mensagem | null> {
    const { rows } = await this.pool.query(
      `UPDATE mensagens
       SET status = 'revisada', categoria = $2, urgencia = $3, departamento = $4, revisada_em = now()
       WHERE id = $1 AND status IN ('revisao_humana', 'encaminhada')
       RETURNING *`,
      [id, categoria, urgencia, DEPARTAMENTOS[categoria]],
    );
    return rows[0] ? paraMensagem(rows[0]) : null;
  }

  /** Mensagens que ficaram no meio do caminho porque o servidor caiu. */
  async recuperarInterrompidas(): Promise<number> {
    const { rowCount } = await this.pool.query(
      `UPDATE mensagens SET status = 'revisao_humana', motivos_revisao = '{processamento_interrompido}'
       WHERE status = 'recebida' AND criada_em < now() - interval '5 minutes'`,
    );
    return rowCount ?? 0;
  }

  async metricas(): Promise<Metricas> {
    const [geral, setores] = await Promise.all([
      this.pool.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE status = 'encaminhada')::int AS encaminhadas,
                count(*) FILTER (WHERE status = 'revisao_humana')::int AS aguardando,
                count(*) FILTER (WHERE status = 'revisada')::int AS revisadas,
                (avg((ia_categoria = categoria)::int)
                  FILTER (WHERE status = 'revisada' AND ia_categoria IS NOT NULL))::float AS acerto
         FROM mensagens`,
      ),
      this.pool.query(
        `SELECT departamento, count(*)::int AS total FROM mensagens
         WHERE status IN ('encaminhada', 'revisada') AND departamento IS NOT NULL
         GROUP BY departamento ORDER BY total DESC, departamento`,
      ),
    ]);
    const g = geral.rows[0];
    return {
      total: g.total,
      encaminhadas: g.encaminhadas,
      aguardandoPessoa: g.aguardando,
      revisadas: g.revisadas,
      acertoNaRevisao: g.acerto,
      porDepartamento: setores.rows,
    };
  }
}
