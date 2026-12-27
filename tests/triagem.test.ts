import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClassificadorIndisponivel, RespostaInvalida } from '../src/modules/triagem/classificador.js';
import { TriagemService } from '../src/modules/triagem/triagem-service.js';
import { ClassificadorFalso, respostaBoa } from './ajuda.js';

const opcoes = { confiancaMinima: 0.7, tempoLimiteMs: 1000 };
const comPassos = (...passos: unknown[]) => {
  const ia = new ClassificadorFalso(passos);
  return { ia, triagem: new TriagemService(ia, opcoes) };
};

afterEach(() => vi.restoreAllMocks());

describe('quando a IA responde bem', () => {
  it('encaminha ao departamento da categoria', async () => {
    const r = await comPassos(respostaBoa).triagem.triar('Meu pedido atrasou');
    expect(r).toMatchObject({ destino: 'encaminhada', departamento: 'Logística', motivos: [], tentativas: 1 });
  });

  it('manda para uma pessoa quando a confiança é baixa', async () => {
    const r = await comPassos({ ...respostaBoa, confianca: 0.69 }).triagem.triar('hmm');
    expect(r).toMatchObject({ destino: 'revisao_humana', motivos: ['baixa_confianca'] });
  });

  it('manda para uma pessoa o que está fora de escopo', async () => {
    const r = await comPassos({ ...respostaBoa, categoria: 'outro' }).triagem.triar('bom dia');
    expect(r.motivos).toEqual(['fora_de_escopo']);
  });

  it('segura caso sensível mesmo se a IA não perceber', async () => {
    const r = await comPassos({ ...respostaBoa, sensivel: false, confianca: 1 }).triagem.triar('Vou acionar o PROCON');
    expect(r).toMatchObject({ destino: 'revisao_humana', motivos: ['caso_sensivel'] });
  });
});

describe('quando a IA responde mal', () => {
  it('tenta de novo explicando o erro e aproveita a segunda resposta', async () => {
    const { ia, triagem } = comPassos({ ...respostaBoa, categoria: 'logistica' }, respostaBoa);
    const r = await triagem.triar('Meu pedido atrasou');
    expect(r).toMatchObject({ destino: 'encaminhada', tentativas: 2 });
    expect(ia.pedidos[0]?.correcao).toBeUndefined();
    expect(ia.pedidos[1]?.correcao).toContain('categoria');
  });

  it.each([
    ['campo faltando', { categoria: 'entrega' }],
    ['confiança fora do intervalo', { ...respostaBoa, confianca: 95 }],
    ['nada', null],
    ['texto solto', 'entrega'],
  ])('desiste depois de duas respostas inválidas: %s', async (_nome, resposta) => {
    const { ia, triagem } = comPassos(resposta);
    const r = await triagem.triar('Meu pedido atrasou');
    expect(r).toMatchObject({ destino: 'revisao_humana', motivos: ['resposta_invalida'], classificacao: null });
    expect(ia.pedidos).toHaveLength(2);
  });

  it('também tenta de novo quando o próprio motor acusa resposta inválida', async () => {
    let chamadas = 0;
    const { triagem } = comPassos(() => {
      if (++chamadas === 1) throw new RespostaInvalida('JSON quebrado');
      return respostaBoa;
    });
    expect((await triagem.triar('oi, atrasou')).tentativas).toBe(2);
  });
});

describe('quando a IA está fora do ar', () => {
  it('manda para uma pessoa sem insistir', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ia, triagem } = comPassos(() => {
      throw new ClassificadorIndisponivel('sem conexão');
    });
    const r = await triagem.triar('Meu pedido atrasou');
    expect(r).toMatchObject({ destino: 'revisao_humana', motivos: ['ia_indisponivel'] });
    expect(ia.pedidos).toHaveLength(1);
  });

  it('não espera para sempre por um motor travado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const ia = new ClassificadorFalso([() => new Promise(() => {})]);
    const triagem = new TriagemService(ia, { ...opcoes, tempoLimiteMs: 50 });
    expect((await triagem.triar('oi')).motivos).toEqual(['ia_indisponivel']);
    expect(ia.pedidos[0]?.sinal.aborted).toBe(true);
  });
});

it('não envia dados pessoais para a IA', async () => {
  const { ia, triagem } = comPassos(respostaBoa);
  await triagem.triar(
    'CPF 123.456.789-09, cartão 4111 1111 1111 1111, ana@exemplo.com, (85) 98888-7777, pedido 48211',
  );
  expect(ia.pedidos[0]?.texto).toBe('CPF [cpf], cartão [cartao], [email], [telefone], pedido 48211');
});
