# Tem dose?

Site que mostra quais SAEs da cidade de São Paulo têm a 1ª dose da vacina da mpox (varíola dos macacos), do mais perto ao mais longe do CEP informado. A pessoa também pode escolher dias e horários para receber um aviso no aparelho.

Os dados vêm do [De Olho na Fila](https://deolhonafila.prefeitura.sp.gov.br/). Projeto independente, sem vínculo com a Prefeitura.

**Situação:** ainda não publicado. Testado só com dados simulados; falta conferir com os dados reais da Prefeitura e a entrega das notificações.

## Rodar no computador

Precisa do Node 22.

```
npm install
npm test
npm run dev
```

O `npm run dev` abre em http://localhost:3000 com dados simulados.

## Publicar

1. **Supabase:** rode `sql/001_avisos.sql` e depois `sql/002_relogio.sql`.
2. **Vercel:** importe o projeto e crie as variáveis abaixo.
3. Grave o endereço final em `tem_dose.config.site`. Sem isso, os avisos não são enviados.

| Variável | Valor |
| --- | --- |
| `SUPABASE_URL` | endereço do projeto no Supabase |
| `SUPABASE_KEY` | chave pública (publishable) |
| `SITE_URL` | endereço do site, sem barra no fim |
| `VAPID_PUBLICA` e `VAPID_PRIVADA` | par gerado com `npx web-push generate-vapid-keys` |

A chave VAPID privada e o segredo guardado em `tem_dose.config` nunca devem entrar no repositório.
