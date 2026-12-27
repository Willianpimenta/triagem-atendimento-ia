import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarApp } from '../src/app.js';
import { MensagensRepository } from '../src/modules/mensagens/mensagens-repository.js';
import { ClassificadorIndisponivel } from '../src/modules/triagem/classificador.js';
import { bancoDeTeste, ClassificadorFalso, respostaBoa } from './ajuda.js';

let pool: Pool;
beforeAll(async () => {
  pool = await bancoDeTeste('triagem_teste_api');
});
beforeEach(() => pool.query('TRUNCATE mensagens RESTART IDENTITY'));
afterAll(() => pool.end());

const api = (...passos: unknown[]) =>
  request(
    criarApp({
      pool,
      classificador: new ClassificadorFalso(passos.length ? passos : [respostaBoa]),
      opcoes: { confiancaMinima: 0.7, tempoLimiteMs: 1000 },
    }),
  );
const nova = { cliente: 'Ana Lima', canal: 'whatsapp', texto: 'Meu pedido está atrasado' };

describe('POST /api/mensagens', () => {
  it('salva, classifica e encaminha', async () => {
    const { status, body } = await api().post('/api/mensagens').send(nova);
    expect(status).toBe(201);
    expect(body).toMatchObject({
      id: 1,
      status: 'encaminhada',
      departamento: 'Logística',
      ia: { classificador: 'falso', confianca: 0.93, tentativas: 1 },
    });
  });

  it('não perde a mensagem quando a IA cai, e reprocessa depois', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fora = await api(() => {
      throw new ClassificadorIndisponivel('caiu');
    })
      .post('/api/mensagens')
      .send(nova);
    erro.mockRestore();
    expect(fora.status).toBe(201);
    expect(fora.body).toMatchObject({ status: 'revisao_humana', motivosRevisao: ['ia_indisponivel'] });

    const depois = await api().post('/api/mensagens/1/reprocessar');
    expect(depois.body).toMatchObject({ status: 'encaminhada', motivosRevisao: [] });
  });

  it('explica o que veio errado', async () => {
    const { status, body } = await api().post('/api/mensagens').send({ cliente: 'A', canal: 'fax', texto: '' });
    expect(status).toBe(400);
    expect(body.campos.map((c: { campo: string }) => c.campo)).toEqual(['cliente', 'canal', 'texto']);
  });

  it('responde 400 para JSON quebrado', async () => {
    const r = await api().post('/api/mensagens').set('Content-Type', 'application/json').send('{oi');
    expect(r.status).toBe(400);
  });
});

describe('revisão humana', () => {
  it('troca a decisão, mas guarda o que a IA tinha dito', async () => {
    await api({ ...respostaBoa, confianca: 0.4 }).post('/api/mensagens').send(nova);
    const { body } = await api()
      .patch('/api/mensagens/1/revisao')
      .send({ categoria: 'cobranca', urgencia: 'alta' });
    expect(body).toMatchObject({
      status: 'revisada',
      categoria: 'cobranca',
      departamento: 'Financeiro',
      ia: { categoria: 'entrega', urgencia: 'media' },
    });
    const metricas = await api().get('/api/metricas');
    expect(metricas.body).toMatchObject({ total: 1, revisadas: 1, acertoNaRevisao: 0 });
  });

  it('não deixa a IA passar por cima de uma decisão humana', async () => {
    await api({ ...respostaBoa, confianca: 0.4 }).post('/api/mensagens').send(nova);
    // A pessoa revisa enquanto a IA ainda está pensando no reprocessamento.
    const lenta = async () => {
      await api().patch('/api/mensagens/1/revisao').send({ categoria: 'cobranca', urgencia: 'alta' });
      return respostaBoa;
    };
    const { body } = await api(lenta).post('/api/mensagens/1/reprocessar');
    expect(body).toMatchObject({ status: 'revisada', categoria: 'cobranca' });
  });

  it('responde 404 e 409 quando não dá', async () => {
    const corpo = { categoria: 'duvida', urgencia: 'baixa' };
    expect((await api().patch('/api/mensagens/99/revisao').send(corpo)).status).toBe(404);
    await api().post('/api/mensagens').send(nova);
    expect((await api().post('/api/mensagens/1/reprocessar')).status).toBe(409);
  });
});

it('lista com filtro, paginação e urgentes primeiro', async () => {
  await api().post('/api/mensagens').send(nova);
  await api({ ...respostaBoa, urgencia: 'alta' }).post('/api/mensagens').send(nova);
  await api({ ...respostaBoa, confianca: 0.1 }).post('/api/mensagens').send(nova);
  const { body } = await api().get('/api/mensagens?status=encaminhada&porPagina=1');
  expect(body.total).toBe(2);
  expect(body.itens).toHaveLength(1);
  expect(body.itens[0].urgencia).toBe('alta');
});

it('recupera mensagens que ficaram no meio do caminho', async () => {
  await pool.query(
    `INSERT INTO mensagens (cliente, canal, texto, criada_em) VALUES
     ('Antiga', 'site', 'oi', now() - interval '10 minutes'), ('Nova', 'site', 'oi', now())`,
  );
  expect(await new MensagensRepository(pool).recuperarInterrompidas()).toBe(1);
  const { body } = await api().get('/api/mensagens?status=revisao_humana');
  expect(body.itens[0].cliente).toBe('Antiga');
});

it('publica a documentação', async () => {
  const { body } = await api().get('/openapi.json');
  expect(Object.keys(body.paths)).toContain('/mensagens/{id}/revisao');
  expect((await api().get('/docs/')).status).toBe(200);
});
