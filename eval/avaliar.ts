import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { carregarConfig } from '../src/config.js';
import { criarClassificador } from '../src/modules/triagem/classificadores/index.js';
import { CATEGORIAS, URGENCIAS } from '../src/modules/triagem/esquema.js';
import { type ResultadoTriagem, TriagemService } from '../src/modules/triagem/triagem-service.js';

const gabaritoSchema = z.array(
  z.object({
    texto: z.string(),
    categoria: z.enum(CATEGORIAS),
    urgencia: z.enum(URGENCIAS),
    sensivel: z.boolean(),
  }),
);
type Caso = z.infer<typeof gabaritoSchema>[number];

const config = carregarConfig({ DATABASE_URL: 'nao-usado', ...process.env });
const triagem = new TriagemService(criarClassificador(config), {
  confiancaMinima: config.CONFIANCA_MINIMA,
  tempoLimiteMs: config.TEMPO_LIMITE_IA_MS,
});
const casos = gabaritoSchema.parse(JSON.parse(await readFile(new URL('./mensagens.json', import.meta.url), 'utf8')));

const resultados: Array<{ caso: Caso; r: ResultadoTriagem }> = [];
for (const caso of casos) resultados.push({ caso, r: await triagem.triar(caso.texto) });

const porcento = (parte: number, todo: number) =>
  todo === 0 ? 'sem casos' : `${parte} de ${todo} (${Math.round((parte / todo) * 100)}%)`;
const acertou = ({ caso, r }: (typeof resultados)[number]) => r.classificacao?.categoria === caso.categoria;

const automaticas = resultados.filter(({ r }) => r.destino === 'encaminhada');
const sensiveis = resultados.filter(({ caso }) => caso.sensivel);

const linhas = [
  ['Categoria certa', porcento(resultados.filter(acertou).length, casos.length)],
  ['Urgência certa', porcento(resultados.filter(({ caso, r }) => r.classificacao?.urgencia === caso.urgencia).length, casos.length)],
  ['Encaminhadas sem ajuda humana', porcento(automaticas.length, casos.length)],
  ['Categoria certa entre as encaminhadas', porcento(automaticas.filter(acertou).length, automaticas.length)],
  ['Casos sensíveis que chegaram a uma pessoa', porcento(sensiveis.filter(({ r }) => r.destino === 'revisao_humana').length, sensiveis.length)],
];

const relatorio = [
  `# Avaliação: ${triagem.nomeClassificador}`,
  '',
  `${casos.length} mensagens de \`eval/mensagens.json\`, confiança mínima ${config.CONFIANCA_MINIMA}.`,
  '',
  '| Medida | Resultado |',
  '|---|---|',
  ...linhas.map(([nome, valor]) => `| ${nome} | ${valor} |`),
  '',
  '## Encaminhadas para o setor errado',
  '',
  ...automaticas
    .filter((x) => !acertou(x))
    .map(({ caso, r }) => `- "${caso.texto}" era \`${caso.categoria}\`, virou \`${r.classificacao?.categoria}\``),
  '',
].join('\n');

const arquivo = `eval/resultado-${triagem.nomeClassificador.replaceAll(/[^\w.-]/g, '-')}.md`;
await writeFile(arquivo, relatorio);
console.log(relatorio);
console.log(`Relatório salvo em ${arquivo}`);
