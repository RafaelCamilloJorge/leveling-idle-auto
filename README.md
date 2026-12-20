# Leveling Idle – Auto Pontos, Talentos, Equipar, Encantar, Exército, Caçada, Recompensas e Loja

Extensão para o **IdleDeck** (também funciona como script do Tampermonkey) que automatiza tarefas repetitivas do [Leveling Idle 2D](https://levelingidle2d.com.br/jogar), clicando só nos botões que o próprio jogo já tem:

| O quê | Como | Quando |
|---|---|---|
| Pontos de atributo | Status → **Usar build** (build escolhida) → **Confirmar (N)** | Quando aparece o **+N** de pontos livres, e a cada 15 min |
| Talentos | Árvore de Talentos → clique no nó, modo **Mínimo**, **+** até o nível do passo e **Confirmar (N)**, seguindo o plano da build | A cada 20 min, quando há pontos |
| Equipamento | Inventário → **Equipar melhores** (critério escolhido) | A cada 10 min |
| Encantar | Forja → Encantamento, filtro **Só vestidas** + **Só as que ainda sobem** → **Encantar para +N**, só quando a tentativa é **Garantido** (100%, até +5). Para quando acaba a pedra ou o ouro | A cada 30 min |
| Imbuir (**desligado** por padrão) | Forja → Imbuir, peças vestidas: nos slots **vazios ou expirados** aplica o **nível I** do primeiro imbuimento da lista (padrão: Frenesi, Força, Execução, Golpe Crítico, Ruptura) que tiver material. Nunca usa o Cristal, nunca troca um imbuimento ativo e para na reserva de ouro da loja | A cada 60 min |
| Exército | Exército → **Montar melhor time**, **Equipar melhores** em cada sombra do time e vagas 5 e 6 de treino (sombras de rank melhor sobem de nível de graça, sem ouro) | A cada 30 min |
| Área de caça | Caçadas → **Entrar no portal** da melhor área permitida, em qualquer aba de dificuldade e, no Nv 351+, na aba **Fenda Dimensional** (sozinho: a **★ Recomendada** ou a logo abaixo, a que render mais EXP/h; em party: veja abaixo) | A cada 20 min e ao subir de nível |
| Modo Codex (**desligado** por padrão) | Codex → Monstros: pega a entrada mais antiga (até o seu nível) que ainda não deu os **pontos de talento** (espécie: 20 e 200 abates; variante rara: 1.º abate; chefe de faixa: 1 e 3) → **Ir caçar** → **Caçar** na rota aberta. Fica até pegar os pontos e passa para a próxima; sem nada pendente, volta para a área normal. Entrada sem marco novo em 1 h (rara ou chefe que não aparece) fica de fora por 24 h. Chefes de masmorra e de chave ficam de fora. Em party, quem decide é o líder, e o grupo vai junto | A cada 5 min enquanto tem entrada pendente; sem pendência, olha de novo em 6 h |
| Expedições | Exército → Expedições → **Coletar tudo** e manda só as Sombras **de fora do time** (nunca as do time) no destino mais alto que cada uma aguenta | A cada 20 min |
| Missões | Missões → **Resgatar** (Jornada do Caçador e objetivos diários prontos) | A cada 15 min |
| Recompensa Diária | Recompensas Diárias → **Resgatar** | A cada 15 min |
| Correio | Correio → **Reivindicar tudo** (e de novo ~1 min depois de resgatar a Diária) | A cada 15 min |
| Passe do Reino | Eventos → Passe do Reino → aba **Trilha** → **Resgatar tudo (N)** (a Honra vem da caça). Fora da temporada o item some do menu e a extensão pula | A cada 15 min |
| Coleções | Caçador → Coleções → **Registrar todos · N** → **Registrar N**: cada registro **consome a peça** e dá vida e defesa para sempre. Roda o **Equipar melhores** antes, e o próprio jogo nunca põe as peças vestidas (caçador e sombras) nem as travadas, e deixa de fora as Lendárias ou melhores, encantadas, com gema ou de presente | A cada 30 min |
| Loja do Brok | Sai da caçada, anda até o **Brok** em Seul (setas + **E**), vende as peças **Comum/Incomum** que sobram (opcional) e as **Raras repetidas**, completa poção de vida, poção de mana, Reviver (o maior tamanho liberado no nível) e **Essência de Extração** até a meta numa compra só por item, respeitando uma reserva de ouro, compra as **Cargas de Boost de EXP** da semana (10, só com mais de 10 milhões de ouro), usa todas na bolsa e volta para a caçada | A cada 6 h, ou logo que a conta estiver na cidade (ex.: depois de morrer) |
| Masmorras | Caçadas → **Masmorras** → a de nível mais alto liberada com chave na mochila: em grupo (líder ou sem party) com a **Auto-masmorra**, chefe de chave com **Lutas seguidas** no máximo (veja abaixo) | A cada 30 min |
| Promoção de rank | No limite do rank ("Promoção necessária" no HUD): menu → **Promoção** → **Iniciar teste**, espera o resultado, fecha o aviso e volta para a caçada. Tentar é grátis e não tira EXP; a morte no teste não conta na trava de morte | A cada 30 min, só no limite do rank |

> **Em party** a área precisa servir para todo mundo: o limite é o **menor nível** entre você e
> os membros (lido no quadro da party). A extensão olha as abas de dificuldade da trilha (Normal
> 1-70, Difícil 71-140, Pesadelo 141-210...), da mais alta liberada para baixo, e escolhe a maior
> área que começa até esse nível, pulando as trancadas e as com Precisão no vermelho. Se essa já for
> a atual, fica. Trocar de área não tira a conta da party.
>
> **Masmorras:** a cada 30 min a extensão abre Caçadas → **Masmorras** e entra na de nível mais alto
> liberada que tenha chave na mochila. Masmorra em grupo: só o líder (leva a party) ou quem está sem
> party, com a **Auto-masmorra** ligada. Chefe de chave (solo): qualquer conta, com **Lutas seguidas**
> no máximo. O jogo repete até as chaves acabarem. Se a corrida parar com chave sobrando (derrota), a
> extensão pula essa masmorra por 6 h; se o jogo pedir **Chave Universal**, cancela e pula por 24 h.
> Durante a corrida (o quadro "Caçando agora" some) ela não troca de área, não vai ao Brok, não tenta
> a promoção e não puxa o membro de volta para a caçada do grupo.
>
> **Trava de morte:** com 2 mortes em 15 min, a extensão passa a caçar **uma área abaixo** (limite
> 5 níveis menor) por 60 min e depois volta para a área normal. Ela também fecha o aviso
> "Seu caçador morreu" e não mexe em nada enquanto o caçador está caído. Não impede o líder da
> party de puxar o grupo de volta.

> **Loja do Brok:** a loja só abre falando com ele na cidade. O caçador sempre aparece no mesmo
> ponto ao sair da caçada (na escada, debaixo do portal); a extensão anda ~2 s para baixo e ~1,5 s
> para a esquerda, aperta **E** e, se a loja não abrir, procura em volta. Metas padrão: 300 poções
> de vida, 100 de mana, 20 Revivers, sem deixar o ouro cair abaixo de 20.000 (máximo do jogo: 10.000
> poções e 999 Revivers). A meta de essência é o maior entre o mínimo do painel e os abates/h medidos
> × horas até a próxima ida (+20%), até 9.999. **Vender peças Comum/Incomum** (desligado por padrão)
> marca na tela "Vender itens" só Armas, Armadura e Acessórios dessas raridades; o jogo já esconde
> as peças vestidas e as das sombras, e a venda é cancelada se aparecer peça Épica ou melhor.
> **Vender Raras repetidas** (ligado por padrão) fica com a Rara de maior nível de cada nome e vende
> as outras; as trancadas e as encantadas nunca são vendidas. **Limitar Raras na mochila** (desligado
> por padrão) vende também as de menor nível até sobrarem 50 (o máximo é ajustável). Tem um
> botão **Comprar agora** no painel. Se o mapa de Seul mudar, a rota pode parar de achar o Brok
> (o log avisa "não achei o Brok"). Quando não acha, tenta de novo em 15 min, até 3 vezes seguidas.

Tudo é configurável no botão **AUTO** que aparece no canto inferior esquerdo do jogo.

> ⚠️ A extensão clica sozinha no jogo. Automação pode ser contra as regras e dar ban na conta. Use por sua conta e risco.

## Planos de talentos

Os pontos de talento vêm do Codex (marcos de abate) e servem para todas as sendas. A extensão
segue uma ordem fixa por build, gerada da [wiki oficial](https://levelingidle2d.com.br/wiki/atributos-habilidades-talentos)
por `tools/gerar_planos.py` (saída em `extension/talent-plans.js`). O plano usado tem o mesmo nome
da build de atributos (dá para trocar no painel **AUTO → Talentos → Plano**).

| Classe | Build | Ramos (principal + segundo) | Escolhas | Ápice |
|---|---|---|---|---|
| Assassino | Lâmina Letal | Dança das Sombras + Hemorragia | Frenesi das Sombras, Sede de Sangue | Lâmina do Abismo |
| Assassino | Executor | Execução + Hemorragia | Golpe de Abertura, Sede de Sangue | Mestre das Lâminas |
| Assassino | Vento Sombrio | Dança das Sombras + Hemorragia | Sombra Fugaz, Sede de Sangue | Fantasma |
| Guerreiro | Berserker | Fúria + Baluarte | Frenesi, Inabalável | Avatar do Colosso |
| Guerreiro | Destruidor | Impacto + Fúria | Armadura Partida, Frenesi | Avatar do Colosso |
| Guerreiro | Colosso | Baluarte + Fúria | Inabalável, Frenesi | Imortal |
| Mago | Arquimago | Sobrecarga + Fluxo Arcano | Incendiar, Absorção Arcana | Arquimago |
| Mago | Rajada Arcana | Gelo + Sobrecarga | Estilhaçar, Incendiar | Arquimago |
| Mago | Guardião Arcano | Fluxo Arcano + Gelo | Absorção Arcana, Congelamento | Escudo Arcano |
| Arqueiro | Atirador de Elite | Rajada + Atirador | Caçada Frenética, Tiro Certeiro | Olho do Falcão |
| Arqueiro | Chuva de Flechas | Saraivada + Rajada | Flechas Incendiárias, Caçada Frenética | Olho do Falcão |
| Arqueiro | Batedor | Rajada + Saraivada | Caçada Frenética, Flechas Incendiárias | Rastro do Vento |
| Sacerdote | Julgador | Julgamento + Restauração | Chama Sagrada, Prece Vital | Avatar da Luz |
| Sacerdote | Clérigo | Restauração + Proteção | Misericórdia, Égide Compartilhada | Santo Guardião |
| Sacerdote | Cruzado | Proteção + Julgamento | Luz Punitiva, Chama Sagrada | Avatar da Luz |

Os pares de ramos seguem as "Builds recomendadas" da wiki; as escolhas 1-de-2 e o ápice são a
nossa leitura, pensando em caçar rápido. Ordem de cada plano:

1. Início da senda da classe e o tronco até liberar os ramos.
2. Fundação: Alicerce e **Poder de Classe** (Ataque).
3. Ramo principal: caminho mais curto até o fecho do ramo, depois completa os nós.
4. Tronco no máximo, Ambição (**ouro** e **XP**).
5. Segundo ramo, o especial de 50 pontos e o ápice.
6. Resto da Fundação (crítico, velocidade), Ambição (drop, captura), Senda da Sombra e defesas.

A extensão nunca redefine a árvore (isso gasta Cristal). Se um nó estiver fechado por uma
escolha ou ramo que você já fez na mão, ela pula esse nó. Se faltar ponto para o próximo passo,
ela espera juntar, para não gastar fora da ordem.

## Instalar no IdleDeck

1. Baixe o repositório (**Code → Download ZIP**) ou clone com `git clone`.
2. No IdleDeck, clique com o botão direito na conta → **Extensões...**
3. Ligue **Modo desenvolvedor** e clique em **Carregar pasta...**
4. Escolha a pasta **`extension`** deste repositório (a que tem o `manifest.json`).
5. Leia a análise, marque **"Entendi..."** e clique em **Adicionar à Conta X**.
6. No jogo, clique em **AUTO**, marque **Automação** e escolha a build e o critério.

Para outras contas: **Extensões** → troque a conta → **Já usadas** → **Analisar para Conta X**.

### Erro `EXDEV: cross-device link not permitted`

O IdleDeck está instalado num disco diferente do C:. Mova o app para o C: em
**Configurações do Windows → Aplicativos → IdleDeck → ⋯ → Mover**.

## Atualizar

1. Baixe a versão nova (ou `git pull`) **na mesma pasta** que você carregou no IdleDeck.
2. IdleDeck → **Extensões...** → **Recarregar da pasta** em cada conta.

## Tampermonkey (navegador)

Crie um script novo no Tampermonkey e cole o conteúdo de `extension/content.js`
(o cabeçalho `==UserScript==` já está no arquivo). Não abra a mesma conta no navegador e
no IdleDeck ao mesmo tempo: o jogo derruba uma das sessões.

## Desenvolvendo

- O código fica em `extension/content.js`; os planos de talento em `extension/talent-plans.js`
  (gere de novo com `python tools/gerar_planos.py talentos.json` quando o jogo mudar as sendas).
- Ao mudar algo, suba a versão **nos dois lugares**: `// @version` no topo do `content.js`
  e `"version"` no `manifest.json`.
- Teste no IdleDeck com **Recarregar da pasta** e confira o log no painel **AUTO**.
- O jogo usa classes CSS como `.slHudPoints` (o "+N" de pontos), `.slInvBestBtn`
  (Equipar melhores), `.slShBestBtn` (Montar melhor time), `.slHuntAccBad` (Precisão insuficiente), `button.slGmItem` (itens do
  menu completo) e `button.slHudDockBtn` / `button.slHudDrawerItem` (dock do HUD e sua gaveta). Se o jogo mudar, é por aí que algo quebra.

## Histórico

- **1.20.1** – **Nível 351+:** a área recomendada passou para a aba **Fenda Dimensional** das Caçadas e a extensão
  achava que o painel não tinha aberto ("Não consegui abrir as Caçadas"), deixando a party parada. Agora ela vai
  para a Fenda quando a party inteira tem nível para ela (senão fica nas Caçadas) e reconhece a caçada atual nas
  duas abas. **Talentos:** o jogo ignorava o clique da extensão no nó depois que a árvore era arrastada; agora não
  ignora mais, e o log diz o motivo de cada talento travado. **Boost de EXP:** com o limite da semana atingido, pula sem avisar que o card mudou.
- **1.20.0** – **Masmorras:** entra sozinha com as chaves da mochila (em grupo só o líder, com a Auto-masmorra;
  chefes de chave em qualquer conta, com Lutas seguidas no máximo), pula por 6 h a que parar com chave sobrando e
  nunca gasta Chave Universal. **Boost de EXP:** na ida ao Brok compra as 10 Cargas da semana (1 milhão cada, só
  com mais de 10 milhões de ouro) e usa todas na bolsa; o tempo soma e só corre caçando.
- **1.19.0** – Área de caça em party: a trilha das Caçadas tem abas de dificuldade (Normal, Difícil, Pesadelo...),
  e o painel abre na aba da caçada atual. A extensão só lia essa aba, então a party ficava presa no topo do Normal
  (Nv 66-70). Agora ela escolhe a aba mais alta com área aberta até o menor nível da party. Numa masmorra, chefe
  de chave ou Fenda, não troca de área, não vai ao Brok e não tenta a promoção. Loja: vende as **Raras
  repetidas** (fica a de maior nível de cada nome) e tem um limite opcional de Raras na mochila (desligado, 50).
- **1.18.0** – Duas tarefas novas: **Passe do Reino** (resgata os prêmios da trilha junto com Missões, Diária e
  Correio) e **Coleções** (registra as peças prontas no Arsenal: vida e defesa para sempre). As Coleções vêm
  ligadas e podem ser desligadas em AUTO → Equipamento.
- **1.17.3** – Missões (atualização do jogo de 09/12): na Jornada, o **Resgatar** só aparece no passo aberto, e o
  próximo passo pronto fica fechado depois de cada resgate. A extensão abre o passo pronto, resgata e repete, inclusive
  o **Resgatar prêmio** do capítulo. Depois passa na aba **Objetivos diários**, se ela tiver contador. Antes, nada da
  Jornada era resgatado.
- **1.17.2** – Atualização do jogo no HUD e nos Talentos:
  - O menu virou um dock com uma gaveta por categoria (Caçador, Social...). A extensão abre os painéis pela
    gaveta, achando o item pelo id do painel. Antes, a Forja e o Correio não abriam.
  - Nos Talentos, o duplo clique deixou de aprender. Agora o clique no nó monta um plano, que só vale depois do
    **Confirmar (N)**. A extensão usa o modo **Mínimo**, sobe com **+** até o nível do passo e confirma. Antes,
    todos os passos apareciam como travados e os pontos ficavam parados.
- **1.17.1** – Atualização do jogo na ficha do caçador: o "Distribuir pela build" virou **Usar build**, que só
  preenche os pontos, e é o **Confirmar (N)** que distribui. A extensão não reconhecia a ficha aberta e não
  conseguia fechá-la, o que também travava a Forja e o Correio.
- **1.17.0** – Modo Codex (desligado por padrão). O Eco do Codex está desligado no jogo (a tabela da wiki mostra
  "não" para todos os tipos), então os pontos de talento das entradas antigas só vêm de abates diretos. O modo
  volta aos mapas antigos pelo **Ir caçar** do Codex, entrada por entrada, e depois retoma a área normal.
- **1.16.1** – Talentos: um passo que o jogo não deixa aprender (pré-requisito, ramo ou escolha fechados) não
  trava mais o plano inteiro; a extensão pula o passo e gasta os pontos nos seguintes. Só guarda os pontos
  quando faltam pontos para o custo do próximo passo (o custo de cada nó agora vem em `talent-plans.js`). O log
  diz quantos pontos sobraram e quais passos estão travados.
- **1.16.0** – Teste de promoção automático: no limite do rank, tenta a cada 30 min (painel Promoção →
  Iniciar teste), espera o resultado, fecha o aviso e volta para a caçada. As poções do teste seguem a
  Auto-Poção do jogo.
- **1.15.3** – Loja do Brok: fecha a loja e a tela de venda pelo ✕ de cada janela (o Escape só fechava a da
  frente e a outra ficava aberta). Na cidade com lag: espera 5 s antes de andar, dá 2 s para a loja abrir e
  confere se ela abriu atrasada; se não achar o Brok, tenta de novo em 15 min (até 3 vezes seguidas).
- **1.15.2** – "Não consegui abrir o Exército": o painel novo lembra a última aba (Sombras, Seladas,
  Despertas) e a extensão só reconhecia Time e Expedições, então apertava o atalho de novo e fechava o
  painel. Agora reconhece o cabeçalho do painel em qualquer aba e troca de aba pelo `data-tab`. Os painéis
  abrem primeiro pelo item do menu do jogo, sem clicar em botões do HUD que podem abrir outro painel.
- **1.15.1** – Atualização do jogo de 19/11 (uma sombra por espécie): o time virou um quadro (vaga 1 em campo,
  2–6 da sua sombra), a qualidade saiu e o "Armazém" das expedições virou "Fora do time". A vaga de treino
  conta só rank, Desperta (+50%) e Monarca (+5%) e agora usa as vagas 5 e 6 (opção "Quantas"); sem sombra
  melhor, devolve a mesma sombra à vaga.
- **1.15.0** – Loja do Brok: compra digitando a quantidade (uma compra por item, em vez de 50 em 50), escolhe
  o maior tamanho de poção/Reviver liberado no nível, a meta de essência acompanha os abates/h e, opcional,
  vende as peças Comum/Incomum da mochila antes das compras.
- **1.14.0** – Imbuimento automático (desligado por padrão): nível I nos slots vazios ou expirados das peças
  vestidas, pela ordem do painel, sem Cristal e respeitando a reserva de ouro.
- **1.13.0** – Log: uma linha por hora com EXP/h, abates/h e ouro/h da caçada e a essência que dá para as
  horas entre idas ao Brok (lê a faixa do app desktop ou a dica do botão do Auto-Helper).
- **1.12.0** – Loja do Brok: também completa a **Essência de Extração** (aba Essências, meta padrão 1.000, máx.
  2.000 por visita), para o Auto-ARISE não parar por falta de essência.
- **1.11.1** – EXP/h: ao voltar da cidade (Brok, morte) segue a medição de onde parou, em vez de voltar para a
  área de cima e recomeçar (trocava de mapa a cada volta).

- **1.11.0** – Sombras: depois do "Montar melhor time", roda o **Equipar melhores** em cada sombra do time e usa a
  vaga 6 para treinar a sombra de fora com multiplicadores melhores (rank, Desperta, qualidade, Monarca), que
  o jogo não escolhe por ter nível baixo. A origem do corpo não aparece na lista e fica de fora da conta.

- **1.10.1** – Build, Plano e Critério do painel AUTO abrem a lista por cima do painel (menu próprio), porque no
  IdleDeck o menu abria atrás do painel.

- **1.10.0** – Build padrão por classe (Destruidor, Lâmina Letal, Rajada Arcana, Chuva de Flechas, Julgador)
  quando o painel fica em "Build padrão da classe". Rajada Arcana e Cruzado aprendem Estilhaçar / Luz Punitiva
  antes da Fundação (sem eles a STR não dá dano). Caçada sozinho: mede o EXP/h do HUD do Auto-Helper na
  Recomendada e na área logo abaixo (15 min cada) e fica na que render 10% a mais; mede de novo quando a
  Recomendada muda ou a cada 4 h (na trava de morte, não mede). Party: só o líder (coroa) escolhe a área e
  faz a comparação de EXP/h; quem não é líder só clica em **Ir para a caçada do grupo** quando fica fora dela
  (morte, Loja do Brok) e não desce de área sozinho. O painel AUTO cabe na tela (rola por dentro) mesmo nas
  janelas pequenas da grade do IdleDeck.

- **1.9.0** – Loja do Brok: vai até ele na cidade e completa poções grandes, mana grande e Revivers, com reserva de ouro
- **1.8.0** – Trava de morte: conta as mortes e, com 2 em 15 min, caça uma área abaixo por 60 min
  (configurável no painel). Fecha o aviso de morte e pausa as ações enquanto o caçador está caído.

- **1.7.1** – Encantar: encanta sozinho as peças vestidas na Forja, só enquanto o jogo marca a
  tentativa como "Garantido" (até +5, sem risco). Acima disso a falha gasta a pedra, então fica
  manual. Roda antes das Missões, para "Encante um item até +1" sair resgatado na mesma rodada.

- **1.6.2** – Recompensas: resgata Missões, Recompensa Diária e Correio; coleta e envia
  Expedições de Sombras (só do Armazém, tenta destinos e dificuldades mais fáceis quando a
  Sombra é fraca). Expedições rodam antes das Missões para o objetivo "Envie 1 expedição".
- **1.5.0** – Talentos: investe os pontos de talento sozinho seguindo o plano da build (15 planos,
  5 classes), sem nunca redefinir a árvore.
- **1.4.0** – Caçadas em party: respeita o menor nível da party. Lê a trilha pelos botões de área
  do jogo (`.slAtlasNode`, com estado atual/liberada/trancada) e volta da ficha para a trilha na grade
  do IdleDeck.
- **1.2.1** – Caçadas: fecha o menu de categoria depois de usar; nome da área certo no log.
- **1.2.0** – Caçadas: vai sozinho para a área "Recomendada" pelo jogo.
- **1.1.0** – Exército: "Montar melhor time" automático.
- **1.0.3** – Pontos: reage ao "+N" do cartão do personagem (o IdleDeck não mostra "Nível N").
- **1.0.2** – Abre o Status pelo "+N"/selo de nível (no IdleDeck o menu Caçador some).
- **1.0.1** – Lê os pontos livres pelo selo certo; nome do critério igual ao do jogo.
- **1.0.0** – Primeira versão: pontos pela build e "Equipar melhores".
