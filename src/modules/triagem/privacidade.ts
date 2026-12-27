const MASCARAS: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]'],
  [/\b(?:\d[ -]?){13,16}\b/g, '[cartao]'],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[cpf]'],
  [/(?:\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g, '[telefone]'],
];

/** Remove dados pessoais antes de o texto sair para um serviço externo. */
export function mascararDadosPessoais(texto: string): string {
  return MASCARAS.reduce((atual, [padrao, troca]) => atual.replace(padrao, troca), texto);
}

const SINAIS_SENSIVEIS =
  /\b(procon|processar voces|processo judicial|acao judicial|advogad[oa]|justica|policia|golpe|fraude|clonaram|clonado|machuc\w*|ferid[oa]|choque|pegou fogo|incendio|explodiu|hospital|vazaram|vazamento de dados|racis\w*|assedi\w*|ameac\w*)\b/;

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Rede de segurança que não depende da IA: risco jurídico, fraude, segurança
 * física e discriminação sempre passam por uma pessoa.
 */
export function temSinalSensivel(texto: string): boolean {
  return SINAIS_SENSIVEIS.test(normalizar(texto));
}
