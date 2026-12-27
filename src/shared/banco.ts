import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const PASTA_MIGRATIONS = new URL('../../migrations/', import.meta.url);

export function criarPool(url: string): pg.Pool {
  return new pg.Pool({ connectionString: url, max: 10 });
}

/** Aplica, em ordem, os arquivos .sql que ainda não rodaram neste banco. */
export async function migrar(pool: pg.Pool): Promise<string[]> {
  const conexao = await pool.connect();
  const aplicadas: string[] = [];
  try {
    await conexao.query('BEGIN');
    // Duas instâncias subindo juntas: a segunda espera a primeira terminar.
    await conexao.query('SELECT pg_advisory_xact_lock(727001)');
    await conexao.query(
      'CREATE TABLE IF NOT EXISTS migrations (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())',
    );
    const { rows } = await conexao.query<{ nome: string }>('SELECT nome FROM migrations');
    const feitas = new Set(rows.map((r) => r.nome));
    const arquivos = (await readdir(PASTA_MIGRATIONS)).filter((a) => a.endsWith('.sql')).sort();
    for (const arquivo of arquivos) {
      if (feitas.has(arquivo)) continue;
      await conexao.query(await readFile(new URL(arquivo, PASTA_MIGRATIONS), 'utf8'));
      await conexao.query('INSERT INTO migrations (nome) VALUES ($1)', [arquivo]);
      aplicadas.push(arquivo);
    }
    await conexao.query('COMMIT');
    return aplicadas;
  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
}
