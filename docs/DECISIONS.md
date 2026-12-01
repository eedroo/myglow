# MYGLOW — Decisões de arquitectura

Diário mágico + planner + grimório astrológico. PWA, PT-PT, PT-BR e EN (cada uma escrita de forma nativa), tema claro/escuro/sistema.

## Stack
- Next.js 14 App Router + TypeScript, Prisma + Neon (Postgres), Auth.js v5 (Credentials, JWT), Zod, Vercel
- CSS próprio com CSS variables + classes de componente (sem Tailwind, sem shadcn)
- next-intl (sem prefixo de locale no URL, locale via cookie + preferência do user; `PT_PT`, `PT_BR`, `EN`)
- next-themes (`data-theme`, opções LIGHT / DARK / SYSTEM, claro por defeito)
- astronomy-engine (lua, signos, mapa astral — cálculo local, sem API)
- Luxon (fusos horários históricos para hora de nascimento)
- Open-Meteo Geocoding (autocomplete do local de nascimento, devolve lat/lng + fuso IANA, sem chave)
- Inngest (jobs IA e notificações), OpenAI Structured Outputs + Zod, Web Push (VAPID)
- Vitest + Playwright

## Regras
- CSS: mapear componentes primeiro → cada componente tem classes em `src/styles/components/*.css` com prefixo `mg-`. Inline style só para ajuste pontual de uma instância reutilizada.
- Tokens de cor/espaço/raio/sombra só em `tokens.css` (claro e escuro).
- Server Components para páginas e leitura de dados (Prisma só corre no servidor). `'use client'` apenas em componentes interactivos.
- Datas do diário são datas de calendário (`@db.Date`) no fuso do user; timestamps em UTC.
- Peso em gramas inteiras. Escalas de humor 1–5 (acordar e humor).
- Enums fixos em código: ProjectArea, MoonPhase, ZodiacSign, XpSource, PeriodKind.
- Commits: um commit único por fase, no fim, com testes, `tsc` e build a passar (ex.: `feat(fase-4): …`). Alterações cirúrgicas, nunca reescrever ficheiros inteiros.
- Esta lista vive no projecto Claude (fonte de verdade) e é copiada para `docs/DECISIONS.md` no repo; cada prompt de fase termina a actualizar essa cópia.

## Regras de domínio
- Semana começa ao **domingo**. Pertence ao mês (e ano) em que cai o domingo. Numerada dentro do mês ("Semana 1 · Maio").
- Data + local de nascimento obrigatórios; hora opcional ("não sei a hora") → `birthTimeKnown=false`, cálculo às 12:00 local, mapa sem ascendente nem casas. `birthUtc` com fuso histórico.
- Lua do dia: snapshot ao meio-dia local gravado no DailyEntry. Fase principal (nova, quartos, cheia) só no dia em que o instante exacto acontece; restantes dias = fase intermédia pelo ângulo. Ingresso de signo durante o dia mostrado com hora.
- Mapa natal: casas por signo inteiro (whole sign), `houseSystem` no JSON para outros sistemas no futuro. Calculado no onboarding + backfill ao abrir o dia.
- Diário: hoje e passado editáveis (transcrever o papel); futuro não existe no diário (fica no planner semanal). Gravação automática (checks imediatos, texto com debounce 800 ms, fila + retry offline).
- Semana: editável no passado, presente e futuro (planear à frente, até 52 semanas). Título por defeito "Semana {n} · {mês}", editável. Registo criado só na primeira gravação.
- Peso: introduzido em kg (aceita vírgula ou ponto), gravado em gramas. Mostra diferença para a semana anterior. Libras ficam para depois.
- Progresso do dia (base da gamificação): Manhã completa = intenção + banimento matinal feito + ritual matinal + "como acordei"; Corpo completo = 3/3 checks; Noite completa = banimento nocturno feito + ritual nocturno + gratidão + humor + reflexão final. Sono (meta cumprida ou não) e resumo não contam — não se penaliza dormir mal. Nível do dia: vazio / parcial / completo.
- Mês (Fase 3): vista de navegação — calendário com fase da lua e progresso por dia, semanas do mês, eventos lunares. O planner mensal é acrescentado na Fase 4.
- Mês e ano (Fase 4): planners editáveis no passado e no futuro (mês até +12 meses, ano até +1). Intenção e reflexão em `Month`/`Year`; metas por projecto em `ProjectIntention` (`MONTH` com o dia 1, `YEAR` com 1 de janeiro); texto vazio apaga a meta. O `/month` passa a planner (mantém calendário e semanas).
- Céu do grimório: fases, eclipses, ingressos do Sol, equinócios/solstícios, sabbats e estações/retrógrados de Mercúrio, Vénus e Marte calculados localmente (astronomy-engine) e guardados em cache (`unstable_cache`, sem expiração — o céu não muda).
- Sabbats astronómicos (Sol a 315/0/45/90/135/180/225/270°), com o nome pelo hemisfério do utilizador (`User.hemisphere`, adivinhado pelo fuso no 1.º onboarding e editável nas definições): no Sul usa-se o nome da longitude +180° (ex.: Samhain no início de maio).
- Estatísticas de período: streak = dias seguidos com nível ≥ parcial, limitado ao período; se hoje ainda está vazio, a sequência conta até ontem. Dias futuros não contam para hábitos nem médias.
- Glow (Fase 5): os pontos chamam-se **Glow** na UI (no código continua `xp`). Pontos e janelas, em hora local do utilizador (`[abre, fecha)`):
  - Dia (`D`, janela `[D, D+2)` — conta até às 23:59 do dia seguinte): manhã 10, corpo 10, noite 15, dia completo 15 (máx. 50/dia).
  - Semana (`S` = domingo): plano 20 (intenção + ≥ 2 projectos) em `[S−3, S+3)`; reflexão 30 (≥ 20 caracteres) em `[S+5, S+8)`.
  - Mês (`M1` = dia 1): plano 40 (intenção + ≥ 2 metas) em `[M1−7, M1+7)`; reflexão 50 (≥ 20 caracteres) em `[último dia−6, dia 2 do mês seguinte)`.
  - Ano (`A`): plano 100 (palavra + intenção + ≥ 2 metas) em `[1 dez de A−1, 1 fev de A)`; reflexão 150 (≥ 20 caracteres) em `[15 dez de A, 8 jan de A+1)`.
