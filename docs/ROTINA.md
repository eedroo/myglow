# Rotina — organizador de rotinas (módulo exportável)

Funcionalidade escondida (recurso `rotina`, `HIDDEN` para todos) que vive dentro do MYGLOW só para ser testada com a
base que já existe (banco, login, deploy, temas, línguas). Foi construída para sair daqui num app próprio, como
aconteceu com o Foco no corpo (`docs/FOCO-NO-CORPO-SEPARACAO.md`). Não mexe no diário, no Glow, na jornada nem nos avisos.

## Como ligar

1. `/admin/users/<id>` → recurso **rotina** → ligar (excepção por pessoa). Para todos: `/admin/features`.
2. Entra-se pelo perfil (botão "Rotina") ou directamente em `/rotina`. Para quem não tem o recurso, `/rotina` dá 404
   e as actions respondem "não autorizado".

## O que faz

- **Listas** (nome, cor, ícone) com **tarefas repetidas**:
  - diárias, a cada N dias;
  - semanais em dias marcados, ou flexíveis ("uma vez na semana, no dia que der"), a cada N semanas;
  - mensais num dia do mês (31 = último dia nos meses curtos), ou flexíveis ("uma vez no mês"), a cada N meses;
  - parte do dia (manhã, tarde, noite, a qualquer hora), duração em minutos, notas, pausa;
  - **passos** (até 15, ex.: limpeza → sérum → hidratante → protetor), cada um com o seu check por ocorrência.
- **Agendar** uma flexível para um dia do seu período (semana ou mês, de hoje em diante): passa a aparecer nesse dia,
  na sua parte do dia, e conta no progresso desse dia; nos outros dias continua em "Esta semana"/"Este mês" com "para qui 3".
- **Constância** nas últimas 4 semanas, por lista (em "Minhas listas" e no topo da lista) e por tarefa.
- **Dia** (`/rotina`, `?d=AAAA-MM-DD`): cartões com o que falta hoje, na semana e no mês; as fixas do dia agrupadas em
  Manhã · Tarde · Noite · A qualquer hora; "Esta semana" e "Este mês" com as flexíveis; e, só no dia de hoje,
  "Ficou para trás" (semanais e mensais fixas dos últimos 6 dias, que ainda se podem marcar — as diárias recomeçam).
- **Semana** (`/rotina/semana`, `?s=domingo`): flexíveis da semana e os 7 dias, domingo a sábado.
- **Mês** (`/rotina/mes`, `?m=AAAA-MM`): calendário com o anel de cada dia, flexíveis do mês, datas do mês e semanas.
- **Listas** (`/rotina/listas`, `/rotina/listas/[id]`): criar, editar, apagar; tarefas por grupo; modelos
  Casa, Skincare, Roupa e Comida e mercado (nomes gravados na língua da pessoa).
- Estética do app Lembretes do iPhone, em claro e escuro, com navegação própria (Hoje · Semana · Mês · Listas).

## Decisões

- Um check por **ocorrência** (`RotinaCheck`, `@@id([taskId, occurrence])`): `occurrence` é o dia (fixas), o domingo
  da semana (semanal flexível) ou o dia 1 (mensal flexível). Só se grava uma ocorrência que a regra produz
  (`isValidOccurrence`). Desmarcar apaga o check. `doneOn` guarda o dia (no fuso da pessoa) em que foi feito.
- A repetição conta a partir de `startDate` (dia da criação; escolhido pela pessoa quando N > 1). Nas flexíveis,
  a semana/mês da âncora conta inteiro.
- Passos (`RotinaStep`, `RotinaStepCheck`): marcar todos marca a tarefa; desmarcar um desmarca a tarefa. Marcar a
  tarefa directamente continua possível (não mexe nos passos). Editar os passos mantém o histórico dos que ficam.
- Agendar (`RotinaPlan`, um por ocorrência flexível): só dias do período; tirar o dia devolve-a a "Esta semana"/"Este mês".
  Uma agendada para um dia que passou sem ser feita continua por fazer na semana (ainda há tempo).
