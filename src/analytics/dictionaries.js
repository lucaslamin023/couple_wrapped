/**
 * PT-BR dictionaries for stopwords, mode-aware nicknames, semantic topics,
 * and literary/fun equivalents.
 */

export const STOPWORDS = new Set([
  // Articles, prepositions, pronouns, conjunctions
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'num', 'numa', 'nuns', 'numas', 'por', 'pro', 'pra', 'pros', 'pras', 'para',
  'com', 'sem', 'sob', 'sobre', 'entre', 'ate', 'até', 'apos', 'após',
  'e', 'ou', 'mas', 'porem', 'porém', 'todavia', 'contudo', 'entao', 'então',
  'que', 'se', 'como', 'quando', 'onde', 'porque', 'pq', 'pois', 'assim',
  'eu', 'tu', 'ele', 'ela', 'nos', 'nós', 'vos', 'eles', 'elas',
  'me', 'te', 'lhe', 'lhes', 'mim', 'comigo', 'contigo', 'voce', 'você', 'voces', 'vocês',
  'vc', 'vcs', 'cê', 'ce', 'meu', 'minha', 'meus', 'minhas', 'teu', 'tua', 'seu', 'sua',
  'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas',
  'esse', 'essa', 'esses', 'essas', 'este', 'esta', 'estes', 'estas', 'isso', 'isto', 'aquilo',
  'aquele', 'aquela', 'aqueles', 'aquelas', 'aqui', 'ali', 'la', 'lá', 'ca', 'cá', 'ai', 'aí',
  // Common verbs & auxiliaries
  'é', 'eh', 'sao', 'são', 'era', 'foi', 'ser', 'sou', 'estou', 'to', 'tô', 'ta', 'tá',
  'tar', 'estao', 'estão', 'esta', 'está', 'estava', 'tava', 'teve', 'tem', 'têm', 'ter',
  'tenho', 'tinha', 'vai', 'vou', 'vamos', 'vao', 'vão', 'ir', 'fui', 'foi', 'ia',
  'faz', 'fazer', 'fazendo', 'fez', 'fiz', 'feito',
  'pode', 'posso', 'podia', 'poder', 'deve', 'devo',
  'quer', 'quero', 'queria', 'querer',
  'sabe', 'sei', 'sabia', 'saber',
  'ver', 'vi', 'viu', 'vejo', 'vendo', 'olha',
  'dar', 'dou', 'deu', 'da', 'dá', 'dando',
  'ficar', 'fica', 'ficou', 'fiquei', 'ando',
  'disse', 'falei', 'falou', 'fala', 'falar', 'falando',
  'acho', 'acha', 'achou', 'achei',
  // Adverbs, fillers, internet slang noise
  'nao', 'não', 'sim', 'ss', 'nn', 'num', 'n', 'ñ', 'naum',
  'mais', 'menos', 'muito', 'mto', 'mt', 'mta', 'mtooo', 'pouco', 'bem', 'mal',
  'ja', 'já', 'ainda', 'sempre', 'nunca', 'tudo', 'todo', 'toda', 'todos', 'todas',
  'nada', 'algo', 'alguem', 'alguém', 'ninguem', 'ninguém', 'cada', 'outro', 'outra',
  'mesmo', 'mesma', 'proprio', 'próprio', 'so', 'só', 'apenas', 'tambem', 'também', 'tb', 'tbm',
  'ne', 'né', 'ah', 'eh', 'oh', 'uh', 'hm', 'hmm', 'hmmm', 'aff', 'oxi', 'oxe', 'uai', 'ue', 'ué',
  'oi', 'oii', 'oiii', 'ola', 'olá', 'ei', 'eita', 'vish', 'vixi', 'nossa', 'cara',
  'tipo', 'assim', 'dai', 'daí', 'ent', 'entao', 'então', 'blz', 'beleza', 'ok', 'okk',
  'tlg', 'tlgd', 'pdp', 'pdm', 'slk', 'slc', 'mano', 'vei', 'véi', 'veio',
  'mds', 'vdd', 'verdade', 'serio', 'sério', 'pfv', 'pfvr', 'obg', 'obgd', 'obrigado', 'obrigada',
  'q', 'oq', 'oqq', 'pq', 'pqq', 'cmg', 'ctg', 'dnd', 'flw', 'vlw', 'tmj',
  'hj', 'hoje', 'amanha', 'amanhã', 'ontem', 'agora', 'agr', 'depois', 'antes', 'cedo', 'tarde',
  'dia', 'dias', 'noite', 'hora', 'horas', 'vez', 'vezes', 'coisa', 'coisas',
  'gente', 'pessoa', 'pessoas', 'aqui', 'ali', 'lá', 'onde', 'qual', 'quais', 'quem',
  'quanto', 'quanta', 'quantos', 'quantas', 'como', 'porque', 'qnd', 'quando',
  'bom', 'boa', 'bons', 'boas', 'melhor', 'pior', 'maior', 'menor', 'legal', 'massa', 'top',
  'msm', 'mó', 'mo', 'num', 'nem', 'po', 'pô', 'pra', 'pro', 'c', 'd', 'p', 'k', 'r', 's', 't',
  'rs', 'rsrs', 'haha', 'hahaha', 'hehe', 'hehehe', 'kaka',
  // WhatsApp residue
  'arquivo', 'anexado', 'midia', 'mídia', 'oculta', 'ocultada', 'omitido', 'omitida',
  'mensagem', 'editada', 'apagada', 'http', 'https', 'www', 'com', 'br', 'instagram', 'reel', 'reels',
  'watch', 'status', 'share', 'igsh', 'utm', 'source'
]);