- Streak mágico = dias consecutivos com ≥ 1 evento `DAY_*` no ledger (dias que contaram dentro da janela); bónus de 7 em 7 dias (+25) e marcos 30 (+100), 100 (+300) e 365 (+1000); se dois marcos coincidem, fica o maior. Diferente do streak das estatísticas (qualquer dia preenchido).
- 7 níveis: Semente, Broto, Chama, Lua, Estrela, Sol, Constelação, com limiares 0 / 300 / 1000 / 2500 / 5000 / 9000 / 15000 Glow. O diálogo de subida aparece uma vez (`User.levelSeen`), também se a subida aconteceu noutro dispositivo.
- Sem retroactivos: dias e períodos anteriores ao lançamento não dão Glow (só contam janelas abertas). Sem punições: desmarcar não retira Glow; streak quebrado não gera mensagens negativas.
- Uma falha no cálculo do Glow nunca bloqueia a gravação do diário/planners (é registada e a gravação segue).
- Gamificação: ledger `XpEvent` com unique `(userId, source, periodStart)` → idempotente. XP não é retirado ao desmarcar. Um dia só gera XP se as secções forem concluídas até 24 h depois do fim desse dia (até às 23:59 do dia seguinte, no fuso do user); edições posteriores continuam permitidas mas não dão nem retiram pontos. Nível derivado do total com limiares em código. Separado da futura trilha de conhecimento.
- Conteúdo IA: partilhado por signo (`SignContent`) + camada personalizada (`UserAiContent`), gerado por job e em cache — nunca ao abrir a página.
- IA (Fase 6): **a app calcula, a IA interpreta.** Posições, fases, aspectos, eventos e datas são calculados em código e enviados como factos; a resposta é validada com Zod e contra os factos (datas no período, rituais só em datas de eventos fornecidos, trânsitos só com rótulos existentes, Lua/Sol só nos signos dos factos). Resposta inválida → 1 retry com a razão; se falhar de novo não se grava.
- Horóscopo partilhado pelo **signo solar natal** (factos em UTC, sem horas nem sabbats, válidos para qualquer fuso e hemisfério); leitura pessoal pelos trânsitos ao mapa natal (aspectos calculados ao meio-dia local, casas por signo inteiro).
- Dados enviados à IA: factos astrológicos, signo/mapa natal (resumo: Sol, Lua, Ascendente), locale e pronomes. As leituras dependem só do céu e do mapa natal: as intenções e metas **não** são enviadas (decisão pós-F6; `User.aiUseIntentions` fica sem uso, reservado para uma futura área de insights que cruze leitura e intenção). **Nunca** se envia nome, email, reflexões, gratidão, resumos, humor, peso, banimentos escritos pelo utilizador nem notas dos dias (garantido por `src/lib/ai/privacy.test.ts`).
- Pré-geração (Inngest, 03:xx locais) só para utilizadores activos nos últimos 7 dias (`User.lastActiveAt`, actualizado no máximo 1×/hora); os restantes recebem conteúdo a pedido ao abrir a página. Nunca se gera nem se chama a OpenAI num request de página.
- Sem conteúdo retroactivo: períodos passados sem conteúdo ficam sem leitura; só se pede o período actual ou o seguinte.
- Rituais seguros e simples: nada ingerido (ervas, óleos, substâncias), velas sempre vigiadas e longe de inflamáveis, nada com dor, sangue ou risco, materiais comuns e baratos, respeito por tradições sem apropriar práticas fechadas. Adicionar um ritual à semana não dá Glow.
- Pronomes (`User.pronouns`: FEMININE, MASCULINE, NEUTRAL; por defeito NEUTRAL), escolhidos nas definições: o texto pessoal da IA concorda com eles (NEUTRAL = linguagem neutra, sem marcas de género); o conteúdo partilhado por signo é sempre neutro. Os pronomes são o único dado de perfil, além do mapa natal e do locale, que vai para a IA. Mudar de pronomes regenera as leituras pessoais actuais.
- Nomes sempre na língua do utilizador: os factos levam nomes localizados (a partir das mensagens) e a resposta é rejeitada se tiver identificadores internos (`MERCURY_TRINE_NATAL_SUN`, `SCORPIO`) ou, em português, nomes/expressões em inglês.
- Grimório (Fase 8): conteúdo em `content/grimoire` (JSON por curso e língua, validado com Zod); acrescentar um curso = ficheiros + linha no `index.json`, sem código. Conteúdo partilhado por todos (não gerado por IA).
- Cursos 1–3 obrigatórios em sequência; depois escolha livre entre os restantes. O desbloqueio não depende do nível de Glow.
- No máximo 3 lições novas por dia (no fuso do utilizador); rever lições já feitas é ilimitado e não conta.
- Revisão espaçada Leitner (1/3/7/21/60 dias): certo sobe de caixa, errado volta à primeira; até 2 revisões no início de cada lição.
- Quiz final de 5 perguntas, aprova com 4/5, pode repetir-se. Curso concluído = emblema no perfil + 100 Glow uma única vez (`COURSE_COMPLETE` com `refId` = curso). As lições em si não dão Glow.
- Conteúdo em PT-BR primeiro: PT-PT lê o PT-BR; EN vê "coming soon" com a opção de ler em português.
- Navegação: Hoje · Semana · Mês · Ano · Grimório; o perfil abre pelo avatar (iniciais no anel de nível) e as definições estão dentro do perfil.
- Novidades: cursos novos e lançamentos aparecem uma vez num pop-up "Novidades MYGLOW" (lista simples), só para quem já usava a app antes da data de lançamento.
- Modelos configurados por env: `OPENAI_MODEL_DAILY` (DAY_* e WEEK_*) e `OPENAI_MODEL_RICH` (MONTH_*, rituais); o modelo e `promptVersion` ficam gravados com cada conteúdo.
- Notificações idempotentes via `NotificationLog` unique `(userId, kind, periodKey)`. iOS só com a app instalada no ecrã inicial (16.4+).
- **Avisos diários só três:** manhã (com o título da leitura do dia, quando está pronta), corpo e noite, e cada um só se essa parte do dia ainda está por fazer. Sem avisos do Grimório nem lembrete de pesagem. Os da semana e do mês mantêm-se.
- **Títulos da leitura do dia sem repetição:** a IA recebe os títulos dos 7 dias anteriores e um título parecido (mesmas 3 primeiras palavras ou metade das palavras em comum) é recusado e pedido de novo.
- Lembretes (Fase 7) só quando há algo por fazer (mesmos critérios do Glow, com a janela aberta ou não); no máximo manhã, corpo e noite por dia + início/fim de semana e de mês.
- Convite antes do lembrete: quando a leitura IA do dia/semana/mês já existe, o aviso da manhã, do domingo e do dia 1 usa o título da leitura ("a sua mensagem do dia está pronta"). Depois, só se o convite não foi seguido, uma **última chamada** à noite no último dia da janela do Glow: terça (plano da semana), domingo (reflexão da semana anterior), dia 7 (plano do mês), dia 1 (reflexão do mês anterior). Desligável em "Última chamada".
- Avaliação em slots de 15 min (horários só em múltiplos de 15 min); semana e mês desfasados +15/+30 min da hora da manhã/noite para nunca chegarem dois avisos no mesmo instante.
- Caixa de avisos na app (sino) como fallback: todos os avisos ficam lá, com ou sem push (ex.: iPhone sem a app instalada).
- A permissão de notificações só é pedida depois de um gesto num cartão explicativo ("Activar"), nunca ao carregar a página.
- iPhone/iPad: push só com a app instalada; mostra-se um guia de instalação em 3 passos.
- Subscrições que respondem 404/410 são apagadas; outros erros ficam registados.

