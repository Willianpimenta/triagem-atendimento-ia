import { z } from 'zod';

export const CATEGORIAS = [
  'cobranca',
  'entrega',
  'troca_devolucao',
  'problema_tecnico',
  'cancelamento',
  'duvida',
  'outro',
] as const;

export const URGENCIAS = ['baixa', 'media', 'alta'] as const;

export type Categoria = (typeof CATEGORIAS)[number];
export type Urgencia = (typeof URGENCIAS)[number];

export const DEPARTAMENTOS: Record<Categoria, string> = {
  cobranca: 'Financeiro',
  entrega: 'Logística',
  troca_devolucao: 'Pós-venda',
  problema_tecnico: 'Suporte técnico',
  cancelamento: 'Retenção',
  duvida: 'Comercial',
  outro: 'Atendimento geral',
};

/** Contrato que toda IA precisa cumprir. O que não bater aqui não entra no sistema. */
export const classificacaoSchema = z.object({
  categoria: z.enum(CATEGORIAS),
  urgencia: z.enum(URGENCIAS),
  confianca: z.number().min(0).max(1),
  sensivel: z.boolean(),
  resumo: z.string().trim().min(1).max(200),
  respostaSugerida: z.string().trim().min(1).max(1000),
});

export type Classificacao = z.infer<typeof classificacaoSchema>;

export const MOTIVOS_REVISAO = [
  'baixa_confianca',
  'caso_sensivel',
  'fora_de_escopo',
  'resposta_invalida',
  'ia_indisponivel',
  'processamento_interrompido',
] as const;

export type MotivoRevisao = (typeof MOTIVOS_REVISAO)[number];
