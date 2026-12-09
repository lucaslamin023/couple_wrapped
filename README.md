# Chat Wrapped

Gerador estático de retrospectiva no estilo Wrapped a partir da conversa exportada do WhatsApp, fotos e músicas.

- **Zero dependências externas** (Node.js puro)
- **Privacidade local:** o arquivo `.txt` nunca vai para a pasta `dist/` e números longos são mascarados automaticamente
- **Editável:** revise ou personalize títulos, trechos, cartas e ordem das músicas em `preview-data.json` antes de gerar o site final

Veja o passo a passo completo em [GUIA.md](GUIA.md).

## Uso rápido

```bash
# 1. Coloque seu .txt em input/chat/, fotos em input/images/ e músicas em input/audio/
# 2. Analise e gere o preview-data.json editável
npm run analyze

# 3. Gere a pasta dist/ pronta para deploy
npm run build

# 4. Teste no computador e no celular pela rede Wi-Fi
npm run preview
```

## Créditos

Design system e componentes visuais baseados no estudo não oficial [spotify-wrapped-design-language](https://github.com/Dhaiwat10/spotify-wrapped-design-language).