## Conta e privacidade (Fase 9)
- Emails transaccionais via Resend: 6 templates (confirmação, recuperação, confirmar email novo, aviso ao email antigo, palavra-passe alterada, conta apagada) nas 3 línguas.
- Tokens de email guardados só como hash SHA-256, de uso único: confirmação 24 h, recuperação e alteração de email 1 h.
- `sessionVersion` invalida os JWT (verificada a cada 5 min): reset/alteração de palavra-passe, alteração de email e "terminar sessão em todos os dispositivos".
- A confirmação de email não bloqueia o uso (só um aviso no topo, escondível 3 dias).
- Exportação de dados em JSON `myglow-export-v1`.
- Apagar a conta = remoção imediata em cascata.
- Consentimento explícito para dados de bem-estar (humor, sono, peso), retirável; sem ele esses campos ficam desactivados e o progresso e as estatísticas ignoram-nos.
- Idade mínima 16 anos.
- Versões dos Termos e da Política de Privacidade com re-aceitação quando mudam.
- Textos legais são rascunho até revisão jurídica. Responsável pelos dados: Onda (não "Onda Digital").
- Domínio: `myglow.onda.work` (app e remetente `ola@myglow.onda.work`); respostas para uma caixa em `onda.work`. Mudar de domínio mais tarde obriga a reinstalar a app e a reactivar notificações.