/**
 * Nickname / vocative dictionaries by mode.
 * Each entry has: label (display), forms (normalized lowercase tokens), disambiguateMo (optional special rule).
 */
export const NICKNAME_DICT = {
  casal: [
    { id: 'amor', label: 'Amor', forms: ['amor', 'amoor', 'amooor', 'amorzinho', 'amorzinha', 'meu amor'] },
    { id: 'mo', label: 'Mô / Mo', forms: ['mo', 'mô', 'moo', 'mooo'], strictMo: true },
    { id: 'momo', label: 'Momô', forms: ['momo', 'momô', 'momozin', 'momozinho', 'momozinha'] },
    { id: 'mozao', label: 'Mozão', forms: ['mozao', 'mozão', 'mozi', 'môzi', 'mozinho', 'mozinha'] },
    { id: 'vida', label: 'Vida', forms: ['vida', 'minha vida', 'vidinha'] },
    { id: 'nenem', label: 'Neném', forms: ['nenem', 'neném', 'nene', 'nenê'] },
    { id: 'bebe', label: 'Bebê / Bb', forms: ['bb', 'bebe', 'bebê', 'bê'] },
    { id: 'lindo', label: 'Lindo(a)', forms: ['lindo', 'linda', 'lindinho', 'lindinha', 'lindao', 'lindão', 'lindona'] },
    { id: 'gatinho', label: 'Gatinho(a)', forms: ['gato', 'gata', 'gatinho', 'gatinha'] },
    { id: 'principe', label: 'Príncipe / Princesa', forms: ['principe', 'príncipe', 'princesa'] },
    { id: 'paixao', label: 'Paixão', forms: ['paixao', 'paixão'] },
    { id: 'anjo', label: 'Anjo', forms: ['anjo', 'anjinho'] },
    { id: 'meu_bem', label: 'Meu bem', forms: ['meu bem', 'benzinho'] },
    { id: 'chuchu', label: 'Xuxu / Chuchu', forms: ['xuxu', 'chuchu'] }
  ],
  amigos: [
    { id: 'mano', label: 'Mano / Mana', forms: ['mano', 'mana', 'maninho', 'maninha'] },
    { id: 'vei', label: 'Véi / Vei', forms: ['vei', 'véi', 'veio', 'véio'] },
    { id: 'parca', label: 'Parça', forms: ['parca', 'parça', 'parceiro', 'parceira'] },
    { id: 'amigo', label: 'Amigo(a)', forms: ['amigo', 'amiga', 'migo', 'miga', 'amg'] },
    { id: 'irmao', label: 'Irmão / Irmã', forms: ['irmao', 'irmão', 'irma', 'irmã', 'bro', 'brother', 'sister'] },
    { id: 'cara', label: 'Cara', forms: ['cara'] },
    { id: 'chefe', label: 'Chefe / Patrão', forms: ['chefe', 'chefia', 'patrao', 'patrão', 'patroa'] },
    { id: 'fera', label: 'Fera / Lenda', forms: ['fera', 'lenda', 'mito', 'mitoo'] },
    { id: 'doido', label: 'Doido(a)', forms: ['doido', 'doida', 'maluco', 'maluca'] },
    { id: 'truta', label: 'Truta / Cria', forms: ['truta', 'cria', 'camarada'] },
    { id: 'querido', label: 'Querido(a)', forms: ['querido', 'querida'] }
  ]
};

