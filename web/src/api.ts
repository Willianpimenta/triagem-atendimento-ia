import type { Mensagem, Metricas, NovaMensagem, Revisao } from '../../src/modules/mensagens/mensagens-schema';
import type { Categoria, MotivoRevisao, Urgencia } from '../../src/modules/triagem/esquema';

export type { Categoria, Mensagem, Metricas, MotivoRevisao, NovaMensagem, Revisao, Urgencia };

export const NOME_CATEGORIA: Record<Categoria, string> = {
  cobranca: 'Cobrança',
  entrega: 'Entrega',
  troca_devolucao: 'Troca ou devolução',
  problema_tecnico: 'Problema técnico',
  cancelamento: 'Cancelamento',
  duvida: 'Dúvida',
  outro: 'Outro assunto',
};

export const NOME_URGENCIA: Record<Urgencia, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta' };

export const NOME_MOTIVO: Record<MotivoRevisao, string> = {
  baixa_confianca: 'A IA ficou em dúvida',
  caso_sensivel: 'Caso sensível',
  fora_de_escopo: 'Fora das categorias',
  resposta_invalida: 'A IA respondeu fora do formato',
  ia_indisponivel: 'A IA estava fora do ar',
  processamento_interrompido: 'O processamento foi interrompido',
};

async function pedir<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const resposta = await fetch(`/api${caminho}`, {
    method: metodo,
    headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) throw new Error(dados?.mensagem ?? 'Não foi possível falar com o servidor.');
  return dados as T;
}

export const api = {
  listar: (status: string) =>
    pedir<{ total: number; itens: Mensagem[] }>(`/mensagens?status=${status}&porPagina=50`),
  metricas: () => pedir<Metricas>('/metricas'),
  enviar: (nova: NovaMensagem) => pedir<Mensagem>('/mensagens', 'POST', nova),
  revisar: (id: number, revisao: Revisao) => pedir<Mensagem>(`/mensagens/${id}/revisao`, 'PATCH', revisao),
  reprocessar: (id: number) => pedir<Mensagem>(`/mensagens/${id}/reprocessar`, 'POST'),
};
