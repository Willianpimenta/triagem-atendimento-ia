import type { Config } from '../../../config.js';
import type { Classificador } from '../classificador.js';
import { ClassificadorClaude } from './claude.js';
import { ClassificadorOllama } from './ollama.js';
import { ClassificadorRegras } from './regras.js';

export function criarClassificador(config: Config): Classificador {
  switch (config.CLASSIFICADOR) {
    case 'claude':
      return new ClassificadorClaude(config.CLAUDE_MODELO);
    case 'ollama':
      return new ClassificadorOllama(config.OLLAMA_URL, config.OLLAMA_MODELO);
    case 'regras':
      return new ClassificadorRegras();
  }
}