/**
 * Words that commonly follow "mó" as Brazilian slang for "muito" (not the nickname "mo").
 */
export const MO_SLANG_FOLLOWERS = new Set([
  'pregs', 'preguica', 'preguiça', 'fome', 'sono', 'frio', 'calor', 'bom', 'boa',
  'legal', 'caro', 'cara', 'barato', 'longe', 'perto', 'cedo', 'tarde', 'facil',
  'dificil', 'triste', 'feliz', 'raiva', 'medo', 'vergonha', 'saudade', 'bagunca',
  'rolo', 'treta', 'paz', 'gostoso', 'gostosa', 'bonito', 'bonita', 'feio', 'feia',
  'grande', 'pequeno', 'tempao', 'tempão', 'tempo', 'jeito', 'cansaço', 'cansaco',
  'correria', 'sustao', 'susto', 'vacilo', 'mancada', 'palhaçada', 'palhacada',
  'calmaria', 'preguicinha', 'frescura', 'estresse', 'bobeira', 'rolê', 'role',
  'parada', 'baita', 'zoado', 'ruim', 'forte', 'fraco', 'chato', 'chata', 'nervoso',
  'ansioso', 'ansiosa', 'cansado', 'cansada', 'lotado', 'cheio', 'vazio', 'rapido'
]);

/**
 * 15 curated semantic topic clusters in PT-BR.
 * Scores are calculated by counting messages matching any keyword in the topic.
 */