## Beta (Fase 10)
- Beta controlado por `BETA`: selo "beta" junto ao logo e aviso discreto no registo, junto aos termos.
- Registo opcional por código de convite (`BETA_INVITE_CODES`, vazio = aberto; `/register?convite=` pré-preenche).
- Feedback na app: gravado (`Feedback`) e enviado por email para `FEEDBACK_EMAIL`, com resposta directa ao utilizador.
- Fluxo: registo → nascimento → apresentação (4 ecrãs) → hoje, com cartão de primeiros passos calculado a partir dos dados reais.
- Landing pública em `/` (sem sessão), com pré-visualizações da app em markup estático.
- Testes: a partir da Fase 10 só Vitest + lista de verificação manual; sem novos testes Playwright (os existentes ficam no repositório, fora da verificação das fases).

## Onboarding guiado (Fase 11)
- O guia interactivo substitui a apresentação de slides: 13 passos, máquina de estados pura (`src/lib/tour/`), alvos marcados por `data-tour`, avança com as acções reais da pessoa, pausável e retomável entre dispositivos (estado gravado no utilizador).
- **Onboarding guiado só no Hoje:** 6 passos (abertura, Manhã, Corpo, Noite, Glow no avatar e a jornada). Já não leva à Semana nem ao Grimório; quem estava num passo retirado fica com o guia concluído.
- Termina ao abrir a primeira lição do Grimório (sem balões dentro da lição). É para todos os utilizadores.

## Premium e operação (Fase 12)
- Plano `FREE`/`PREMIUM` lido do servidor por pedido (nunca no JWT), com origem (`MANUAL`, `GIFT`, `PAID` mais tarde) e data de fim opcional. Sem pagamentos por agora.
- Funcionalidades premium com interruptor global (`HIDDEN`/`PREMIUM`/`ALL`, sem novo deploy) e excepções por pessoa; a verificação que conta é sempre no servidor (`requireFeature`).
- Administração em `/admin` só para `ADMIN_EMAILS` (os outros recebem 404), sem acesso ao conteúdo do diário.
- Actividade diária em `UserActiveDay` (um registo por dia no fuso da pessoa) para DAU/WAU/MAU e retenção; métricas calculadas a pedido a partir da base de dados.
- Sentry na região UE, sem dados pessoais (só o id interno) nem Session Replay.
- Vercel Analytics (sem cookies) só nas páginas públicas.
- Cópia diária encriptada no GitHub (30 dias) e teste de reposição mensal; procedimentos em `docs/RUNBOOK.md`.

## Retrospectiva (Fase 13)
- Retrospectiva semanal e mensal em slides, sem IA e grátis.
- Abre sozinha na primeira visita: semanal de domingo a quarta, mensal do dia 1 ao 5. Se as duas coincidirem, só a mensal.
- Mínimo de 2 dias registados.
- Slides sem dados são omitidos; comparações só quando sobem; bem-estar só com consentimento.
- O último slide liga ao Guia (cadeado para quem não é premium) e à reflexão se a janela de Glow estiver aberta.
- `RecapView` guarda vista e concluída.

## Guia (Fase 14)
- **Acesso:** Guia premium, com consentimento próprio (versão em env), desligado por defeito.
- **Dados enviados:** textos do período limpos de contactos e cortados, mais números; bem-estar só como médias e com consentimento. Nunca nome, email, peso, nascimento nem notas de acordar.
- **Geração:**
  - semanal ao domingo de madrugada e mensal no dia 1, no fuso da pessoa, ou a pedido;
  - mínimo de 3 dias com texto;
  - 1 regeneração por período;
  - validação contra o input.
- **Modo apoio:** com sinais de sofrimento sério, sem chamada à IA ou descartando a resposta.
- **Feedback e admin:** feedback 👍/👎; o admin só vê contagens.
- **Nome:** só em `messages` (`guide.name`).

## Amigos (Fase 15)
- Amigos só mútuos, por link pessoal, código de 8 caracteres ou @ escolhido pela pessoa; sem pesquisa por email.
- Perfil de amigo com lista fechada de campos (`FriendProfile`: nome, @, iniciais, nível, anel, sequência actual e melhor, emblemas, cursos concluídos e o actual, Sol/Lua/Asc, amigos desde, cores da esfera); Sol/Lua/Asc opcional e desligado por defeito.
- Recusar e remover são silenciosos; bloqueio apaga amizade e pedidos.
- Limites: 100 amigos, 30 pendentes, 20 pedidos por dia; pedidos expiram em 30 dias; 7 dias antes de reenviar.
- Link de amigo conta como convite no beta.
- Avatares: esfera de luz com as cores do Sol (centro), da Lua (meio) e do Ascendente (borda), dentro do anel do nível; sem fotografias. Os amigos só vêem as cores se a pessoa partilha o Sol, a Lua e o Ascendente (as cores revelam os signos); senão, esfera neutra dourada com as iniciais. A página pública do convite usa sempre a neutra.

