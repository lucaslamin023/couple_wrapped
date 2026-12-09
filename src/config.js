import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_CONFIG = {
  mode: 'casal', // 'casal' | 'amigos'
  title: '',
  subtitle: '',
  yearLabel: '',
  participants: {},
  dateRange: {
    start: null,
    end: null
  },
  extraNicknames: [],
  ignoreWords: [],
  tracksOrder: [],
  sanitizeNumbers: true
};

/**
 * Loads input/config.json merged with sensible defaults.
 */
export function loadConfig(rootDir) {
  const configPath = path.join(rootDir, 'input', 'config.json');
  if (!fs.existsSync(configPath)) {
    return { ...DEFAULT_CONFIG };
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      mode: parsed.mode === 'amigos' ? 'amigos' : 'casal',
      participants: parsed.participants && typeof parsed.participants === 'object' ? parsed.participants : {},
      dateRange: {
        start: parsed.dateRange?.start || null,
        end: parsed.dateRange?.end || null
      },
      extraNicknames: Array.isArray(parsed.extraNicknames) ? parsed.extraNicknames : [],
      ignoreWords: Array.isArray(parsed.ignoreWords) ? parsed.ignoreWords : [],
      tracksOrder: Array.isArray(parsed.tracksOrder) ? parsed.tracksOrder : [],
      sanitizeNumbers: parsed.sanitizeNumbers !== false
    };
  } catch (err) {
    throw new Error(`Erro ao ler input/config.json: ${err.message}`);
  }
}