export const TOPIC_CLUSTERS = [
  {
    id: 'amor',
    label: 'Amor & Saudade',
    keywords: [
      'amo', 'te amo', 'saudade', 'saudades', 'sdd', 'sds', 'beijo', 'beijos', 'bjo', 'bejo',
      'abraco', 'abraço', 'carinho', 'apaixonado', 'apaixonada', 'coracao', 'coração',
      'lindo', 'linda', 'fofo', 'fofa', 'maravilhoso', 'maravilhosa', 'casar', 'casamento',
      'namoro', 'namorado', 'namorada', 'te adoro', 'sinto sua falta'
    ]
  },
  {
    id: 'comida',
    label: 'Comida & Delivery',
    keywords: [
      'fome', 'almoco', 'almoço', 'almocar', 'almoçar', 'janta', 'jantar', 'cafe', 'café',
      'lanche', 'pizza', 'hamburguer', 'burger', 'sushi', 'acai', 'açaí', 'chocolate',
      'bolo', 'doce', 'sorvete', 'strogonoff', 'estrogonofe', 'estrogonofs', 'ifood',
      'comer', 'comendo', 'comida', 'restaurante', 'padaria', 'pastel', 'coxinha', 'churrasco',
      'cozinhar', 'receita', 'marmita', 'refri', 'suco', 'cerveja', 'vinho'
    ]
  },
  {
    id: 'estudos',
    label: 'Estudos & Provas',
    keywords: [
      'prova', 'provas', 'aula', 'aulas', 'faculdade', 'facul', 'escola', 'curso',
      'trabalho', 'tcc', 'seminario', 'seminário', 'estudar', 'estudando', 'estudei',
      'nota', 'notas', 'professor', 'professora', 'materia', 'matéria', 'exercicio',
      'atividade', 'redacao', 'redação', 'enem', 'vestibular', 'livro', 'apostila',
      'caderno', 'apresentacao', 'apresentação', 'campus', 'biblioteca'
    ]
  },
  {
    id: 'sono_rotina',
    label: 'Sono & Rotina',
    keywords: [
      'dormir', 'dormi', 'dormindo', 'sono', 'acordei', 'acordar', 'cama', 'cochilo',
      'descansar', 'cansado', 'cansada', 'preguica', 'preguiça', 'pregs', 'banho',
      'escovar', 'pijama', 'despertador', 'madrugada', 'bom dia', 'boa noite', 'boa tarde',
      'sonhei', 'sonho', 'pesadelo', 'travesseiro'
    ]
  },
  {
    id: 'roles',
    label: 'Rolês & Encontros',
    keywords: [
      'role', 'rolê', 'sair', 'vamos', 'encontro', 'buscar', 'pegar', 'shopping',
      'cinema', 'praia', 'parque', 'viagem', 'viajar', 'passeio', 'festa', 'show',
      'uber', 'onibus', 'ônibus', 'carro', 'moto', 'cheguei', 'chegando', 'indo',
      'fim de semana', 'fds', 'sabado', 'sábado', 'domingo', 'feriado', 'combinado'
    ]
  },
  {
    id: 'familia_casa',
    label: 'Casa & Família',
    keywords: [
      'mae', 'mãe', 'mainha', 'pai', 'painho', 'irmao', 'irmão', 'irma', 'irmã',
      'vo', 'vó', 'vô', 'tia', 'tio', 'primo', 'prima', 'familia', 'família',
      'casa', 'quarto', 'sala', 'cozinha', 'mercado', 'compras', 'limpar', 'arrumar',
      'louca', 'louça', 'roupa', 'lavar', 'aluguel', 'mudanca', 'mudança'
    ]
  },
  {
    id: 'fe_igreja',
    label: 'Fé & Igreja',
    keywords: [
      'missa', 'igreja', 'deus', 'jesus', 'oracao', 'oração', 'orar', 'rezar', 'terco', 'terço',
      'catequese', 'procissao', 'procissão', 'bispo', 'padre', 'pastor', 'culto',
      'biblia', 'bíblia', 'evangelho', 'paroquia', 'paróquia', 'cristo', 'benção', 'bencao',
      'amem', 'amém', 'santo', 'santa', 'comunidade', 'retiro', 'eucaristia'
    ]
  },
  {
    id: 'academia_saude',
    label: 'Academia & Saúde',
    keywords: [
      'academia', 'treino', 'treinar', 'treinei', 'musculacao', 'musculação', 'corrida',
      'correr', 'caminhada', 'caminhar', 'dieta', 'proteina', 'proteína', 'creatina',
      'whey', 'medico', 'médico', 'consulta', 'exame', 'remedio', 'remédio', 'dor',
      'febre', 'gripe', 'hospital', 'dentista', 'psicologo', 'terapia', 'saude', 'saúde'
    ]
  },
  {
    id: 'trabalho_pix',
    label: 'Trabalho & Dinheiro',
    keywords: [
      'trabalho', 'trabalhar', 'trabalhando', 'trampo', 'trampar', 'chefe', 'reuniao', 'reunião',
      'escritorio', 'escritório', 'estagio', 'estágio', 'empresa', 'salario', 'salário',
      'pix', 'dinheiro', 'conta', 'pagar', 'paguei', 'boleto', 'cartao', 'cartão',
      'banco', 'nubank', 'transferencia', 'comprar', 'comprei', 'caro', 'barato', 'promocao', 'promoção'
    ]
  },
  {
    id: 'memes_redes',
    label: 'Memes & Redes',
    keywords: [
      'instagram', 'insta', 'reel', 'reels', 'tiktok', 'twitter', 'video', 'vídeo',
      'meme', 'memes', 'post', 'stories', 'story', 'status', 'figurinha', 'figurinhas',
      'foto', 'fotos', 'selfie', 'print', 'link', 'perfil', 'seguir', 'curtir', 'viral'
    ]
  },
  {
    id: 'musica_series',
    label: 'Música, Filmes & Séries',
    keywords: [
      'musica', 'música', 'musicas', 'músicas', 'spotify', 'playlist', 'album', 'álbum',
      'cantor', 'cantora', 'banda', 'filme', 'filmes', 'serie', 'série', 'series', 'séries',
      'netflix', 'prime', 'disney', 'episodio', 'episódio', 'temporada', 'youtube',
      'podcast', 'letra', 'tocar', 'violao', 'violão', 'show'
    ]
  },
  {
    id: 'jogos',
    label: 'Jogos & Diversão',
    keywords: [
      'jogo', 'jogar', 'jogando', 'joguei', 'game', 'partida', 'rank', 'ranked',
      'minecraft', 'valorant', 'lol', 'fortnite', 'fifa', 'roblox', 'brawl', 'clash',
      'xadrez', 'uno', 'truco', 'baralho', 'console', 'ps5', 'xbox', 'pc', 'steam'
    ]
  },
  {
    id: 'estilo_visual',
    label: 'Estilo & Cuidados',
    keywords: [
      'cabelo', 'cortar', 'corte', 'barbeiro', 'salao', 'salão', 'unha', 'unhas',
      'roupa', 'vestido', 'camisa', 'tenis', 'tênis', 'sapato', 'maquiagem', 'perfume',
      'hidratante', 'skincare', 'look', 'combinar', 'lindo', 'arrumado', 'arrumada'
    ]
  },
  {
    id: 'pets',
    label: 'Pets & Bichinhos',
    keywords: [
      'cachorro', 'cachorra', 'dog', 'gato', 'gatinho', 'pet', 'racao', 'ração',
      'veterinario', 'veterinário', 'passear', 'auau', 'miau', 'passarinho', 'calopsita'
    ]
  },
  {
    id: 'clima',
    label: 'Clima & Tempo',
    keywords: [
      'chuva', 'chovendo', 'choveu', 'sol', 'calor', 'frio', 'vento', 'ventando',
      'temporal', 'relampago', 'trovoada', 'guarda-chuva', 'casaco', 'blusa', 'nublado',
      'temperatura', 'quente', 'gelado'
    ]
  }
];