## Foco no corpo (Fase 16)
- **Acesso:** Foco no corpo premium (`body-pro`), em grupo de rotas próprio (`/body`) com navegação própria. Entra-se pelo título do `BodyFocusBar` no Hoje, cujos checks não mudam.
- **Biblioteca:** free-exercise-db (Unlicense) importada para a DB, com imagens no Vercel Blob e nomes traduzidos e revistos.
- **Estrutura:** Programa → Treino → Item. As séries ficam em `SessionSet`, ligadas ao exercício (histórico por data).
- **Sessão:** uma activa de cada vez; tempos sempre a partir de timestamps; descanso por item, depois por exercício, depois pela preferência.
- **Aviso de fim de descanso:** push só com a app em segundo plano.
- **Diário:** terminar a sessão marca os checks do diário (nunca desmarca).

## Corpo II (Fase 17)
- **Peso diário** (premium, com consentimento de bem-estar):
  - 1 registo por dia;
  - média semanal (domingo a sábado) é o número principal;
  - tendência de 7 dias;
  - objectivo ganhar / manter / perder com ritmos fixos e linguagem neutra;
  - a Semana e a retrospectiva usam a média para `body-pro`.
- **Recordes:** peso, e1RM (Epley, até 12 reps) e reps por peso, gravados na série e recalculados ao editar.
- **Comparação** com a sessão anterior por exercício.
- **Mapa muscular** com recuperação: menos de 48 h, 48 a 72 h, mais de 72 h.
- **Guia:** lê o corpo só com autorização própria (`guideIncludeBody`) e nunca sugere dietas ou suplementos.

## Modo guiado (Fase 18)
- **Leitor único:** Modo guiado com `SlidePlayer` genérico, partilhado com a retrospectiva.
- **Fluxos:** 3 no diário (manhã, corpo, noite) e 2 por período (planear, fechar).
- **Gravação:** cada passo grava com os hooks existentes; a vista normal continua igual.
- **Sugestão do fluxo:** pela hora (diário, a partir dos horários das notificações) e pelas janelas de Glow (períodos).
- **Notificações** abrem o fluxo guiado.
- **Nomes:** "Guia" é só a leitura da IA sobre a semana ou o mês; o modo de um passo por ecrã chama-se "passo a passo" (Manhã, Corpo e Noite passo a passo).
- **Abrir sozinho:** na primeira abertura do dia abre a Manhã passo a passo (se estiver por fazer); a partir da hora do aviso da noite, a Noite. O Corpo nunca abre sozinho. Uma vez por fluxo e dia; ligado por defeito, desligável nas definições.
- **Hoje em três partes:** Manhã, Corpo e Noite recolhidas; tocar abre por baixo, na mesma página. A leitura do dia fica dentro da Manhã ou, se a pessoa a deixou para a noite, dentro da Noite.
- **Do Guia ao plano:** a leitura do Guia termina com o botão para planear a semana ou o mês seguinte.
- **Intenção por lua (mês):** no plano do mês, depois da intenção e antes das metas por área, uma intenção para cada fase (Nova: começar; Crescente: fazer crescer; Cheia: celebrar; Minguante: soltar), com as datas e o signo de cada fase, a área com que a energia combina e os rituais dessa fase. Também na página do Mês. Metas por área com até 1000 caracteres.
- **Abrir sozinho:** opção nas definições, desligada por defeito.
- **Disponibilidade:** `isSectionAvailable` decide que passos aparecem (consentimento, premium e, na Fase 19, desbloqueio).
- **Corpo:** a barra do mundo do corpo tem 4 itens (Treinos · Sessões · Dia · Corpo); os exercícios abrem-se a partir de Treinos.
- **Leituras só pessoais:** a leitura do signo saiu (o mês deixou de ter `MONTH_ENERGY`; o cron mensal por signo foi retirado). Ficam a leitura pessoal, os rituais e as sugestões do céu por data e fase da lua.
- **Planear com leitura:** semana, mês e ano começam por "Antes de planear" (leitura pessoal, datas e fases da lua com o que convidam a fazer, rituais); a intenção e cada área mostram a inspiração que daí vem (focos da leitura, rituais da área, momentos do céu).
- **Leitura do dia: agora ou à noite:** todos os dias, antes de a leitura aparecer, pergunta-se se a pessoa a quer já ou no fecho do dia (`DailyEntry.readingChoice`, `NOW`/`NIGHT`). À noite: em Hoje fica à espera até às 18h (com "Ver já") e o modo guiado da noite começa por ela. Dias passados mostram sempre a leitura.

