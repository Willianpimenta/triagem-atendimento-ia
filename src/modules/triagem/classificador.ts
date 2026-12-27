export interface PedidoClassificacao {
  /** Texto do cliente, já sem CPF, cartão, e-mail e telefone. */
  texto: string;
  sinal: AbortSignal;
  /** Na segunda tentativa, explica o que veio errado na primeira. */
  correcao?: string;
}

/**
 * Qualquer motor de classificação. O retorno é `unknown` de propósito:
 * quem chama é obrigado a validar antes de usar.
 */
export interface Classificador {
  readonly nome: string;
  classificar(pedido: PedidoClassificacao): Promise<unknown>;
}

/** O motor respondeu, mas a resposta não serve. Vale tentar de novo. */
export class RespostaInvalida extends Error {}

/** O motor não respondeu (fora do ar, sem crédito, tempo esgotado). */
export class ClassificadorIndisponivel extends Error {}
