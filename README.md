# DivideAí 🏖️💸

App Android para dividir gastos de viagens, festas e rolês com a galera.

- **Eventos com código/link**: crie "Praia Ubatuba", mande o link ou o código de 6 letras e todo mundo acompanha e lança gastos.
- **Sem conta**: quem entra escolhe quem é na lista (ou se cadastra com nome + chave Pix).
- **Lançamento rápido**: valor → descrição (a categoria é adivinhada sozinha) → pronto. Todos vêm marcados; é só desmarcar quem não participou. "Salvar +1" para lançar vários seguidos.
- **Divisão flexível**: igual, por peso (casal = 2×) ou por valores exatos. Gasto individual = só quem pagou marcado.
- **Acertos inteligentes**: calcula o menor número de Pix entre as pessoas, gera **Pix copia e cola com o valor** (e QR code) e marca como pago.
- **Painel**: total, sua parte, gastos por categoria, quem pagou × consumiu, gastos por dia e curiosidades.
- **Funciona offline** para consulta (guarda a última versão) e tem modo "só neste celular" sem servidor.

## Como baixar

Cada push na branch `main` gera um APK novo em **Releases** (GitHub Actions):
`https://github.com/<dono>/<repo>/releases/latest/download/DivideAi.apk`

## Configurar o servidor (Supabase) — 5 minutos

1. Crie uma conta grátis em [supabase.com](https://supabase.com) e um projeto novo.
2. No projeto, abra **SQL Editor → New query**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Project Settings → API** (ou **Data API / API Keys**), copie:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **chave pública** (`anon` ou `sb_publishable_...`) — é segura para ir no app; as tabelas ficam fechadas e o acesso é só por funções que exigem o código do evento.
4. No GitHub do repositório: **Settings → Secrets and variables → Actions** e crie:
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
5. Rode a action **Build APK** de novo (aba Actions → Build APK → Run workflow).

Sem esses secrets o app funciona no modo "só neste celular". Também dá para colar URL e chave em ⚙ Configurações dentro do app.

### Secrets de assinatura

- `ANDROID_KEYSTORE_BASE64` e `ANDROID_KEYSTORE_PASSWORD`: chave fixa que assina os APKs, para que cada versão nova instale por cima da anterior. **Guarde uma cópia**: sem ela, uma versão nova exige desinstalar a antiga.

## Desenvolvimento

```bash
npm install
npm test           # testes da divisão e do Pix
npm run typecheck
npx expo start     # roda no Expo / emulador
```

Stack: Expo (React Native + TypeScript, Expo Router), Supabase (Postgres + funções RPC), GitHub Actions para gerar o APK.

```
src/app/            telas (Expo Router)
src/components/     UI, abas do evento, formulários
src/lib/split.ts    divisão de gastos e acerto de contas
src/lib/pix.ts      Pix copia e cola (BR Code)
src/lib/backend.ts  Supabase + modo local
supabase/schema.sql banco de dados
web/                página do link de convite (GitHub Pages)
```
