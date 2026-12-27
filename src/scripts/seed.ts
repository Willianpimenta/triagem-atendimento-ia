import { carregarConfig } from '../config.js';
import { MensagensRepository } from '../modules/mensagens/mensagens-repository.js';
import type { NovaMensagem } from '../modules/mensagens/mensagens-schema.js';
import { MensagensService } from '../modules/mensagens/mensagens-service.js';
import { criarClassificador } from '../modules/triagem/classificadores/index.js';
import { TriagemService } from '../modules/triagem/triagem-service.js';
import { criarPool, migrar } from '../shared/banco.js';

const EXEMPLOS: NovaMensagem[] = [
  { cliente: 'Renata Lopes', canal: 'whatsapp', texto: 'Oi, fui cobrada duas vezes no cartão pelo mesmo pedido. Podem estornar uma das cobranças? A fatura fecha amanhã.' },
  { cliente: 'Caio Matos', canal: 'email', texto: 'Meu pedido está atrasado há 6 dias e o rastreio não atualiza. A transportadora não responde.' },
  { cliente: 'Joana Prado', canal: 'site', texto: 'A cafeteira chegou com defeito, não liga. Quero trocar por outra igual.' },
  { cliente: 'Davi Teles', canal: 'instagram', texto: 'Vocês têm essa mochila em azul? Queria saber se tem garantia também.' },
  { cliente: 'Marta Viana', canal: 'email', texto: 'É a terceira vez que peço o estorno e ninguém resolve. Já falei com minha advogada e vou abrir reclamação no Procon.' },
  { cliente: 'Igor Sales', canal: 'site', texto: 'O aplicativo trava na tela de login depois da atualização. Já reinstalei e continua dando erro.' },
  { cliente: 'Bianca Rocha', canal: 'whatsapp', texto: 'oi, tudo bem? é sobre aquilo que falei ontem' },
  { cliente: 'Paulo Nunes', canal: 'whatsapp', texto: 'Quero cancelar minha assinatura do clube antes da próxima renovação.' },
  { cliente: 'Lívia Castro', canal: 'instagram', texto: 'O carregador deu choque na minha filha quando ela tirou da tomada. Isso é muito sério.' },
  { cliente: 'Otávio Reis', canal: 'email', texto: 'O tênis veio no tamanho errado e quero trocar, mas também cobraram o frete duas vezes na fatura.' },
  { cliente: 'Sônia Braga', canal: 'site', texto: 'Consta como entregue, mas nada chegou aqui. O entregador deve ter deixado em outro endereço.' },
  { cliente: 'Hugo Leal', canal: 'whatsapp', texto: 'Só passando para agradecer, a atendente de ontem foi maravilhosa!' },
];

const config = carregarConfig();
const pool = criarPool(config.DATABASE_URL);
await migrar(pool);
const servico = new MensagensService(
  new MensagensRepository(pool),
  new TriagemService(criarClassificador(config), {
    confiancaMinima: config.CONFIANCA_MINIMA,
    tempoLimiteMs: config.TEMPO_LIMITE_IA_MS,
  }),
);
for (const exemplo of EXEMPLOS) {
  const m = await servico.receber(exemplo);
  console.log(`${m.status.padEnd(15)} ${m.departamento ?? '-'} | ${m.cliente}`);
}
await pool.end();