## Jornada da metodologia (Fase 19)
- **Etapas:** a metodologia abre em 5 etapas: 1. Abrir e fechar o dia (intenção, gratidão, humor); 2. Soltar (banimento da manhã e da noite); 3. Rituais (ritual matinal e nocturno, sono, como acordei, intenções por área na Semana); 4. Corpo (os 3 checks; e a entrada no Foco no corpo para premium); 5. Reflexão (reflexão final e resumo). Cada etapa abre com 3 dias de prática da anterior (não precisam de ser seguidos), sobe uma etapa de cada vez e tem a sua mini-lição em slides. A leitura do dia está sempre disponível. Lógica única em `src/lib/journey/`.
- **O que fica bloqueado:** escondido, nunca apagado nem alterado.
- **Progresso e Glow relativos** às secções desbloqueadas; uma parte do dia sem nenhum campo disponível é não aplicável (não conta para o nível nem dá Glow). Notificações, retrospectiva, modo guiado, onboarding guiado e Guia ignoram o que está bloqueado.
- **Planners:** a Semana está aberta desde o início (intenção, peso, notas e reflexão); as áreas da Semana abrem na etapa 3; Mês e Ano abrem com a primeira reflexão da semana ou na etapa 3, o que vier primeiro.
- **Utilizadores actuais:** mapeados pelo histórico na migração `journey` (uma etapa abre se alguma vez usaram um campo dela), sem perder nada e sem mini-lições antigas.
- **Anúncio v2:** publicado pelo admin em `/admin`; slides de novidades uma vez a quem foi mapeado, aviso na caixa e push para todos os utilizadores existentes, sem email.
- **Desbloquear tudo:** disponível em `/journey` e nas definições → Diário.
- **`FirstStepsCard`** substituído pelo `JourneyCard`.

## Grimório Oculto
- **Acesso:** recurso `oculto`, escondido para todos (incluindo premium); o admin liberta pessoa a pessoa (excepção por utilizador). Para os outros não existe: sem porta no Grimório e `/oculto` dá 404.
- **Conteúdo:** "Treino do Caos", 24 semanas em 6 fases baseadas nos métodos de Peter J. Carroll (Liber Null & Psychonaut), escrito por nós (não é transcrição dos livros), em `content/oculto`. **Excepção à regra das 3 línguas:** o conteúdo do treino é só pt-BR; a interface (`messages/*.json`, namespace `oculto`) existe nas 3 línguas.
- **Semana:** 5 sessões (uma por dia, por ordem, nos dias que a pessoa quiser), revisão e descanso. Sessão passo a passo: preparação, exercício principal com timer, observação, diário do treino.
- **Timer:** a esfera de luz da própria pessoa; conta pelo relógio (instante do fim), mantém o ecrã aceso e toca um sino no fim.
- **Avaliação automática** pelo diário do treino (`evaluateWeek`): pelo menos 4 sessões, a melhor a 80 % do tempo alvo, 4 registos com texto e concentração que não fique baixa sem melhorar. Senão, repete a semana (nova tentativa, os registos ficam).
- **Segurança:** sem hiperventilação, retenção forçada, privação de sono ou substâncias.
- **No Hoje:** só para quem tem o recurso, a sessão do dia aparece dentro da Manhã.
- **Fase II (semanas 5 a 8):** som, objecto, visualização e sonhos. Na semana dos sonhos (`dreamJournal`), o sonho escreve-se uma vez (Manhã do Hoje ou diário do treino) e aparece nos dois (`OcultoDream`, um por dia); conta como registo do diário na avaliação.
- **Fase III (semanas 9 a 12):** gnose inibitória, gnose excitatória (só ritmo e movimento moderados, sem hiperventilação), divinação e sigilos. Com `operationsJournal`, o diário separa experiência (o que aconteceu), interpretação (o que se acha que significa) e evidência (o que se verifica); qualquer um conta como registo. A intenção do sigilo nunca é gravada: o ajudante só reduz as letras no ecrã.
- **Fase IV (semanas 13 a 16):** o Duplo, transmogrificação, crença aleatória e Alfabeto do Desejo. A crença da semana 15 é sorteada no servidor (`OcultoProgress.belief`, uma vez por semana e tentativa; limpa ao mudar de semana ou repetir). O Alfabeto do Desejo (`OcultoGlyph`: nome, significado, traços desenhados) fica guardado para as fases seguintes, até 40 símbolos, e entra na exportação; o reiniciar do admin também o apaga.
- **Fase V (semanas 17 a 20):** aetherics (energia como modelo), transubstanciação (só água, com dia de controlo e teste às cegas), Chaosphere e aeonics. O paradigma pessoal (`OcultoParadigm`, um por pessoa: nome, premissas, símbolos do Alfabeto do Desejo, práticas, limites) abre na semana com `paradigm`, fica guardado para a Fase VI, entra na exportação e no reiniciar do admin.
- **Reiniciar:** o admin pode apagar todo o progresso de uma pessoa (sessões, avaliações, sonhos) na ficha do utilizador; volta à semana 1.

## Ícones
- 3D dourados (PNG gerados à mão) para destaque; glifos planos para fases/signos; lucide para UI de linha.
- Componente `MagicIcon` + registo `src/lib/icons.ts` com `ready` e fallback lucide. Inventário em `myglow/icones.md`.

## Planners
- Diário: lua/signo, data, intenção, Manhã (banimento nome+check, ritual, sono), como acordei (1–5 + nota), Foco no corpo (alongamento, treino, água), Noite (banimento nome+check, ritual), gratidão, humor (1–5), reflexão final, resumo do dia.
- Semanal: título, intenção da semana, 7 dias (texto), peso, intenções por projecto (Magic, Pessoal, Lazer, Profissional, Estudos), reflexão.
- Mensal: intenção, metas por projecto, luas nova/cheia (calculadas), rituais sugeridos (IA), resumo automático (dias feitos, streak, humor médio, peso), reflexão.
- Anual: palavra do ano, intenção, metas por projecto, grelha 12 meses com progresso, reflexão.