- Constância (`src/lib/rotina/stats.ts`): conta só o que já não se pode fazer — dias passados, e o dia de hoje ou o
  período em curso apenas se já estão feitos. Nunca penaliza o que ainda está a tempo. Tarefas pausadas não contam.
- Passos, passos feitos e dias agendados ligam-se só à tarefa (cascata), sem relação nova no `User`.
- Pausar esconde a tarefa dos dias sem apagar o histórico. Apagar uma lista apaga as tarefas e os checks.
- Limites: 30 listas, 60 tarefas por lista, intervalo até 12.
- Datas sempre `DateISO` com `toDbDate`/`fromDbDate`; semanas de domingo a sábado com `src/lib/weeks.ts`.
- Entra na exportação de dados (`rotina` no JSON); apagar a conta apaga tudo (cascata no `User`).

## Inventário (o que levar para o app novo)

| Camada | Ficheiros |
|---|---|
| Lógica pura (com testes) | `src/lib/rotina/types.ts`, `recurrence.ts` (+ `.test.ts`), `plan.ts` (+ `.test.ts`), `validation.ts`, `templates.ts`, `format.ts`, `stats.ts` (+ `.test.ts`) |
| Servidor | `src/lib/rotina/server.ts` (leitura, `rotinaPage`, `hasRotina`), `src/actions/rotina.ts` |
| Rotas | `src/app/(rotina)/layout.tsx`, `src/app/(rotina)/rotina/{page,error}.tsx`, `semana/page.tsx`, `mes/page.tsx`, `listas/page.tsx`, `listas/[id]/page.tsx` |
| Componentes | `src/components/rotina/*` (15 componentes + `useRotinaLabels`) |
| CSS | `src/styles/components/rotina-{shell,checklist,cards,calendar,lists,sheet}.css` + os tokens `--rotina-*` de `src/styles/tokens.css` (claro e escuro) |
| Mensagens | namespace `rotina` em `messages/{pt-PT,pt-BR,en}.json` |
| Banco | enums `RotinaFrequency`, `RotinaDayPart`; modelos `RotinaList`, `RotinaTask`, `RotinaCheck`, `RotinaStep`, `RotinaStepCheck`, `RotinaPlan`; migrações `prisma/migrations/20270109120000_rotina` e `20270110120000_rotina_steps_plans` |

### Pontos de ligação no MYGLOW (o que tirar quando sair)

| Ficheiro | O que tem |
|---|---|
| `src/lib/entitlements/features.ts` (+ teste) | recurso `rotina` |
| `src/components/journey/JourneyPage.tsx` | botão "Rotina" no perfil (`RotinaDoor`) |
| `prisma/schema.prisma` | relações `rotinaLists`, `rotinaTasks`, `rotinaChecks` no `User` |
| `src/app/api/account/export/route.ts`, `src/lib/account/export.ts` | secção `rotina` da exportação |
| `src/styles/index.css` | os 6 `@import` do CSS `rotina-*` |
| `docs/COMPONENTS.md` | secção "Rotina" |

### Base partilhada que o módulo usa (copiar para o app novo)

`src/lib/dates.ts`, `src/lib/weeks.ts`, `src/lib/db.ts`, `src/auth.ts` (+ `auth.config.ts`, `middleware.ts`),
`src/i18n/*`, `src/lib/entitlements/*` (ou trocar `hasRotina` por "sempre"), `ThemeSync`, `RouteError`,
`lucide-react`, `next-intl`, `zod`, `luxon`, e as classes globais `mg-visually-hidden` e `mg-btn`.

## Ideias para a seguir (não feitas)

- Lembretes push por parte do dia (manhã/tarde/noite), com a mesma infraestrutura de avisos.
- Arrastar para ordenar; adiar uma ocorrência fixa para outro dia.
- Sequências (semanas seguidas cumpridas) e um gráfico da constância ao longo dos meses.
