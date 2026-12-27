import { criarApp } from './app.js';
import { carregarConfig } from './config.js';
import { MensagensRepository } from './modules/mensagens/mensagens-repository.js';
import { criarClassificador } from './modules/triagem/classificadores/index.js';
import { criarPool, migrar } from './shared/banco.js';

const config = carregarConfig();
const pool = criarPool(config.DATABASE_URL);
await migrar(pool);

const recuperadas = await new MensagensRepository(pool).recuperarInterrompidas();
if (recuperadas > 0) console.log(`${recuperadas} mensagem(ns) interrompida(s) foram para revisão humana`);

const classificador = criarClassificador(config);
const servidor = criarApp({
  pool,
  classificador,
  opcoes: { confiancaMinima: config.CONFIANCA_MINIMA, tempoLimiteMs: config.TEMPO_LIMITE_IA_MS },
}).listen(config.PORT, () => {
  console.log(`Triagem no ar em http://localhost:${config.PORT} (classificador: ${classificador.nome})`);
});

for (const sinal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sinal, () => {
    servidor.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