## Fases
1. Setup, schema completo, design system + mapa de componentes, tema, i18n, auth, onboarding natal, shell PWA
2. Página diária (vertical slice) + lua/signo do dia + cálculo do mapa natal
3. Planner semanal + navegação semana/mês
4. Planner mensal e anual
5. Gamificação (XP, níveis, streaks)
6. IA (horóscopo, energias dia/semana/mês, rituais)
7. Notificações push + preferências

## Ritmo da semana e do mês (pedido do utilizador, pós-v2)
- **Domingo e dia 1:** primeiro o passo a passo da manhã; no fim dele, a retrospectiva do período que passou (`recapAfterMorning`, só se puder mostrar-se e estiver por ver ou com a reflexão por escrever). No dia 1 que calha a um domingo, só a do mês. Com a abertura automática ligada e a manhã por fazer, a manhã abre antes da retrospectiva.
- **Reflexão no fim da retrospectiva:** a caixa da reflexão fica no último slide enquanto a janela do Glow estiver aberta (as janelas não mudam: semana sexta a domingo, mês último dia −6 até ao dia 1). Depois, "Planejar" o período seguinte no passo a passo ou, já planeado, "Abrir a semana/o mês"; o mesmo reforço no fim do Guia.
- **Avisos:** domingo e dia 1, `WEEK_START`/`MONTH_START` saem à hora da manhã e substituem o aviso da manhã (abrem a manhã passo a passo se estiver por fazer; senão a retrospectiva ou o plano); o do mês leva o da semana. A reflexão deixa de ter aviso ao sábado e no último dia do mês (`WEEK_END`/`MONTH_END` já não saem; os interruptores "fim" passam a controlar só a última chamada). Novos: `WEEK_PLAN_OPEN` (quinta, 15 min depois da noite) e `MONTH_PLAN_OPEN` (7 dias antes do dia 1, 30 min depois da noite), quando abre a janela do plano do período seguinte e ele ainda não está feito; abrem o passo a passo do plano.
- **Madrugada:** da meia-noite até às 05:59 (ou até à hora do aviso da manhã, se for mais cedo) o passo a passo ainda conta como a noite do dia anterior: abre sozinho e sugere-se a Noite de ontem, se ficou por fazer (a janela do Glow do dia anterior continua aberta); a Manhã do dia novo só abre e só se sugere depois disso. O botão da Manhã na secção continua disponível a qualquer hora.
- **Semana dia a dia (pedido do utilizador):** as intenções por área da Semana ficam guardadas e escondidas (`HIDDEN_SECTIONS` em `src/lib/guided/sections.ts`; os textos já gravados ficam e voltam se se tirar daí). A intenção da semana passa a ser o brainstorm (até 3000 caracteres), com as metas por área do mês e as notas da leitura como inspiração; o plano passo a passo segue com a intenção de cada dia (domingo a sábado, nas notas dos dias do planner), com sugestões pela lua do dia (signo e fase), pelos momentos do céu, pela intenção da lua escrita no plano do mês para a fase que cai nesse dia e pelos rituais do dia. As áreas continuam no Mês e no Ano.
- **Glow do plano da semana (20):** passa a ser intenção da semana + intenção de pelo menos 3 dias (`WEEK_PLAN_MIN_DAYS`, `weekPlanMet`); vale também para os avisos e para o "Abrir a semana". Mês e ano sem mudanças (intenção + ≥ 2 áreas).
- **Nome:** o campo continua a chamar-se "Intenção da semana" (o texto de ajuda pede o brainstorm por área).
- **Metas com IA (adiado):** quebrar as metas do mês em passos semanais com IA fica para depois; quando vier, é só para premium (com o Guia autorizado).
- **Treino (pedido do utilizador):** o exercício em foco (borda acesa) é o último com série registada; cumpridas as séries do alvo, o foco passa logo ao exercício seguinte por fazer, mesmo durante o descanso (`focusExercise`). A comparação com a anterior é um cartão 2×2 (séries, reps, volume, kg por rep; ▲ verde quando sobe, o resto neutro) na página do exercício e em cada exercício da sessão (contra a última vez). As séries aparecem em linhas com a hora e os números grandes com a unidade pequena; no histórico, da mais recente para a mais antiga. Na página do exercício, só uma linha curta debaixo do nome; o resto em "Detalhes e ações". "Voltar" regressa à página anterior. O gráfico do peso liga as pesagens (sem a média de 7 dias).
- **Backups (pedido do utilizador):** o backup diário e o teste de reposição mensal deixam de correr sozinhos (os segredos não foram configurados e cada falha mandava e-mail). Os dois workflows ficam só para correr à mão; para voltar a agendar, repor o `schedule` e configurar `BACKUP_DATABASE_URL`, `BACKUP_PASSPHRASE` e `RESTORE_TEST_DATABASE_URL`.
- **Pedido de premium (pedido do utilizador):** o guia de boas-vindas ganha um passo, depois do Glow, a dizer que o Guia (IA) é premium, com "Pedir o premium" (`PremiumRequest`, um por pessoa; quem já é premium salta o passo). Cada pedido avisa os admins (`ADMIN_EMAILS`) na caixa de avisos e por push e aparece em `/admin/premium`. Aceitar dá o premium manual sem data de fim e avisa a pessoa; recusar só fecha o pedido (a pessoa pode voltar a pedir).
- **Foco no corpo e peso fora do MYGLOW (pedido do utilizador):** os treinos, sessões, exercícios, peso diário e meta passaram para um app próprio; no MYGLOW o Corpo volta a ser só os 3 checks (água, treino, alongamento). Sai também a pergunta do peso (Semana, plano da semana, manhã passo a passo) e o peso deixa de aparecer nas estatísticas, na retrospectiva e no Guia. Sai o recurso `body-pro` e o build já não carrega a biblioteca de exercícios. As tabelas do corpo e o `Week.weightGrams` ficam no banco sem uso (e na exportação de dados) até serem apagados com backup.
- **Consentimento de bem-estar sem peso:** os textos do consentimento e das definições passam a falar só de humor e sono; "apagar também os dados" continua a falar de peso porque apaga os pesos semanais antigos que ficaram no banco.
- **Tabelas do corpo e do peso apagadas (pedido do utilizador):** a migração `20270107120000_drop_body_and_weight` apaga as tabelas do Foco no corpo, `Week.weightGrams` e `User.guideIncludeBody`; a exportação de dados deixa de ter a secção do corpo e o peso semanal, e "apagar também os dados" fala só de humor e sono.
- **Guia sem "ler de novo" (pedido do utilizador):** depois da leitura do Guia (semana e mês) já não há o botão para regenerar com o que se escreveu depois.
- **Retrospectiva comparada (pedido do utilizador):** todos os números da retrospectiva (dias registados e completos, melhor sequência, Glow, rituais, banimentos, água, alongamento, treino, sono, humor ao acordar e da noite, lições) mostram a diferença para a semana ou o mês anterior (`RecapDelta`: ▲ verde quando sobe; ▼ e igual neutros). Um hábito que caiu a zero continua a aparecer, para se ver a comparação.
- **Guia comparado e projectado (pedido do utilizador):** o Guia recebe os números do período anterior (só números, nenhum texto: `previousNumbers`) e escreve `comparison` (o que subiu, desceu ou ficou, com os números reais, sem culpa) e `next` (3 metas pequenas e medíveis para o período seguinte, a partir dos números deste). `GUIDE_PROMPT_VERSION = 2`; leituras antigas sem estes campos continuam válidas (opcionais na leitura, obrigatórios na geração). Os números mostrados no ecrã vêm da app (`loadGuideNumbers`), nunca da IA.
- **Guia em slides (pedido do utilizador):** pronta, a leitura abre em slides (`GuideStory`, `SlidePlayer` com `theme="guide"`): entradas com desfoque e escala, revelação em cascata e palavra a palavra, aurora de fundo que muda de lugar a cada slide; toque, deslizar e teclado, sem avanço automático; tudo parado com `prefers-reduced-motion`. Fechar leva à versão em texto (`?view=text`), que tem "Ver como história".
- **Rituais em follow along (pedido do utilizador):** os rituais da manhã e da noite passam a ter hábitos da pessoa (`RitualHabit`: nome, timer opcional, ordem; até 20 por ritual) e um registo por dia (`RitualHabitLog`, para retomar onde ficou). Gerem-se em `/rituals` (separadores Manhã/Noite, subir/descer, editar, apagar, sugestões por ritual com o nome gravado na língua da pessoa) e fazem-se em `/ritual/[date]/[slot]` (hoje e ontem, como o modo guiado): um slide por hábito, o timer arranca sozinho ao chegar e conta pelo relógio; ao acabar, sino e vibração, fica feito e passa ao seguinte. No fim, com pelo menos um hábito feito, marca o ritual do dia pelo `patchDailyEntry` (Glow e jornada como antes). Um hábito de banimento por ritual: feito no follow along, marca também o banimento do dia (com o nome, se escrito). O check manual do ritual continua para quem não quer hábitos. Entradas: debaixo do check do ritual na Manhã e na Noite do Hoje e no passo do ritual do modo guiado (volta a esse passo no fim). Entram na exportação de dados.
- **Rituais dentro da Manhã e da Noite passo a passo (pedido do utilizador, substitui o player à parte):** não há fluxo novo. Com hábitos no ritual, o passo do ritual da Manhã e da Noite passo a passo dá lugar a um passo por hábito, pela ordem da pessoa (`buildFlow` com os hábitos); o hábito de banimento é o próprio passo do banimento, nessa posição. O timer é o mesmo do Grimório Oculto (`OcultoTimer`, a esfera de luz da pessoa a flutuar e a pulsar), que agora começa sozinho ao chegar ao hábito (`autoStart`); ao acabar o tempo, sino, feito e o passo seguinte. Com todos os hábitos feitos, o ritual do dia fica marcado. Sem hábitos, fica o check do ritual como antes, com o link para os montar. A rota `/ritual/[date]/[slot]` e o `RitualPlayer` saíram; "Fazer o ritual passo a passo" em `/rituals` abre a Manhã ou a Noite passo a passo de hoje.
