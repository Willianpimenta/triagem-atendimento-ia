import { z } from 'zod';
import { CATEGORIAS, MOTIVOS_REVISAO, URGENCIAS } from '../triagem/esquema.js';

export const CANAIS = ['whatsapp', 'email', 'site', 'instagram'] as const;
export const STATUS = ['recebida', 'encaminhada', 'revisao_humana', 'revisada'] as const;

export const novaMensagemSchema = z.object({
  cliente: z.string().trim().min(2).max(100),
  canal: z.enum(CANAIS).default('site'),
  texto: z.string().trim().min(3).max(4000),
});

export const revisaoSchema = z.object({
  categoria: z.enum(CATEGORIAS),
  urgencia: z.enum(URGENCIAS),
});

export const filtrosSchema = z.object({
  status: z.enum(STATUS).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const idSchema = z.object({ id: z.coerce.number().int().positive() });

export const mensagemSchema = z.object({
  id: z.number().int(),
  cliente: z.string(),
  canal: z.enum(CANAIS),
  texto: z.string(),
  status: z.enum(STATUS),
  categoria: z.enum(CATEGORIAS).nullable(),
  urgencia: z.enum(URGENCIAS).nullable(),
  departamento: z.string().nullable(),
  motivosRevisao: z.array(z.enum(MOTIVOS_REVISAO)),
  ia: z.object({
    classificador: z.string().nullable(),
    categoria: z.enum(CATEGORIAS).nullable(),
    urgencia: z.enum(URGENCIAS).nullable(),
    confianca: z.number().nullable(),
    resumo: z.string().nullable(),
    respostaSugerida: z.string().nullable(),
    tentativas: z.number().int(),
  }),
  criadaEm: z.string(),
  processadaEm: z.string().nullable(),
  revisadaEm: z.string().nullable(),
});

export const metricasSchema = z.object({
  total: z.number().int(),
  encaminhadas: z.number().int(),
  aguardandoPessoa: z.number().int(),
  revisadas: z.number().int(),
  acertoNaRevisao: z.number().nullable(),
  porDepartamento: z.array(z.object({ departamento: z.string(), total: z.number().int() })),
});

export type NovaMensagem = z.infer<typeof novaMensagemSchema>;
export type Revisao = z.infer<typeof revisaoSchema>;
export type Filtros = z.infer<typeof filtrosSchema>;
export type Mensagem = z.infer<typeof mensagemSchema>;
export type Metricas = z.infer<typeof metricasSchema>;
