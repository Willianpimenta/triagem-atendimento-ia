import { z } from 'zod';
import {
  filtrosSchema,
  mensagemSchema,
  metricasSchema,
  novaMensagemSchema,
  revisaoSchema,
} from './modules/mensagens/mensagens-schema.js';

const esquema = (s: z.ZodType, io: 'input' | 'output' = 'output') => {
  const { $schema, ...resto } = z.toJSONSchema(s, { io });
  return resto;
};
const json = (schema: object) => ({ content: { 'application/json': { schema } } });
const ref = (nome: string) => ({ $ref: `#/components/schemas/${nome}` });
const erro = (description: string) => ({ description, ...json(ref('Erro')) });

const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
const filtros = Object.entries(esquema(filtrosSchema, 'input').properties ?? {}).map(([name, schema]) => ({
  name,
  in: 'query',
  schema,
}));

/** Gerado dos mesmos esquemas Zod que validam a entrada, então não fica desatualizado. */
export const documentoOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Triagem de atendimento com IA',
    version: '1.0.0',
    description: 'Classifica mensagens de clientes, encaminha ao setor certo e separa o que precisa de uma pessoa.',
  },
  servers: [{ url: '/api' }],
  paths: {
    '/mensagens': {
      post: {
        summary: 'Recebe e classifica uma mensagem',
        requestBody: { required: true, ...json(ref('NovaMensagem')) },
        responses: { 201: { description: 'Mensagem salva', ...json(ref('Mensagem')) }, 400: erro('Dados inválidos') },
      },
      get: {
        summary: 'Lista mensagens, as urgentes primeiro',
        parameters: filtros,
        responses: {
          200: {
            description: 'Página de mensagens',
            ...json({
              type: 'object',
              properties: { total: { type: 'integer' }, itens: { type: 'array', items: ref('Mensagem') } },
            }),
          },
        },
      },
    },
    '/mensagens/{id}': {
      get: {
        summary: 'Detalhe de uma mensagem',
        parameters: [id],
        responses: { 200: { description: 'Mensagem', ...json(ref('Mensagem')) }, 404: erro('Não encontrada') },
      },
    },
    '/mensagens/{id}/revisao': {
      patch: {
        summary: 'Registra a decisão de uma pessoa',
        parameters: [id],
        requestBody: { required: true, ...json(ref('Revisao')) },
        responses: {
          200: { description: 'Mensagem revisada', ...json(ref('Mensagem')) },
          404: erro('Não encontrada'),
          409: erro('Não pode ser revisada agora'),
        },
      },
    },
    '/mensagens/{id}/reprocessar': {
      post: {
        summary: 'Tenta classificar de novo (útil quando a IA estava fora do ar)',
        parameters: [id],
        responses: {
          200: { description: 'Mensagem reprocessada', ...json(ref('Mensagem')) },
          409: erro('Não está aguardando revisão'),
        },
      },
    },
    '/metricas': {
      get: {
        summary: 'Números da operação',
        responses: { 200: { description: 'Métricas', ...json(ref('Metricas')) } },
      },
    },
  },
  components: {
    schemas: {
      NovaMensagem: esquema(novaMensagemSchema, 'input'),
      Revisao: esquema(revisaoSchema, 'input'),
      Mensagem: esquema(mensagemSchema),
      Metricas: esquema(metricasSchema),
      Erro: {
        type: 'object',
        required: ['codigo', 'mensagem'],
        properties: { codigo: { type: 'string' }, mensagem: { type: 'string' } },
      },
    },
  },
};