export const WEEKDAYS_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado'
];

export const MONTHS_SHORT_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

export const MONTHS_FULL_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

/**
 * Computes 4 fun literary/time equivalents from total word & character counts.
 */
export function buildEquivalents(totalWords, totalChars) {
  const pequenoPrincipe = (totalWords / 15000).toFixed(1).replace('.', ',');
  const domCasmurro = (totalWords / 64000).toFixed(1).replace('.', ',');
  const redacoesEnem = Math.max(1, Math.round(totalWords / 320));
  const notebookPages = Math.max(1, Math.round(totalWords / 250));
  const readingHours = Math.max(1, Math.round(totalWords / 12000)); // ~200 wpm

  const bookStat =
    totalWords >= 80000
      ? {
          value: `${domCasmurro}x`,
          label: 'Dom Casmurro',
          detail: 'Em volume de palavras escritas'
        }
      : {
          value: `${pequenoPrincipe}x`,
          label: 'O Pequeno Príncipe',
          detail: 'Livros inteiros escritos juntos'
        };

  return [
    bookStat,
    {
      value: redacoesEnem.toLocaleString('pt-BR'),
      label: 'Redações do ENEM',
      detail: 'De pura conversa no zap'
    },
    {
      value: notebookPages.toLocaleString('pt-BR'),
      label: 'Páginas de caderno',
      detail: `${totalWords.toLocaleString('pt-BR')} palavras no total`
    },
    {
      value: `${readingHours.toLocaleString('pt-BR')}h`,
      label: 'Lendo sem parar',
      detail: `${totalChars.toLocaleString('pt-BR')} caracteres digitados`
    }
  ];
}
