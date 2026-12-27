import type { Classificador, PedidoClassificacao } from '../classificador.js';
import type { Categoria, Classificacao, Urgencia } from '../esquema.js';
import { normalizar, temSinalSensivel } from '../privacidade.js';

type CategoriaComRegra = Exclude<Categoria, 'outro'>;

/** Termos já normalizados (sem acento, minúsculos) e o peso de cada um. */
const TERMOS: Record<CategoriaComRegra, Array<[RegExp, number]>> = {
  cobranca: [
    [/\bcobra(ram|do|da|nca|ncas|ndo)\b/, 3],
    [/\b(boleto|fatura|estorno|reembolso|nota fiscal)\b/, 3],
    [/\b(pix|cartao|parcela|valor|debitad[oa]|em dobro|duas vezes)\b/, 1],
  ],
  entrega: [
    [/\b(entrega|entregue|entregaram|entregador|rastreio|rastreamento|transportadora|correios)\b/, 3],
    [/\b(nao chegou|atrasad[oa]|atraso|extraviad[oa]|a caminho)\b/, 3],
    [/\b(endereco|frete)\b/, 1],
  ],
  troca_devolucao: [
    [/\b(troca|trocar|devolver|devolucao)\b/, 3],
    [/\b(defeito|quebrad[oa]|errad[oa]|rasgad[oa]|faltando|danificad[oa])\b/, 2],
    [/\b(tamanho|numeracao)\b/, 1],
  ],
  problema_tecnico: [
    [/\b(login|senha|aplicativo|app|site|tela)\b/, 2],
    [/\b(erro|trava|travando|travou|nao carrega|nao abre|bug)\b/, 2],
    [/\b(cupom|link)\b/, 1],
  ],
  cancelamento: [[/\b(cancelar|cancelamento|cancelem|cancela|desistir|desisti|encerrar)\b/, 4]],
  duvida: [
    [/\b(gostaria de saber|queria saber|duvida|aceitam|voces tem|qual a diferenca|quanto custa)\b/, 3],
    [/\b(funciona|serve|garantia|estoque|parcelam|voltagem)\b/, 1],
  ],
};

const URGENTE = /\b(urgente|hoje|amanha|agora|imediato|imediatamente|em dobro|duas vezes)\b/;

const RESPOSTAS: Record<Categoria, string> = {
  cobranca: 'Oi! Recebemos seu relato sobre a cobrança. O financeiro vai conferir o pagamento e te responder por aqui.',
  entrega: 'Oi! Sentimos muito pelo transtorno com a entrega. Vamos consultar a transportadora e te atualizar por aqui.',
  troca_devolucao: 'Oi! Recebemos seu pedido de troca ou devolução. Se puder, envie uma foto do produto para agilizar a análise.',
  problema_tecnico: 'Oi! Obrigado por avisar. O suporte vai verificar o erro. Pode nos dizer qual aparelho e navegador você usa?',
  cancelamento: 'Oi! Recebemos seu pedido de cancelamento. Vamos conferir a situação e te explicar os próximos passos.',
  duvida: 'Oi! Obrigado pelo interesse. Vamos conferir a informação e te responder por aqui.',
  outro: 'Oi! Obrigado pela mensagem. Um atendente vai ler e te responder.',
};

/**
 * Classificador por palavras-chave. Serve de linha de base (a IA precisa ganhar
 * dele para valer o custo) e permite rodar o projeto sem chave nenhuma.
 */
export class ClassificadorRegras implements Classificador {
  readonly nome = 'regras';

  async classificar({ texto }: PedidoClassificacao): Promise<Classificacao> {
    const limpo = normalizar(texto);
    const pontos = Object.entries(TERMOS)
      .map(([categoria, termos]) => ({
        categoria: categoria as CategoriaComRegra,
        total: termos.reduce((soma, [padrao, peso]) => soma + (padrao.test(limpo) ? peso : 0), 0),
      }))
      .sort((a, b) => b.total - a.total);

    const [primeiro, segundo] = pontos as [(typeof pontos)[0], (typeof pontos)[0]];
    const categoria: Categoria = primeiro.total === 0 ? 'outro' : primeiro.categoria;
    const sensivel = temSinalSensivel(texto);

    return {
      categoria,
      urgencia: this.urgencia(categoria, limpo, sensivel),
      confianca: this.confianca(primeiro.total, segundo.total),
      sensivel,
      resumo: texto.length > 120 ? `${texto.slice(0, 117).trimEnd()}...` : texto,
      respostaSugerida: RESPOSTAS[categoria],
    };
  }

  private urgencia(categoria: Categoria, texto: string, sensivel: boolean): Urgencia {
    if (sensivel || URGENTE.test(texto)) return 'alta';
    return categoria === 'duvida' || categoria === 'outro' ? 'baixa' : 'media';
  }

  /** Confiante só quando há termo forte e a segunda categoria ficou longe. */
  private confianca(primeiro: number, segundo: number): number {
    if (primeiro === 0) return 0.2;
    const dominio = primeiro / (primeiro + segundo);
    const forca = Math.min(primeiro / 3, 1);
    return Math.round(dominio * forca * 95) / 100;
  }
}
