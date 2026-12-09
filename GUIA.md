# Guia Rápido — Chat Wrapped (Casal & Amigos)

## 1. Como exportar a conversa do WhatsApp

### No Android
1. Abra a conversa no WhatsApp.
2. Toque nos **3 pontinhos** (canto superior direito) → **Mais** → **Exportar conversa**.
3. Escolha **Incluir mídia** (recomendado!) ou **Sem mídia**:
   - **Com mídia:** o `.txt` vem com o nome de cada arquivo (`IMG-...jpg`, `STK-...webp`, `PTT-...opus`, `VID-...mp4`), liberando a contagem separada de **fotos, figurinhas, áudios e vídeos**.
   - **Sem mídia:** o gerador também funciona perfeitamente, exibindo o total geral de mídias trocadas.

### No iPhone (iOS)
1. Abra a conversa → toque no **nome do contato** no topo.
2. Role até o final e toque em **Exportar conversa**.
3. Escolha **Anexar mídia** (ou **Sem mídia**) e salve o arquivo `.zip` / `.txt`.

> Se vier um `.zip`, descompacte e pegue apenas o arquivo `.txt` da conversa.

---

## 2. Onde colocar seus arquivos

Coloque cada item na sua respectiva pasta dentro de `chat-wrapped/input/`:

| Pasta | O que colocar | Dicas |
|---|---|---|
| `input/chat/` | **1 arquivo `.txt`** exportado do WhatsApp | Apenas o `.txt` da conversa entre 2 pessoas. |
| `input/images/` | **5 a 20 fotos** (`.jpg`, `.png`, `.webp`) | Opcional: use `capa.jpg` (pôster final), `avatar-1.jpg` e `avatar-2.jpg` (avatares na ordem alfabética/chat), ou `2025-12_natal.jpg` (vincula ao mês e cria legenda automática). |
| `input/audio/` | **1 a 6 músicas** (`.mp3`, `.m4a`, `.ogg`, `.wav`) | Nomeie como `Artista - Nome da Musica.mp3` (ou `01 - Artista - Musica.mp3`) para aparecer bonito na pílula do topo! |
| `input/config.json` | Configurações opcionais | Ajuste `mode` (`"casal"` ou `"amigos"`), título, apelidos extras (`extraNicknames`) ou palavras ignoradas (`ignoreWords`). Veja `input/config.example.json`. |

---

## 3. Como gerar e editar os dados

Abra o terminal dentro da pasta `chat-wrapped/`:

1. **Analisar a conversa e gerar o JSON editável:**
   ```bash
   npm run analyze
   ```
   Isso lê o `.txt` e cria o arquivo `preview-data.json` na raiz, além de mostrar um resumo no terminal.

2. **Revisar ou editar (opcional, mas recomendado):**
   Abra `preview-data.json` para conferir ou ajustar:
   - Títulos, subtítulos, apelidos ou trechos exibidos em `firstConversation` e `quietestDay`;
   - Textos das 4 cartas colecionáveis em `cards`;
   - Ordem, `title` e `artist` das músicas em `mediaAssets.tracks` — ao rodar `npm run build`, essa ordem exata é preservada (para manter uma ordem fixa também no `build:fresh`, use `tracksOrder` em `input/config.json`).

3. **Gerar a página final na pasta `dist/`:**
   ```bash
   npm run build
   ```
   - `npm run build` **respeita qualquer edição manual feita em `preview-data.json`** e sincroniza novas fotos/áudios de `input/`.
   - Se quiser descartar edições no JSON e reprocessar o `.txt` do zero, rode:
     ```bash
     npm run build:fresh
     ```

---

## 4. Como testar no celular antes do deploy

Execute:
```bash
npm run preview
```
O terminal exibirá dois endereços:
- **Computador:** `http://localhost:4173`
- **Celular:** `http://SEU_IP_LOCAL:4173` (basta estar na mesma rede Wi-Fi e abrir no Safari/Chrome do celular).

---

## 5. Como fazer deploy gratuito da pasta `dist/`

A pasta `dist/` é 100% estática (HTML, CSS, JS, fotos e músicas locais). Você pode publicar gratuitamente em menos de 1 minuto:

- **Netlify Drop:** acesse [app.netlify.com/drop](https://app.netlify.com/drop) e arraste a pasta `dist/` inteira para a tela.
- **Vercel:** rode `npx vercel dist --prod` (ou suba a pasta `dist/`).
- **Cloudflare Pages:** crie um projeto com upload direto da pasta `dist/`.
- **GitHub Pages:** suba o conteúdo da pasta `dist/` para o branch `gh-pages` ou `/docs` de um repositório (se for enviar para alguém, lembre-se de usar repositório privado caso queira privacidade, ou use Netlify Drop com link direto!).
