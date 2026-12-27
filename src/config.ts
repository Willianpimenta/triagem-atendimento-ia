import { z } from 'zod';

const esquema = z.object({
  PORT: z.coerce.number().int().positive().default(3333),
  DATABASE_URL: z.string().min(1, 'defina DATABASE_URL'),
  CLASSIFICADOR: z.enum(['regras', 'claude', 'ollama']).default('regras'),
  CONFIANCA_MINIMA: z.coerce.number().min(0).max(1).default(0.7),
  TEMPO_LIMITE_IA_MS: z.coerce.number().int().positive().default(20_000),
  CLAUDE_MODELO: z.string().default('claude-opus-5-6'),
  OLLAMA_URL: z.url().default('http://localhost:11434'),
  OLLAMA_MODELO: z.string().default('qwen2.5:3b'),
});

export type Config = z.infer<typeof esquema>;

export function carregarConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const resultado = esquema.safeParse(env);
  if (!resultado.success) {
    throw new Error(`Configuração inválida:\n${z.prettifyError(resultado.error)}`);
  }
  return resultado.data;
}
