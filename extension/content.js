// ==UserScript==
// @name         Leveling Idle - Auto Pontos & Equipar
// @namespace    leveling-idle-auto
// @version      1.17.1
// @description  Distribui pontos pela build, equipa os melhores itens, monta o melhor time do Exército e vai para a área de caça recomendada, sozinho.
// @match        https://levelingidle2d.com.br/jogar*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

/*
 * Como funciona
 * -------------
 * O script só clica nos botões que o próprio jogo já tem, como você faria na mão:
 *   - Status  -> "Usar build" (na build escolhida) -> "Confirmar (N)".
 *   - Inventário -> "Equipar melhores" (com o critério escolhido) -> confirma.
 *   - Exército -> "Montar melhor time".
 *   - Caçadas -> "★ Recomendada" -> "Entrar no portal" (se não for a área atual).
 * Ele não manda nada diferente para o servidor.
 *
 * Painel: aparece um botão roxo "AUTO" no canto inferior esquerdo da tela do jogo.
 * Clique nele para abrir as configurações. Tudo fica salvo neste navegador.
 */

(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Configuração
  // ---------------------------------------------------------------------------
  const STORE_KEY = 'lvlAuto.config.v1';
  const CRITERION_KEY = 'leveling.inventory.equip-criterion'; // preferência do próprio jogo

  // Valores do enum do jogo (EquipBestCriterion)
  const CRITERIA = [
    { id: 1, label: 'Efetivo (combate real)' },
    { id: 2, label: 'Poder' },
    { id: 6, label: 'Poder base (sem forja/gemas)' },
    { id: 3, label: 'Ataque' },
    { id: 4, label: 'Defesa' },
    { id: 5, label: 'Vida' },
  ];

  const DEBUG = false; // true: log detalhado da troca de área

  // Build usada quando o painel fica em "Build padrão da classe" (uma por classe; os nomes não se repetem).
  const PREFERRED_BUILDS = ['Destruidor', 'Lâmina Letal', 'Rajada Arcana', 'Chuva de Flechas', 'Julgador'];
  const isPreferred = (name) => PREFERRED_BUILDS.some((p) => norm(p) === norm(name));

  const DEFAULTS = {
    enabled: false,
    autoPoints: true,
    buildName: '',          // '' = build padrão da classe (PREFERRED_BUILDS) ou a primeira da lista
    minPoints: 5,           // só distribui com pelo menos N pontos livres
    autoEquip: true,
    criterion: 1,
    equipEveryMin: 10,      // roda o "Equipar melhores" a cada N minutos
    pointsEveryMin: 15,     // checa pontos a cada N minutos (além de quando o nível muda)
    autoTeam: true,         // roda o "Montar melhor time" do Exército
    teamEveryMin: 30,
    shadowGear: true,       // "Equipar melhores" em cada sombra do time
    shadowTrainee: true,    // vagas de treino: sombra de fora com multiplicadores melhores (para upar)
    traineeSlots: 2,        // 1 = só a vaga 6; 2 = vagas 5 e 6
    autoHunt: true,         // vai para a área "Recomendada" pelo jogo nas Caçadas
    huntEveryMin: 20,
    expCompare: true,       // sozinho: mede o EXP/h da recomendada e da área logo abaixo e fica na melhor
    expSampleMin: 15,       // minutos caçando em cada área antes de medir
    autoTalents: true,      // investe os pontos de talento pelo plano da build
    talentBuild: '',        // '' = mesmo nome da build de atributos (ou a 1ª da classe)
    talentsEveryMin: 20,
    autoRewards: true,      // resgata Missões, Diária, Correio e Passe do Reino
    rewardsEveryMin: 15,
    autoCollections: true,  // "Registrar todos" das Coleções (consome peças que sobram; o jogo protege as valiosas)
    collectionsEveryMin: 30,
    autoExped: true,        // coleta e manda Sombras de fora do time em expedição
    expedEveryMin: 20,
    autoEnchant: true,      // encanta as peças vestidas só enquanto for "Garantido" (até +5)
    enchantEveryMin: 30,
    autoImbue: false,       // imbuimento nível I nas peças vestidas; desligado até compensar o ouro e o material
    imbueEveryMin: 60,
    imbueOrder: 'Frenesi, Força, Execução, Golpe Crítico, Ruptura', // o primeiro que tiver material
    autoPromo: true,        // no limite do rank, tenta o teste de promoção (grátis, sem perder EXP)
    promoEveryMin: 30,
    autoDungeon: true,      // entra na masmorra/chefe de chave mais alto com chave na mochila (em grupo só o líder)
    dungeonEveryMin: 30,
    dgLast: '',             // última em que entrou: se voltar com chave sobrando, a corrida não foi limpa
    dgCool: {},             // nome -> até quando pular (derrota, Chave Universal ou erro ao entrar)
    autoCodex: false,      // volta aos mapas antigos até pegar os pontos de talento do Codex
    codexTarget: null,      // entrada atual: {id, name, done, since}
    codexSkip: {},          // id -> até quando pular (sem rota aberta ou sem marco novo)
    codexIdleUntil: 0,      // nada pendente: só olha o Codex de novo depois disto
    deathGuard: true,       // depois de mortes seguidas, caça uma área abaixo por um tempo
    deathLimit: 2,          // mortes...
    deathWindowMin: 15,     // ...dentro desta janela
    deathPauseMin: 60,      // por quanto tempo fica na área de baixo
    autoShop: true,         // vai até o Brok na cidade e completa poções e Revivers
    shopEveryHours: 6,
    shopHp: 300,            // Poção Grande
    shopMp: 100,            // Poção de Mana Grande
    shopRevive: 20,         // Reviver Grande
    shopEssence: 1000,      // Essência de Extração (ARISE), 1 de ouro cada: mínimo; sobe com os abates/h medidos
    shopSellJunk: false,    // vende ao Brok as peças Comum e Incomum que sobram na mochila
    shopSellRareDups: true, // vende ao Brok as peças Raras repetidas (fica a de maior nível de cada nome)
    shopRareCap: false,     // além disso, deixa no máximo shopRareMax peças Raras na mochila
    shopRareMax: 50,
    shopBoostExp: true,     // compra as Cargas de Boost de EXP da semana (o jogo limita a 10, 1M cada) e usa na bolsa
    shopBoostReserve: 10000000, // só compra boost com o ouro acima disto
    lastKph: 0,
    shopGoldReserve: 20000, // nunca deixa o ouro cair abaixo disto
    lastShop: 0,
    deaths: [],
    huntPauseUntil: 0,
    expTest: null,          // medição em andamento: {rec, low, recXph, lowXph, win, at, enteredAt}
    talentPlanSeen: '',
    knownBuilds: [],
    log: [],
  };

  const cfg = loadCfg();
  function loadCfg() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); }
    catch { return Object.assign({}, DEFAULTS); }
  }
  function saveCfg() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(cfg)); } catch { /* sem storage */ }
  }

  // ---------------------------------------------------------------------------
  // Utilidades de DOM
  // ---------------------------------------------------------------------------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = (ms) => ms + Math.floor(Math.random() * ms * 0.25);
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

  function visible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('#lvlAutoRoot')) return false; // nunca clicar no nosso painel
    const r = el.getClientRects();
    if (!r.length) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0.05;
  }

  function buttons(root = document) {
    return [...root.querySelectorAll('button, [role="button"], [role="menuitem"]')].filter(visible);
  }

  function findButton(pred, root = document) {
    return buttons(root).find((b) => pred(norm(b.innerText || b.textContent), b)) || null;
  }

  async function waitFor(fn, timeout = 6000, step = 150) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await sleep(step);
    }
    return null;
  }

  function click(el) {
    if (!el) return false;
    el.scrollIntoView({ block: 'nearest' });
    el.click();
    return true;
  }

  function pressKey(key, code) {
    // Um único evento que sobe até document/window (disparar em vários alvos
    // faria a tecla contar mais de uma vez e abrir/fechar o painel).
    const opts = { key, code, bubbles: true, cancelable: true };
    const a = document.activeElement;
    const target = a && a !== document.body && !a.closest('#lvlAutoRoot') ? a : document.body;
    target.dispatchEvent(new KeyboardEvent('keydown', opts));
    target.dispatchEvent(new KeyboardEvent('keyup', opts));
  }

  function log(msg) {
    const line = `${new Date().toLocaleTimeString()} ${msg}`;
    console.log('[lvlAuto]', line);
    cfg.log = [line, ...(cfg.log || [])].slice(0, 30);
    saveCfg();
    renderLog();
  }

  // Algum diálogo/janela do jogo bloqueando? (teste de promoção, confirmação, etc.)
  function isBusyScene() {
    const t = norm(document.body.innerText).slice(0, 20000);
    if (visible(document.querySelector('.slHudDeath'))) return true; // morto: espera voltar
    return /teste de promocao em andamento|chefe diario em andamento/.test(t);
  }

  // ---------------------------------------------------------------------------
  // Navegação nos painéis do jogo
  // ---------------------------------------------------------------------------
  // Abre o menu "CAÇADOR" do HUD e escolhe uma entrada pelo texto.
  async function openFromHunterMenu(entryMatch) {
    const menuBtn = findButton((t) => t === 'cacador' || /^cacador\b/.test(t) || /\bcacador$/.test(t));
    if (menuBtn) {
      click(menuBtn);
      const entry = await waitFor(() => findButton(entryMatch), 2500);
      if (entry) { click(entry); return true; }
      pressKey('Escape', 'Escape');
    }
    return false;
  }

  async function openStatus() {
    if (statusOpen()) return true;
    if (charOpen()) { // ficha aberta em outra aba (Classe, Perfil)
      const tab = findButton((t) => /^status( \d+)?$/.test(t));
      if (tab) { click(tab); if (await waitFor(statusOpen, 2000)) return true; }
    }
    // No IdleDeck (painel estreito) o menu CAÇADOR some e a tecla C simulada
    // não é aceita: o "+N" de pontos (.slHudPoints) e o selo de nível
    // (.slHudSeal) do cartão do personagem abrem o Status direto.
    const hudBtn = [document.querySelector('button.slHudPoints'), document.querySelector('.slHudSeal')]
      .find((el) => visible(el));
    if (hudBtn) {
      click(hudBtn);
      if (await waitFor(statusOpen, 3000)) return true;
    }
    if (!(await openFromHunterMenu((t) => /^status\b/.test(t) && t.includes('atributos')))) {
      pressKey('c', 'KeyC');
    }
    return !!(await waitFor(statusOpen, 4000));
  }
  // Ficha do caçador (janela "CAÇADOR", abas Status / Classe / Perfil). A aba Status tem
  // section.slCharAttrs (pontos de atributo) e section.slCharBuilds (botões "Usar build").
  const charOpen = () => visQ('.slCharHero, .slCharAttrs');
  const statusOpen = () => visQ('.slCharAttrs');

  async function openInventory() {
    if (invOpen()) return true;
    if (!(await openFromHunterMenu((t) => /^inventario\b/.test(t)))) {
      pressKey('i', 'KeyI');
    }
    return !!(await waitFor(invOpen, 4000));
  }
  const invOpen = () => document.querySelector('.slInvBestBtn') && visible(document.querySelector('.slInvBestBtn'))
    ? document.querySelector('.slInvBestBtn')
    : findButton((t) => t === 'equipar melhores');

  // Exército das Sombras: o "Montar melhor time" é o .slShBestBtn da aba Time.
  const armyBestBtn = () => {
    const b = document.querySelector('.slShBestBtn');
    return visible(b) ? b : null;
  };
  // .slShBanner é o cabeçalho do painel em todas as abas (Time, Sombras, Seladas, Despertas, Expedições).
  const armyOpen = () => armyBestBtn() || [...document.querySelectorAll('.slShBanner, .slShTeam, .slShExPill')].find(visible) || null;
  // Abas do painel do Exército: button.slTab[data-tab="team" | "expedition"] (o texto fica de reserva).
  const armyTab = (id, re) => visQ(`.slTab[data-tab="${id}"]`) || findButton((t) => re.test(t));

  // Itens dos menus do jogo: button.slGmItem (menu completo, rótulo .slGmItemLabel) e
  // button.slHudDrawerItem (gaveta do dock do HUD, rótulo .slHudDrName). Os dois têm data-id = id do painel.
  // labelRe pode ser o id do painel (data-id do item, ex.: 'mail') ou um regex do rótulo. Prefira o id:
  // na gaveta o rótulo vem colado no contador de pendências ("Talentos5").
  const MENU_ITEMS = 'button.slGmItem, button.slHudDrawerItem';
  const menuItem = (labelRe, needVisible) => [...document.querySelectorAll(MENU_ITEMS)].find((b) => {
    if (typeof labelRe === 'string') return b.dataset.id === labelRe && (!needVisible || visible(b));
    const lbl = b.querySelector('.slGmItemLabel, .slHudDrName') || b;
    return labelRe.test(norm(lbl.innerText || lbl.textContent)) && (!needVisible || visible(b));
  }) || null;
  const anyMenuOpen = () => [...document.querySelectorAll(MENU_ITEMS)].some(visible);
  // Dock do HUD (30/11): um button.slHudDockBtn por categoria (aria-label "Caçador", "Social"...) abre a gaveta.
  const dockBtn = (categoryRe) => [...document.querySelectorAll('button.slHudDockBtn')]
    .find((b) => categoryRe.test(norm(b.getAttribute('aria-label') || b.textContent))) || null;
  let menuOpener = null; // botão que abriu o menu (clicar de novo fecha; Escape não fecha)

  // Abre um painel pelo menu do jogo. No layout largo o menu tem abas por categoria
  // ("CAÇADOR", "AVENTURA"...); no estreito (grade do IdleDeck) sobra um ícone
  // dentro de .slHudMenu que abre o menu completo.
  async function openFromGameMenu(labelRe, categoryRe, isOpen, hotkey) {
    if (isOpen()) return true;
    // Primeiro o item do menu do jogo (button.slGmItem existe mesmo com o menu fechado): o clique
    // abre o painel direto, sem clicar em botões do HUD que podem abrir outro painel (ex.: Promoção).
    const direct = menuItem(labelRe, false);
    if (direct) {
      direct.click();
      if (await waitFor(isOpen, 3000)) return true;
    }
    const dock = dockBtn(categoryRe);
    const opener = dock || findButton((t) => categoryRe.test(t))
      || buttons(document.querySelector('.slHudMenu') || document.createElement('div'))[0];
    if (opener) {
      menuOpener = opener;
      click(opener);
      const item = await waitFor(() => menuItem(labelRe, true), 2500);
      if (item) {
        click(item);
        if (await waitFor(isOpen, 4000)) return true;
      }
      // A gaveta do dock fecha clicando no botão de novo; o menu completo fecha com Escape.
      if (anyMenuOpen()) { if (dock) click(dock); else pressKey('Escape', 'Escape'); await sleep(300); }
    }
    if (hotkey) pressKey(hotkey[0], hotkey[1]);
    return !!(await waitFor(isOpen, 3000));
  }

  const openArmy = () => openFromGameMenu('shadows', /(^|\s)cacador$/, armyOpen, ['h', 'KeyH']);

  // Caçadas: painel com abas (Caçadas, Masmorras, Fenda Dimensional...), o botão "★ Recomendada" e o
  // "Entrar no portal" da área escolhida. A "Recomendada" só aparece na aba que tem a área recomendada:
  // no Nv 351+ ela fica na Fenda, então o painel aberto é reconhecido pela raiz .slHunts.
  const huntRecBtn = () => findButton((t) => t.length < 20 && /recomendada$/.test(t));
  const huntsOpen = () => visQ('.slHunts') || huntRecBtn() || visQ('.slDgKinds');
  // Fenda Dimensional (Nv 351+): mesma trilha das Caçadas, com as dificuldades Fenda I, II e III.
  // Fechada, o rótulo da aba ganha "Em breve" e deixa de bater com o nome.
  const RIFT_TAB = 'fenda dimensional';
  const openHunts = () => openFromGameMenu('hunts', /(^|\s)aventura$/, huntsOpen, ['m', 'KeyM']);

  async function closePanels() {
    for (let i = 0; i < 3; i++) {
      if (!charOpen() && !invOpen() && !armyOpen() && !huntsOpen() && !talOpen() && !rewardsPanelOpen() && !forgeOpen() && !promoOpen() && !codexOpen() && !colOpen()) break;
      pressKey('Escape', 'Escape');
      await sleep(350);
    }
    // O menu suspenso de categoria (CAÇADOR, AVENTURA...) fecha clicando no botão de novo.
    if (anyMenuOpen() && menuOpener && visible(menuOpener)) {
      click(menuOpener);
      await sleep(300);
    }
  }

  // ---------------------------------------------------------------------------
  // 1) Pontos de atributo pela build
  // ---------------------------------------------------------------------------
  function readFreePoints() {
    const toNum = (s) => Number(String(s).replace(/\./g, ''));
    // Selo "20 PONTOS LIVRES" do painel Status (o outro .slCharFree é o de "pendentes").
    const el = [...document.querySelectorAll('.slCharFree')]
      .find((e) => visible(e) && !e.classList.contains('slCharPendingBadge'));
    if (el) {
      const m = norm(el.innerText).match(/([\d.]+)/);
      if (m) return toNum(m[1]);
    }
    // Reserva: o bloco do topo "PONTOS LIVRES 20 Distribua nos atributos".
    const m = norm(document.body.innerText).match(/pontos livres ([\d.]+) distribua/);
    return m ? toNum(m[1]) : 0;
  }

  // Builds da classe: article.slCharBuild com o nome em .slCharBuildName e o botão "Usar build".
  function readBuilds() {
    return [...document.querySelectorAll('article.slCharBuild')].filter(visible)
      .map((a) => ({ name: (a.querySelector('.slCharBuildName')?.textContent || '').trim(), button: a.querySelector('button.slCharBuildBtn') }))
      .filter((b) => b.name && b.button);
  }

  async function doPoints() {
    if (!(await openStatus())) { log('Não consegui abrir o Status.'); return; }
    await sleep(500);

    const builds = readBuilds();
    const names = builds.map((b) => b.name);
    if (names.length && JSON.stringify(names) !== JSON.stringify(cfg.knownBuilds)) {
      cfg.knownBuilds = names; saveCfg(); renderBuildSelect();
    }

    const free = readFreePoints();
    if (free < Math.max(1, cfg.minPoints)) { await closePanels(); return; }
    if (!builds.length) { log('Nenhuma build encontrada no Status.'); await closePanels(); return; }

    const chosen = builds.find((b) => norm(b.name) === norm(cfg.buildName))
      || builds.find((b) => isPreferred(b.name)) || builds[0];
    // "Usar build" só preenche o rascunho (nada é gasto); o "Confirmar (N)" do rascunho distribui.
    click(chosen.button);
    const confirm = await waitFor(() => { const b = visQ('button.slCharDraftOk'); return b && !b.disabled ? b : null; }, 5000);
    if (!confirm) { log(`A build "${chosen.name}" não preencheu os pontos.`); await closePanels(); return; }
    await sleep(400);
    click(confirm);
    // Deu certo quando o rascunho some (o jogo só limpa o rascunho depois de gravar os pontos).
    const ok = await waitFor(() => !visQ('.slCharDraft'), 6000);
    log(ok ? `Distribuí ${free} ponto(s) pela build "${chosen.name}".` : `Cliquei em Confirmar na build "${chosen.name}", mas os pontos não foram gravados.`);
    await sleep(800);
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // 2) Equipar melhores
  // ---------------------------------------------------------------------------
  async function doEquip() {
    try { localStorage.setItem(CRITERION_KEY, String(cfg.criterion)); } catch { /* ok */ }
    if (!(await openInventory())) { log('Não consegui abrir o Inventário.'); return; }
    await sleep(400);

    const openBtn = invOpen();
    const before = new Set(buttons().filter((b) => norm(b.innerText) === 'equipar melhores'));
    click(openBtn);

    // Diálogo "Equipar melhores": o botão de aplicar é outro "Equipar melhores", que liga
    // quando a prévia acha peças melhores. Se ficar desligado, já está tudo no melhor.
    const dialog = await waitFor(() => {
      const d = document.querySelector('.slInvBest');
      return d && visible(d) ? d : null;
    }, 4000);
    const apply = await waitFor(() => {
      const root = dialog || document;
      return buttons(root).find((b) => norm(b.innerText) === 'equipar melhores' && !before.has(b) && b !== openBtn);
    }, 4000);

    if (!apply) { log('Diálogo "Equipar melhores" não abriu.'); await closePanels(); return; }

    const enabled = await waitFor(() => (!apply.disabled ? apply : null), 6000);
    if (enabled) {
      await sleep(300);
      click(enabled);
      log('Equipei peças melhores.');
    }
    await sleep(800);
    pressKey('Escape', 'Escape'); // fecha o diálogo, se ainda estiver aberto
    await sleep(300);
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // 2a) Forja: encanta só as peças VESTIDAS e só quando a tentativa é "Garantido"
  //     (100%, até +5). Acima disso a falha gasta a pedra: isso fica com o jogador.
  // ---------------------------------------------------------------------------
  const forgeOpen = () => visQ('.slForgeTabs');
  const openForge = () => openFromGameMenu('forge', /(^|\s)cacador$/, forgeOpen, null);
  const forgeList = () => document.querySelector('.slForgeList');
  const forgeIdle = () => { const l = forgeList(); return l && l.getAttribute('aria-busy') !== 'true' ? l : null; };
  const forgeItems = () => [...(forgeList() ? forgeList().querySelectorAll('.slForgeTile, .slForgeRow') : [])].filter(visible);
  const forgeKey = (b) => b.getAttribute('aria-label') || b.title || norm(b.innerText);

  // Filtros da lista: "Mostrar: Só vestidas" (select nativo) + chip "Só as que ainda sobem".
  function setForgeFilters(eligible = true) {
    let changed = false;
    for (const sel of document.querySelectorAll('.slForgeFilterPanel select')) {
      const opt = [...sel.options].find((o) => norm(o.textContent) === 'so vestidas');
      if (opt && sel.value !== opt.value) {
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      }
    }
    const chip = document.querySelector('.slForgeEligible');
    if (eligible && chip && chip.getAttribute('aria-pressed') !== 'true') { chip.click(); changed = true; }
    return changed;
  }

  async function doEnchant() {
    if (!(await openForge())) { log('Não consegui abrir a Forja.'); await closePanels(); return; }
    await sleep(500);
    const tab = document.querySelector('button.slForgeTab[data-tab="enchant"]');
    if (tab && !tab.classList.contains('slForgeTabOn')) { click(tab); await sleep(700); }

    // Sem pedra de encanto: nem mexe na lista.
    const stoneEl = visQ('.slForgeCoinStone b');
    if (stoneEl && Number(String(stoneEl.innerText).replace(/\D/g, '') || 0) === 0) { await closePanels(); return; }

    if (setForgeFilters()) await sleep(900);
    await waitFor(forgeIdle, 5000);
    await sleep(400);

    const done = [];
    const skipped = new Set();
    let stop = '';
    for (let guard = 0; guard < 40; guard++) {
      const item = forgeItems().find((b) => !skipped.has(forgeKey(b)));
      if (!item) {
        // Nada nesta página: passa para a próxima ("›" do paginador), se houver.
        const next = [...document.querySelectorAll('.slForgePager button.slPagBtn')].filter(visible).pop();
        if (next && !next.disabled && /›/.test(next.innerText)) {
          click(next);
          await sleep(900);
          await waitFor(forgeIdle, 4000);
          continue;
        }
        break;
      }
      const key = forgeKey(item);
      if (item.getAttribute('aria-pressed') !== 'true') { click(item); await sleep(800); }
      const card = await waitFor(() => visQ('.slForgeAttempt'), 3000);
      const txt = norm(card ? card.innerText : '');
      if (!card || card.classList.contains('slForgeMaxed') || !card.classList.contains('slForgeAttemptSafe') || !/garantido/.test(txt)) {
        skipped.add(key); // já passou do +5 seguro (ou no máximo): não arrisca
        continue;
      }
      if (/sem pedra/.test(txt)) { stop = 'acabou a pedra de encanto'; break; }
      if (/faltam .* de ouro/.test(txt)) { stop = 'falta ouro'; break; }
      const go = card.querySelector('button.slForgeGo');
      if (!go || go.disabled) { skipped.add(key); continue; }
      const target = ((card.closest('.slForgeStage') || document).querySelector('.slForgeNew') || {}).innerText || '';
      click(go);
      done.push(`${key.split(' · ')[0]} ${String(target).trim()}`.trim());
      await sleep(jitter(1800));
      await waitFor(forgeIdle, 4000);
    }
    if (done.length) log(`Forja: encantei ${done.length}x (${done.join(', ')})` + (stop ? ` — parei: ${stop}.` : '.'));
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // 2b) Forja → Imbuir: nos slots vazios ou expirados das peças VESTIDAS, aplica o
  //     nível I do primeiro imbuimento da lista que tiver material. Nunca usa o
  //     cristal, nunca troca um imbuimento ativo (o jogo destrói o antigo) e para
  //     se o ouro cair abaixo da reserva da loja.
  //     shortcut: não olha o limite de soma de cada efeito; no nível I ele fica longe. Rever se usar II/III.
  // ---------------------------------------------------------------------------
  const imbModal = () => visQ('.slImbModal:not(.slBatModal)'); // .slBatModal é o "encantar em lote"
  const imbSlots = () => [...((visQ('.slForgeStage') || document.createElement('div')).querySelectorAll('.slImbSlot'))];
  function imbGold(m) {
    // Linhas "tem / precisa": materiais e, por último, o ouro. Sem leitura, devolve 0/0 (cai na reserva e para).
    const last = [...m.querySelectorAll('.slImbMats .slImbMatNum:not(.slImbMatHead)')].filter((e) => e.innerText.includes('/')).pop();
    const [have, need] = last ? last.innerText.split('/').map(num) : [0, 0];
    return { have, need };
  }

  // Devolve o nome aplicado, 'ouro' (parar tudo) ou '' (nenhum da lista tem material).
  async function pickImbue(m, order) {
    for (const want of order) {
      const opt = [...m.querySelectorAll('.slImbTypes button.slImbOpt')]
        .find((b) => !b.disabled && norm(b.querySelector('b')?.innerText) === want);
      if (!opt) continue;
      const name = opt.querySelector('b').innerText.trim();
      click(opt);
      const tier = await waitFor(() => m.querySelector('.slImbTiers button.slImbTier'), 2000);
      if (!tier) continue;
      click(tier); // o primeiro é o nível I
      if (!(await waitFor(() => m.querySelector('button.fgxModalGo'), 2000))) continue;
      const crystal = m.querySelector('input.slImbSwitchIn');
      if (crystal && crystal.checked) { click(crystal); await sleep(300); }
      const gold = imbGold(m);
      if (gold.have - gold.need < cfg.shopGoldReserve) return 'ouro';
      const go = m.querySelector('button.fgxModalGo');
      if (go && !go.disabled) { click(go); return name; }
      // Botão travado = falta material deste: volta ao passo 1 e tenta o próximo da lista.
      const back = m.querySelector('.slImbSteps button.slImbStep');
      if (!back) break;
      click(back);
      if (!(await waitFor(() => m.querySelector('.slImbTypes'), 2000))) break;
    }
    return '';
  }

  async function doImbue() {
    const order = String(cfg.imbueOrder || '').split(',').map(norm).filter(Boolean);
    if (!order.length) return;
    if (!(await openForge())) { log('Não consegui abrir a Forja.'); await closePanels(); return; }
    await sleep(500);
    const tab = document.querySelector('button.slForgeTab[data-tab="imbue"]');
    if (!tab) { await closePanels(); return; }
    if (!tab.classList.contains('slForgeTabOn')) { click(tab); await sleep(700); }
    if (setForgeFilters(false)) await sleep(900); // "Só as que ainda sobem" é do Encantar
    await waitFor(forgeIdle, 5000);
    await sleep(400);

    const done = [];
    let stop = '';
    for (const key of forgeItems().map(forgeKey)) { // as vestidas cabem na 1ª página
      const item = forgeItems().find((b) => forgeKey(b) === key);
      if (!item) continue;
      if (item.getAttribute('aria-pressed') !== 'true') { click(item); await sleep(800); }
      for (let i = 0; i < imbSlots().length && !stop; i++) {
        const row = imbSlots()[i];
        const expired = row.classList.contains('slImbSlotExpired');
        if (!expired && !row.classList.contains('slImbSlotEmpty')) continue; // ativo: não mexe
        // Expirado: "Escolher outro" (o "Renovar" repete o nível antigo, que pode ser II/III).
        const open = [...row.querySelectorAll('.slImbActs button')][expired ? 1 : 0];
        if (!open || open.disabled) continue;
        click(open);
        const m = await waitFor(imbModal, 3000);
        if (!m) continue;
        const name = await pickImbue(m, order);
        if (!name || name === 'ouro') {
          const x = m.querySelector('button.slFechar');
          if (x) click(x);
          await sleep(400);
          stop = name === 'ouro' ? 'ouro na reserva' : 'sem material da lista';
          break;
        }
        await waitFor(() => !imbModal(), 6000);
        await sleep(800);
        const after = imbSlots()[i];
        const ok = after && !after.classList.contains('slImbSlotEmpty') && !after.classList.contains('slImbSlotExpired');
        done.push(`${name} I em ${key.split(' · ')[0]}${ok ? '' : ' (falhou)'}`);
      }
      if (stop) break;
    }
    if (done.length) log(`Imbuimento: ${done.join(', ')}` + (stop ? ` — parei: ${stop}.` : '.'));
    else if (stop) log(`Imbuimento: nada feito (${stop}).`);
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // 2c) Teste de promoção: no limite do rank ("Promoção necessária" no HUD), abre o painel
  //     Promoção (.prm) e clica em "Iniciar teste" (button.prmStart). Tentar é grátis e não tira
  //     EXP; as poções seguem a Auto-Poção do jogo. Espera o resultado e fecha o aviso.
  // ---------------------------------------------------------------------------
  let promoAt = 0; // início da última tentativa: a morte no teste não conta na trava de morte
  const atRankCap = () => [document.querySelector('.slHudCard'), document.querySelector('section.slStripAuto'),
    ...document.querySelectorAll('[aria-label*="romo"]')]
    .some((el) => el && /promocao necessaria/.test(norm(`${el.innerText || ''} ${el.getAttribute('aria-label') || ''}`)));
  const promoOpen = () => visQ('.prm');
  const promoResult = () => [...document.querySelectorAll('.slHudPopupWin, .slHudPopupLoss, .slHudPopupEnded')]
    .find((p) => visible(p) && /promovido|reprovado|teste/.test(norm(p.innerText))) || null;

  async function doPromotion() {
    // Aviso do jogo ao chegar no limite: "Abrir promoção" já abre o painel.
    const notice = visQ('.slPromoNotice');
    const openBtn = notice && buttons().find((b) => visible(b) && /^abrir promocao\b/.test(norm(b.innerText)));
    if (openBtn) { click(openBtn); await sleep(600); }
    if (!(await openFromGameMenu('promotion', /(^|\s)cacador$/, promoOpen, null))) {
      log('Promoção: não consegui abrir o painel.');
      await closePanels();
      return;
    }
    await waitFor(() => visQ('.prm .prmTest, .prm .prmMax'), 5000); // o painel carrega o estado do servidor
    const start = visQ('.prm .prmTest.ready button.prmStart');
    if (!start || start.disabled) { await closePanels(); return; } // nível ainda abaixo do teste, morto ou em chefe
    const title = (visQ('.prm .prmTitle')?.textContent || 'teste de promoção').trim();
    promoAt = Date.now();
    click(start);
    log(`Promoção: comecei o ${title.toLowerCase()}.`);
    // A luta dura até ~4 min (fúria) mais o tempo de morrer ou vencer; o loop fica parado aqui.
    const res = await waitFor(promoResult, 8 * 60000, 1000);
    if (!res) { log('Promoção: não vi o resultado do teste.'); return; }
    const won = /promovido/.test(norm(res.innerText));
    log(won ? 'Promoção: passei no teste!' : `Promoção: reprovado; tento de novo em ${cfg.promoEveryMin} min.`);
    const close = buttons(res).find((b) => /^fechar\b/.test(norm(b.innerText)));
    if (close) click(close);
    await sleep(3000); // o jogo leva de volta para a cidade
  }

  // ---------------------------------------------------------------------------
  // 3) Exército: "Montar melhor time"
  // ---------------------------------------------------------------------------
  async function doTeam() {
    if (!(await openArmy())) { log('Não consegui abrir o Exército.'); await closePanels(); return; }
    await sleep(400);
    // Se o painel abriu em outra aba (Exército/Expedições), volta para "Time".
    if (!armyBestBtn()) {
      const tab = armyTab('team', /^time\b/);
      if (tab) { click(tab); await waitFor(armyBestBtn, 2500); }
    }
    const best = armyBestBtn();
    if (!best) { log('Botão "Montar melhor time" não apareceu.'); await closePanels(); return; }
    if (best.disabled) log('Time já é o melhor.');
    else { click(best); log('Montei o melhor time do Exército.'); await sleep(1200); }
    if (cfg.shadowTrainee) for (const slot of [6, 5].slice(0, cfg.traineeSlots === 1 ? 1 : 2)) await trainSlot(slot);
    if (cfg.shadowGear) await gearTeam();
    await closePanels();
  }

  // Cards do time (aba Time, quadro .slShTeam: vaga 1 em campo e vagas 2–6): .slShTCard com o número
  // da vaga em .slShTCardSlot; vaga vazia = .slShTCardEmpty.
  const teamCard = (slot) => [...document.querySelectorAll('.slShTeam .slShTCard')]
    .find((c) => norm(c.querySelector('.slShTCardSlot')?.textContent) === String(slot));
  const teamSideBtn = (label) => waitFor(() => [...document.querySelectorAll('.slShTeamSide button')]
    .find((b) => visible(b) && norm(b.innerText) === label), 2000);

  // Multiplicadores fixos da sombra que aparecem no card (wiki: rank, Desperta +50%, Monarca +5%).
  // O nível não entra: ele sobe sozinho no time.
  // shortcut: a origem do corpo (×1 a ×2) e o Potencial (até +35%) não aparecem na lista de escolha
  // e ficam de fora da conta.
  const RANK_MULT = { normal: 1, elite: 1.25, cavaleiro: 1.6, 'cavaleiro de elite': 2, general: 2.6, marechal: 3.3, 'grande marechal': 4.2 };
  function shadowMult(el) {
    const rank = norm(el.querySelector('.slShRank')?.textContent).replace(/[\d.,]/g, '').trim();
    return (RANK_MULT[rank] || 1) * (el.querySelector('.slShAwake') ? 1.5 : 1) * (el.querySelector('.slShMonarch') ? 1.05 : 1);
  }

  // Vagas de treino: o "Montar melhor time" olha só o poder de agora, então uma sombra de nível
  // baixo com multiplicadores melhores nunca entra para upar. Troca a vaga (6, e a 5 com 2 vagas)
  // pela de fora do time com o maior multiplicador (10% acima da que sai). As vagas 5 e 6 quase
  // nunca vão a campo: não levam dano, ganham EXP e só usam o especial.
  async function trainSlot(slot) {
    const last = teamCard(slot);
    if (!last || last.classList.contains('slShTCardEmpty')) return; // time incompleto: o "Montar melhor time" resolve
    const outMult = shadowMult(last);
    const outName = norm(last.querySelector('.slShTCardName')?.textContent);
    click(last);
    const rm = await teamSideBtn('tirar do time');
    if (!rm) return;
    click(rm);
    const empty = await waitFor(() => (teamCard(slot)?.classList.contains('slShTCardEmpty') ? teamCard(slot) : null), 3000);
    if (!empty) return;
    click(empty);
    await waitFor(() => document.querySelector('.slShSwap .slShSwapCard'), 4000);
    const cards = [...document.querySelectorAll('.slShSwap .slShSwapCard')];
    const nameOf = (el) => (el.querySelector('.slShSwapName')?.textContent || 'sombra').trim();
    const pick = cards
      .map((el) => ({ el, mult: shadowMult(el), power: num(el.querySelector('.slShPower')?.textContent) }))
      .filter((c) => c.mult >= outMult * 1.1)
      .sort((a, b) => b.mult - a.mult || b.power - a.power)[0];
    if (pick) { // a lista do jogo já esconde as sombras fora do seu comando
      click(pick.el);
      await waitFor(() => !teamCard(slot)?.classList.contains('slShTCardEmpty'), 3000);
      log(`Sombras: ${nameOf(pick.el)} entrou na vaga ${slot} para treinar (×${pick.mult.toFixed(2)} contra ×${outMult.toFixed(2)}).`);
      return;
    }
    // Sem sombra melhor: devolve a mesma sombra à vaga (o "Montar melhor time" desfaria a outra vaga de treino).
    const same = outName && cards.find((el) => norm(nameOf(el)) === outName);
    if (same) {
      click(same);
      await waitFor(() => !teamCard(slot)?.classList.contains('slShTCardEmpty'), 3000);
      return;
    }
    const cancel = [...document.querySelectorAll('.slShSwap button')].find((b) => visible(b) && norm(b.innerText) === 'cancelar');
    if (cancel) { click(cancel); await sleep(400); }
    const best = await waitFor(() => { const b = armyBestBtn(); return b && !b.disabled ? b : null; }, 2000);
    if (best) { click(best); await sleep(1200); }
  }

  // "Equipar melhores" de cada sombra do time (só funciona com a sombra no time).
  async function gearTeam() {
    let done = 0;
    for (let slot = 1; slot <= 6; slot++) {
      const card = teamCard(slot);
      if (!card || card.classList.contains('slShTCardEmpty')) continue;
      click(card);
      const btn = await waitFor(() => [...document.querySelectorAll('.slShTeamSide section.slShEquip button')]
        .find((b) => visible(b) && norm(b.innerText) === 'equipar melhores'), 2000);
      if (!btn || btn.disabled) continue;
      click(btn);
      done++;
      await sleep(jitter(800));
    }
    if (done) log(`Sombras: rodei "Equipar melhores" em ${done} sombra(s) do time.`);
  }

  // ---------------------------------------------------------------------------
  // 3a) Recompensas: Missões, Recompensa Diária, Correio e Expedições de Sombras
  // ---------------------------------------------------------------------------
  const visQ = (sel) => [...document.querySelectorAll(sel)].find(visible) || null;
  const msnOpen = () => visQ('.slMsnDaily, .slMsnJourney, .slMsnCards');
  const dailyOpen = () => visQ('.drwToday');
  const mailOpen = () => visQ('.slMailClaimAll, .slMailSummary');
  const passOpen = () => visQ('.bp');
  const colOpen = () => visQ('.slCol');
  const rewardsPanelOpen = () => msnOpen() || dailyOpen() || mailOpen() || passOpen();
  const openMissions = () => openFromGameMenu('missions', /(^|\s)cacador$/, msnOpen, ['j', 'KeyJ']);
  const openMail = () => openFromGameMenu('mail', /(^|\s)social$/, mailOpen, null);
  async function openDaily() {
    if (dailyOpen()) return true;
    const chatBtn = visQ('button.slChatDaily'); // botão "DIÁRIA" do chat
    if (chatBtn) { click(chatBtn); if (await waitFor(dailyOpen, 3000)) return true; }
    return openFromGameMenu('daily', /(^|\s)aventura$/, dailyOpen, null);
  }

  async function doMissions() {
    if (!(await openMissions())) { log('Não consegui abrir as Missões.'); await closePanels(); return; }
    await sleep(600);
    let n = 0;
    // Abas Jornada e Objetivos diários (09/12). Na Jornada só o passo aberto mostra o Resgatar
    // e, depois de cada resgate, o próximo passo pronto fica fechado: abre ele e repete.
    const claimBtn = () => buttons(document).find((x) => !x.disabled && x.closest('.slMsn')
      && /^resgatar\b/.test(norm(x.innerText))) || null;
    const msnTab = (re) => [...document.querySelectorAll('.slMsn [role=tab]')].find((x) => re.test(norm(x.innerText))) || null;
    for (const re of [/^jornada/, /^objetivos/]) {
      const t = msnTab(re);
      if (t && !t.classList.contains('slTabOn')) {
        if (!t.querySelector('.slMsnBadge')) continue; // o contador da aba só aparece com algo para resgatar
        click(t);
        if (!(await waitFor(() => msnTab(re)?.classList.contains('slTabOn'), 1500))) continue;
        await sleep(300);
      }
      for (let i = 0; i < 12; i++) {
        let b = claimBtn();
        if (!b) {
          const head = document.querySelector('.slMsn li.slMsnStep.is-ready:not(.is-open) button.slMsnStepHead');
          if (!head) break;
          click(head);
          if (!(b = await waitFor(claimBtn, 1500))) break;
        }
        click(b); n++;
        await sleep(jitter(1100));
      }
    }
    if (n) log(`Missões: resgatei ${n} recompensa(s).`);
    await closePanels();
  }

  async function doDaily() {
    if (!(await openDaily())) { await closePanels(); return; } // diária pode não existir (nível baixo / pausada)
    await sleep(500);
    const b = visQ('button.drwClaim');
    if (b && !b.disabled) {
      click(b);
      log('Recompensa Diária resgatada (vai para o Correio).');
      await sleep(1500);
      mailSoon = Date.now() + 45000; // a correspondência chega em seguida: volta ao Correio em ~1 min
    }
    await closePanels();
  }

  async function doMail() {
    if (!(await openMail())) { log('Não consegui abrir o Correio.'); await closePanels(); return; }
    // O botão fica desligado enquanto a lista carrega: espera ele ligar (ou desiste em 6 s = nada a reivindicar).
    const b = await waitFor(() => {
      const x = visQ('button.slMailClaimAll');
      return x && !x.disabled && !/reivindicando/.test(norm(x.innerText)) ? x : null;
    }, 6000);
    await sleep(500);
    if (b && !b.disabled) {
      click(b);
      await waitFor(() => visQ('.slMailResult'), 5000);
      const r = visQ('.slMailResult');
      log('Correio: reivindiquei tudo.' + (r && r.classList.contains('slMailResultWarn') ? ' (mochila cheia: parte ficou lá)' : ''));
      await sleep(800);
    }
    await closePanels();
  }

  // Passe do Reino (09/12): a Honra vem da caça; na aba Trilha, "Resgatar tudo (N)" pega os prêmios liberados.
  const openPass = () => openFromGameMenu('passe-reino', /(^|\s)eventos$/, passOpen, null);
  async function doPass() {
    if (!(await openPass())) { await closePanels(); return; } // passe fora da temporada: o item some do menu
    const trilha = await waitFor(() => [...document.querySelectorAll('.bpAbas [role=tab]')].find((x) => /^trilha/.test(norm(x.innerText))), 3000);
    if (trilha && !trilha.classList.contains('slTabOn')) { click(trilha); await sleep(400); }
    const b = await waitFor(() => { const x = visQ('.bpBarraTrilha button'); return x && !x.disabled ? x : null; }, 2500);
    if (b) {
      const n = (norm(b.innerText).match(/\((\d+)\)/) || [])[1] || '?';
      click(b);
      await sleep(1500);
      log(`Passe do Reino: resgatei ${n} prêmio(s).`);
    }
    await closePanels();
  }

  // Coleções (09/12): "Registrar todos · N" abre a lista das peças que preenchem um registro e as consome.
  // O jogo nunca põe as vestidas (caçador e sombras) nem as travadas, e deixa de fora por padrão as
  // Lendárias ou melhores, as encantadas, as com gema e as de presente. A extensão não mexe nessa escolha.
  const openCollections = () => openFromGameMenu('collections', /(^|\s)cacador$/, colOpen, ['l', 'KeyL']);
  async function doCollections() {
    if (!(await openCollections())) { await closePanels(); return; } // Coleções fora do ar neste servidor
    const auto = await waitFor(() => visQ('button.slColAutoBtn'), 4000); // só aparece com registro pronto
    if (auto) {
      click(auto);
      const go = await waitFor(() => findButton((t, x) => /^registrar \d+$/.test(t) && !x.disabled), 6000);
      if (go) {
        const n = norm(go.innerText).match(/\d+/)[0];
        click(go);
        await sleep(1500);
        log(`Coleções: registrei ${n} peça(s) no Arsenal.`);
      } else {
        const later = findButton((t) => t === 'agora nao'); // nada além das protegidas
        if (later) { click(later); await sleep(400); }
      }
    }
    await closePanels();
  }

  // Expedições: aba "Expedições" do Exército. Coleta as que voltaram e manda Sombras
  // do ARMAZÉM (nunca as do time) para as vagas livres, no destino mais alto que a
  // Sombra aguenta (o jogo desliga o "Enviar Sombra" quando ela é fraca demais).
  async function closeExpReport() {
    const modal = await waitFor(() => visQ('.slShExReportModal'), 2500);
    if (!modal) return;
    const box = modal.closest('[role="dialog"], .slModal') || modal.parentElement || modal;
    const close = buttons(box).find((x) => /^(fechar|ok|entendi|continuar)\b/.test(norm(x.innerText)));
    if (close) click(close); else pressKey('Escape', 'Escape');
    await sleep(500);
  }

  function expSlots() {
    const pill = [...document.querySelectorAll('.slShExPill')].filter(visible)
      .map((p) => norm(p.innerText).match(/em expedicao\s*(\d+)\s*\/\s*(\d+)/)).find(Boolean);
    return pill ? { away: Number(pill[1]), total: Number(pill[2]) } : null;
  }
  const expSend = () => visQ('button.slShExSend');

  async function doExpeditions() {
    if (!(await openArmy())) { log('Não consegui abrir o Exército.'); await closePanels(); return; }
    await sleep(400);
    if (!expSlots()) {
      const tab = armyTab('expedition', /^expedicoes\b/);
      if (!tab) { await closePanels(); return; } // nível baixo ou expedição desligada
      click(tab);
      await waitFor(expSlots, 3000);
    }
    if (!expSlots()) { await closePanels(); return; }
    await sleep(500);

    const collect = findButton((t) => /^coletar tudo\b/.test(t));
    if (collect) {
      click(collect);
      log('Expedições: coletei as que voltaram.');
      await closeExpReport();
      await sleep(600);
    }

    // Filtro "Fora do time" (antes "Armazém") para nunca mandar Sombra do time.
    const storTab = findButton((t) => /^(fora do time|armazem)\b/.test(t));
    if (storTab) { click(storTab); await sleep(500); }

    let sent = 0;
    const tried = new Set();
    for (let guard = 0; guard < 8; guard++) {
      const s = expSlots();
      if (!s || s.away >= s.total) break;
      const cand = [...document.querySelectorAll('.slShExCand')].filter(visible)
        .find((c) => !tried.has(c.dataset.uid) && /fora do time|armazem/.test(norm(c.innerText)));
      if (!cand) break;
      tried.add(cand.dataset.uid);
      click(cand);
      await sleep(900);
      let send = expSend();
      const ok = () => { send = expSend(); return send && !send.disabled; };
      // Tenta as dificuldades do destino atual (da mais difícil para a mais fácil);
      // se nenhuma servir, tenta os outros destinos abertos, do mais alto para o mais baixo.
      async function tryDifs() {
        const difs = [...document.querySelectorAll('.slShExDifs button.slShExSeg')].filter((b) => visible(b) && !b.disabled);
        for (const d of difs.reverse()) {
          click(d);
          await sleep(900);
          if (ok()) return true;
        }
        return false;
      }
      if (!ok() && !(await tryDifs())) {
        const gates = [...document.querySelectorAll('.slShExGates button')].filter((b) => visible(b) && !b.disabled);
        for (const g of gates.reverse()) {
          click(g);
          await sleep(900);
          if (ok() || (await tryDifs())) break;
        }
      }
      if (!send || send.disabled) continue; // fraca demais para qualquer destino aberto
      click(send);
      sent++;
      await sleep(jitter(1400));
    }
    if (sent) log(`Expedições: mandei ${sent} Sombra(s) de fora do time.`);
    // Volta o Exército para a aba "Time" (o "Montar melhor time" depende dela).
    const teamTab = armyTab('team', /^time\b/);
    if (teamTab) { click(teamTab); await sleep(300); }
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // 3b) Talentos: segue o plano da build (talent-plans.js, gerado da wiki oficial)
  // ---------------------------------------------------------------------------
  // A árvore é um SVG: cada nó é um g.slTalNode com data-senda, data-estado
  // (complete | progress | available | locked), data-fechado (escolha/ramo fechado)
  // e o rótulo "a/b" ou "MAX". Desde 30/11 o clique no nó monta um plano (section.slTalPlano):
  // uma li.slTalPlanoLinha por talento com − "a/b" + (.slTalPasso), modo Cheio/Mínimo
  // (button.slTalPlanoModo), Limpar e "Confirmar (N)" (button.slTalInvestir). Nada é gasto antes de confirmar.
  const PLANS = window.__lvlTalentPlans || null;
  const TREE_OF = window.__lvlTalentTree || {};
  const TAL_NAME = window.__lvlTalentName || {};
  const TAL_COST = window.__lvlTalentCost || {};
  const CLASS_TREES = ['guerreiro', 'assassino', 'mago', 'arqueiro', 'healer'];

  const talTabs = () => [...document.querySelectorAll('.slTalTab')].filter(visible);
  const talOpen = () => (talTabs().length ? talTabs()[0] : null);
  const openTalents = () => openFromGameMenu('talents', /(^|\s)cacador$/, talOpen, ['k', 'KeyK']);

  // Pontos para gastar: o título das abas diz "N ponto(s) para gastar" (os pontos valem para todas).
  function talPoints() {
    for (const t of talTabs()) {
      const m = norm(t.getAttribute('title') || '').match(/(\d+) ponto/);
      if (m) return Number(m[1]);
    }
    return 0;
  }
  const talClass = () => {
    const t = talTabs().map((b) => b.dataset.senda).find((s) => CLASS_TREES.includes(s));
    return t || null;
  };

  function talNode(id) {
    for (const g of document.querySelectorAll('g.slTalNode')) {
      const img = g.querySelector('image.slTalSprite');
      const href = (img ? img.getAttribute('href') || '' : '').split('?')[0];
      if (href.endsWith(`/${id}.png`)) return g;
    }
    return null;
  }
  function talLevel(g) {
    if (!g) return null;
    if (g.getAttribute('data-estado') === 'complete') return 99;
    const lbl = g.querySelector('.slTalLevel');
    const m = (lbl ? lbl.textContent : '').match(/(\d+)\s*\/\s*\d+/);
    if (m) return Number(m[1]);
    return g.getAttribute('data-estado') === 'progress' ? 1 : 0;
  }

  // Uma aba pode mostrar mais de uma senda (a da classe vem junto com a Fundação),
  // então procura o nó na aba aberta e, se não estiver, passa pelas outras abas.
  async function talFind(id) {
    let g = talNode(id);
    if (g) return g;
    const tree = TREE_OF[id];
    const tabs = talTabs();
    const ordered = [...tabs.filter((b) => b.dataset.senda === tree), ...tabs.filter((b) => b.dataset.senda !== tree)];
    for (const tab of ordered) {
      if (tab.getAttribute('aria-selected') === 'true') continue;
      click(tab);
      g = await waitFor(() => talNode(id), 1500);
      if (g) { await sleep(250); return talNode(id); }
    }
    return null;
  }

  // Linha do plano do jogo para o talento (o ícone usa o mesmo sprite do nó).
  const talLine = (id) => [...document.querySelectorAll('li.slTalPlanoLinha')].find((li) =>
    (li.querySelector('img.slTalPlanoIco')?.getAttribute('src') || '').split('?')[0].endsWith(`/${id}.png`)) || null;
  const talLineLevel = (li) => Number(((li && li.querySelector('.slTalPasso output')?.textContent) || '').match(/(\d+)\s*\//)?.[1] || 0);
  const talPlanShown = () => { const s = document.querySelector('section.slTalPlano'); return s && !s.hidden ? s : null; };
  async function talClearPlan() {
    const b = document.querySelector('button.slTalPlanoLimpar');
    if (talPlanShown() && b && !b.disabled) { b.click(); await waitFor(() => !talPlanShown(), 1500); }
  }

  // O jogo ignora o clique num nó depois que a árvore foi arrastada, até o próximo pointerdown: manda um antes.
  function talTap(g) {
    const r = g.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: 1, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
    g.dispatchEvent(new PointerEvent('pointerdown', o));
    g.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 }));
    g.dispatchEvent(new MouseEvent('click', o));
  }

  // Sobe o talento até `target` pelo plano do jogo: clique no nó, modo Mínimo (+1 nível e só o caminho
  // obrigatório), + até o nível do passo e Confirmar. Devolve o nível novo, 'faltam' ou null (travado/recusado,
  // com o motivo em talWhy).
  let talWhy = '';
  async function talLearn(g, id, lvl, target) {
    talTap(g);
    let li = await waitFor(() => talLine(id), 2000);
    const min = [...document.querySelectorAll('button.slTalPlanoModo')].find((b) => /^minimo/.test(norm(b.textContent)));
    if (li && min && !min.disabled && min.getAttribute('aria-pressed') !== 'true') {
      min.click();
      await waitFor(() => min.getAttribute('aria-pressed') === 'true', 1000);
      li = talLine(id);
    }
    while (li && talLineLevel(li) < target) {
      const plus = [...li.querySelectorAll('.slTalPasso button')].pop(); // − vem antes do +
      if (!plus || plus.disabled) break; // o jogo desliga o + quando faltam pontos
      const before = talLineLevel(li);
      plus.click();
      if (!(await waitFor(() => talLineLevel(talLine(id)) > before, 1000))) break;
      li = talLine(id);
    }
    const inv = document.querySelector('button.slTalInvestir');
    if (!li || talLineLevel(li) <= lvl || !inv || inv.disabled) {
      // Nota do jogo: "Talento: motivo", "Faltam N ponto(s)..." ou "X pede mais N ponto(s) investidos...".
      const note = (document.querySelector('.slTalPlano .slTalMotivo')?.textContent || '').trim();
      await talClearPlan();
      if (/^faltam/.test(norm(note))) return 'faltam';
      talWhy = note.replace(/^[^:]+:\s*/, '') || (li ? 'o jogo não liberou o Confirmar' : 'o jogo não abriu o plano');
      return null;
    }
    inv.click();
    // O plano só some quando o servidor aceita; recusado, ele fica na tela.
    const ok = await waitFor(() => !talPlanShown() && talLevel(talNode(id)) > lvl, 6000, 200);
    if (!ok) { await talClearPlan(); talWhy = 'o jogo recusou o Confirmar'; return null; }
    return talLevel(talNode(id));
  }

  function talPlanFor(cls) {
    const list = PLANS && PLANS[cls];
    if (!list || !list.length) return null;
    const want = cfg.talentBuild || cfg.buildName;
    return list.find((p) => norm(p.build) === norm(want)) || list.find((p) => isPreferred(p.build)) || list[0];
  }

  async function doTalents() {
    if (!PLANS) return;
    // Só abre a árvore quando há pontos: o HUD marca o menu com "pontos" pendentes,
    // mas o jeito garantido é ler o título das abas com o painel aberto.
    if (!(await openTalents())) { log('Não consegui abrir os Talentos.'); await closePanels(); return; }
    await sleep(500);
    let points = talPoints();
    const cls = talClass();
    const plan = cls && talPlanFor(cls);
    if (!plan) { log('Não achei o plano de talentos da classe.'); await closePanels(); return; }
    if (cfg.talentPlanSeen !== plan.build) { cfg.talentPlanSeen = plan.build; saveCfg(); renderTalentSelect(); }
    if (points < 1) { await closePanels(); return; }
    await talClearPlan(); // plano que ficou de outra vez (manual ou recusado)

    const learned = [];
    // Passos que o jogo não deixa aprender, agrupados pelo motivo (pré-requisito, ramo, escolha, nível...).
    const blocked = new Map();
    const block = (name, why) => { const l = blocked.get(why) || []; if (!l.includes(name)) l.push(name); blocked.set(why, l); };
    let stop = '';
    for (const step of plan.passos) {
      if (points < 1) break;
      const [id, lvlStr] = step.split(':');
      const target = Number(lvlStr);
      const g = await talFind(id);
      if (!g) continue;
      const lvl = talLevel(g);
      if (lvl >= target) continue;
      const name = TAL_NAME[id] || id;
      const shut = g.getAttribute('data-fechado'); // choice | branch: só "Trocar caminhos" reabre
      if (shut) { block(name, shut === 'choice' ? 'escolhi outro talento do grupo' : 'caminho fora dos escolhidos'); continue; }
      if (g.getAttribute('data-estado') === 'locked') { block(name, 'trancado na árvore (pré-requisito, nível ou talento vizinho)'); continue; }
      // Sem pontos para o custo deste nível: guarda os pontos para ele (a ordem do plano importa,
      // ex.: Estilhaçar antes da Fundação), em vez de gastar em outro passo.
      const cost = TAL_COST[id] || 1;
      if (points < cost) { stop = `faltam pontos para ${name} (custa ${cost}, tenho ${points})`; break; }
      const got = await talLearn(g, id, lvl, target);
      if (got === 'faltam') { stop = `faltam pontos para ${name}`; break; }
      // Com pontos suficientes e mesmo assim não subiu: passo travado, segue para o próximo.
      if (!got) { block(name, talWhy); continue; }
      for (let i = lvl; i < Math.min(got, target); i++) learned.push(id);
      await sleep(jitter(350));
      points = talPoints();
    }
    if (learned.length) {
      const counts = {};
      for (const id of learned) counts[id] = (counts[id] || 0) + 1;
      log(`Talentos (${plan.build}): ${Object.entries(counts).map(([k, v]) => `${TAL_NAME[k] || k} +${v}`).join(', ')}.`);
    }
    if (stop && points >= 1) log(`Talentos: ${stop}.`);
    else if (blocked.size && points >= 1) {
      const why = [...blocked].map(([w, l]) => `${w.replace(/\.$/, '')}: ${l.slice(0, 5).join(', ')}${l.length > 5 ? ` e mais ${l.length - 5}` : ''}`);
      log(`Talentos: sobraram ${points} ponto(s); travados no jogo — ${why.join('; ')}.`);
    }
    await sleep(500);
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // 4) Caçadas: ir para a área "Recomendada" pelo jogo
  // ---------------------------------------------------------------------------
  const CONFIRM_WORDS = /^(confirmar|entrar|sim|continuar|ok|trocar|ir)( |$)/;

  async function doHunt() {
    // Lê a party antes de abrir o painel: na grade do IdleDeck o painel cobre os quadros.
    const party = partyLevels();
    const own0 = ownLevel();

    // Em party só o líder escolhe a área (os outros vão junto). Quem não é líder só volta para
    // a caçada do grupo: o jogo mostra "Ir para a caçada do grupo" quando você está fora dela.
    if (party.length && partyLeaderIsOther()) {
      const go = [...document.querySelectorAll('button.slPdmGo')].find(visible);
      // Num chefe de chave a conta também fica "fora" da caçada do grupo: só volta quando a luta acabar.
      if (go && !(inDungeon && (await dungeonLive()))) {
        inDungeon = false;
        await clickConfirm(go);
        log('Party: voltei para a caçada do grupo.');
      }
      return;
    }

    // Abre as Caçadas na aba "Caçadas" e espera a trilha (ou o "Recomendada") aparecer.
    // O painel reabre na aba de dificuldade da caçada atual: volta para a escolhida (dif).
    let dif = null;
    let tabName = 'cacadas';
    // Vai para a aba (Caçadas ou Fenda); false se ela não existe ou ainda está "Em breve".
    const goTab = async (name) => {
      const tab = findButton((t) => t === name);
      if (!tab) return false;
      tabName = name;
      click(tab);
      await sleep(400);
      await waitFor(() => huntAreaNodes().length || huntRecBtn(), 2500);
      await showTrail();
      return true;
    };
    const openList = async () => {
      if (!(await openHunts())) return false;
      await sleep(500);
      if (!(await goTab(tabName))) await goTab('cacadas'); // se abriu em Masmorras, Fenda...
      if (dif) await selectDif(dif);
      return true;
    };

    // Numa masmorra ou chefe de chave nenhuma área é a "atual" e o quadro "Caçando agora" some:
    // aí não troca de área (nem o Codex), para não tirar o grupo da corrida da auto-masmorra.
    if (inHunt()) {
      if (!(await openList())) { log('Não consegui abrir as Caçadas.'); await closePanels(); return; }
      const wasIn = inDungeon;
      // "Caçando agora" só aparece na aba da caçada atual: Caçadas ou Fenda.
      let live = await waitFor(() => visQ('.slAtlasLive'), 2000);
      if (!live && (await goTab(RIFT_TAB))) live = await waitFor(() => visQ('.slAtlasLive'), 2000);
      inDungeon = !live;
      if (inDungeon) {
        if (!wasIn) log('Caçada: estou numa masmorra ou chefe de chave; não troco de área até sair.');
        await closePanels();
        return;
      }
    } else inDungeon = false;

    // Modo Codex: enquanto houver pontos de talento pendentes em mapas antigos, ele escolhe a área.
    if (cfg.autoCodex && !(cfg.deathGuard && Date.now() < (cfg.huntPauseUntil || 0))) {
      const cap = Math.min(own0 || ownLevel() || 0, ...party);
      if (cap > 0 && (await doCodex(cap))) return;
    }

    if (!(await openList())) { log('Não consegui abrir as Caçadas.'); await closePanels(); return; }

    // Trava de morte ativa: usa a trilha com o limite 5 níveis abaixo (uma área a menos).
    const guardOn = cfg.deathGuard && Date.now() < (cfg.huntPauseUntil || 0);

    // Escolhe uma área da trilha, reabrindo a lista se a ficha de outra área tomou o lugar dela.
    const selectNode = async (w) => {
      await showTrail();
      let n = huntAreaNodes().find((x) => x.start === w.start && x.end === w.end);
      if (!n) {
        await closePanels();
        if (!(await openList())) return null;
        n = huntAreaNodes().find((x) => x.start === w.start && x.end === w.end);
        if (!n) return null;
      }
      click(n.el);
      await sleep(800);
      return selectedAreaState();
    };

    if (!party.length && !guardOn) {
      // Sozinho: segue a "Recomendada" do jogo (ou a área logo abaixo, se ela render mais EXP/h).
      // Ela fica numa aba só: Caçadas ou, no Nv 351+, a Fenda.
      for (const t of ['cacadas', RIFT_TAB]) if (!huntRecBtn()) await goTab(t);
      const nodes = huntAreaNodes(); // lê antes de clicar: na grade a ficha toma o lugar da trilha
      const rec = huntRecBtn();
      if (!rec) { log('Botão "Recomendada" não apareceu.'); await closePanels(); return; }
      click(rec);
      await sleep(900);
      const st = selectedAreaState();
      if (DEBUG) log(`[caçada] sem party; recomendada: ${st}`);
      const R = nodes.find((n) => n.rec) || (st === 'current' ? nodes.find((n) => n.state === 'live') : null); // ★ só aparece fora da atual
      if (cfg.expCompare && R && (await compareLower(nodes, R, selectNode))) return;
      if (st === 'enter') { await enterSelectedArea('recomendada'); return; }
      if (st === 'precision') log('Área recomendada pede mais Precisão; fiquei na atual.');
      await closePanels();
      return;
    }

    // Em party: a área tem que abrir para todo mundo, então o limite é o menor nível
    // entre você e os membros. A trilha já diz qual é a atual (live) e quais estão
    // trancadas (locked). Lê tudo ANTES de clicar: na grade, ao escolher uma área o
    // painel troca a trilha pela ficha dela.
    const own = own0 || ownLevel();
    const cap = Math.min(own || Infinity, ...party) - (guardOn ? 5 : 0);
    if (!Number.isFinite(cap)) { log('Não consegui ler o meu nível nas Caçadas.'); await closePanels(); return; }
    // Fenda primeiro (Nv 351+); sem área dela aberta até o limite da party, volta para as Caçadas.
    if (await goTab(RIFT_TAB)) dif = await pickDifficulty(cap);
    if (!dif) { await goTab('cacadas'); dif = await pickDifficulty(cap); }
    const nodes = huntAreaNodes();
    const live = nodes.find((n) => n.state === 'live');
    const wanted = nodes.filter((n) => n.start <= cap && n.state !== 'locked').sort((a, b) => b.start - a.start);
    if (DEBUG) log(`[caçada] party ${party.join(',')}; eu ${own}; limite ${cap}; atual ${live ? `${live.start}-${live.end}` : '?'}; opções ${wanted.map((n) => `${n.start}-${n.end}`).join(' ') || 'nenhuma'}`);
    if (!nodes.length) { log('Não achei a trilha de áreas nas Caçadas.'); await closePanels(); return; }
    // Líder: compara a melhor área da party com a logo abaixo (o EXP/h do líder sobe e desce junto com o do grupo).
    if (cfg.expCompare && !guardOn && wanted[0] && (await compareLower(nodes, wanted[0], selectNode))) return;

    for (const w of wanted) {
      if (w.state === 'live') { await closePanels(); return; } // a melhor área possível já é a atual
      const st = await selectNode(w);
      if (DEBUG) log(`[caçada] ${w.start}-${w.end}: ${st}`);
      if (st === 'current') { await closePanels(); return; }
      if (st === 'enter') {
        await enterSelectedArea(guardOn
          ? `trava de morte até ${new Date(cfg.huntPauseUntil).toLocaleTimeString()}`
          : `menor nível da party: ${cap}`);
        return;
      }
      // null, 'locked' ou 'precision': tenta a próxima área abaixo.
    }
    log(`Nenhuma área até o Nv ${cap}${guardOn ? ' (trava de morte)' : ' (menor da party)'} está aberta para mim.`);
    await closePanels();
  }

  // Modo Codex. Os pontos de talento só vêm dos marcos de abate do Codex, e o Eco do Codex está
  // desligado no jogo (a tabela da wiki mostra "não" para todos os tipos): as entradas antigas só
  // andam com abates diretos. O modo volta aos mapas antigos pelo "Ir caçar" do Codex e fica em cada
  // entrada até pegar os pontos dela. Depois a caçada normal volta para a área de sempre.
  const CODEX_PTS = { normal: 2, raro: 1, chefeDaFaixa: 2 }; // marcos com ponto: 20/200, 1.º abate, 1/3
  const CODEX_KIND = { normal: 'espécie', raro: 'variante rara', chefeDaFaixa: 'chefe de faixa' };
  const CODEX_STALL_MS = 60 * 60000; // sem marco novo em 1 h (rara/chefe que não aparece): pula por 24 h
  const CODEX_IDLE_MS = 6 * 3600000;
  const codexOpen = () => visQ('.slCdxBody');
  const openCodex = () => openFromGameMenu('codex', /(^|\s)aventura$/, codexOpen, null);

  // Entradas de monstro da lista: button.slCdxItem (data-id, data-kind), "Área 5 · 3/5" no <small>.
  function codexEntries() {
    return [...document.querySelectorAll('button.slCdxItem[data-kind]')].map((el, order) => {
      const m = norm(el.querySelector('small')?.textContent).match(/(?:area|nv) (\d+)\D+(\d+)\/\d+/);
      if (!m) return null;
      const done = Number(m[2]);
      return { id: el.dataset.id, kind: el.dataset.kind, name: (el.querySelector('b')?.textContent || '').trim(),
        area: Number(m[1]), done, order, missing: Math.max(0, (CODEX_PTS[el.dataset.kind] || 0) - done) };
    }).filter(Boolean);
  }

  // "Ir caçar" da entrada: entra na rota de caçada aberta (a recomendada antes das outras).
  // Devolve {state: 'live' (já caço ali) | 'went' | 'none' (sem rota de caçada aberta), where}.
  async function codexGo(e) {
    if (!codexOpen() && !(await openCodex())) return { state: 'none' };
    const item = document.querySelector(`button.slCdxItem[data-id="${CSS.escape(e.id)}"]`);
    if (!item) return { state: 'none' };
    item.click(); // na grade estreita a lista some quando o detalhe abre: o clique vale mesmo escondido
    const go = await waitFor(() => (norm(visQ('.slCdxDetName')?.textContent) === norm(e.name) ? visQ('button.slCdxGoBtn') : null), 3000);
    if (!go) return { state: 'none' };
    click(go);
    const pop = await waitFor(() => {
      const p = visQ('.slCdxPopRoutes');
      return p && !p.querySelector('.slCdxRouteLoading') && p.querySelector('.slCdxRoute, .slCdxRouteEmpty') ? p : null;
    }, 6000);
    if (!pop) return { state: 'none' };
    const routes = [...pop.querySelectorAll('.slCdxRoute')];
    const close = async () => {
      const x = pop.querySelector('.slCdxPopClose');
      if (x) click(x); else pressKey('Escape', 'Escape');
      await sleep(400);
    };
    if (routes.some((r) => r.dataset.state === 'live')) { await close(); return { state: 'live' }; }
    const open = routes.filter((r) => r.dataset.state !== 'locked')
      .map((r) => ({ r, b: r.querySelector('button.slCdxRouteGo') }))
      .filter(({ b }) => b && !b.disabled && norm(b.textContent) === 'cacar'); // "Abrir" = masmorra/chave: fica de fora
    const pick = open.find(({ r }) => r.dataset.rec) || open[0];
    if (!pick) { await close(); return { state: 'none' }; }
    const where = [pick.r.querySelector('.slCdxRouteName'), pick.r.querySelector('.slCdxRouteMeta')]
      .map((el) => (el ? el.textContent.trim() : '')).filter(Boolean).join(' · ');
    await clickConfirm(pick.b);
    return { state: 'went', where };
  }

  // Devolve true quando o Codex escolheu a área (aí a rotina normal de área fica de fora nesta rodada).
  async function doCodex(cap) {
    const now = Date.now();
    if (now < (cfg.codexIdleUntil || 0)) return false;
    if (!(await openCodex())) { log('Codex: não consegui abrir o painel.'); return false; }
    const tab = visQ('.slCdxTab[data-cat="monsters"]');
    if (tab && !tab.classList.contains('slCdxTabOn')) { click(tab); await sleep(500); }
    // Sem busca nem filtro de status, a lista traz todas as entradas.
    const search = document.querySelector('input.slCdxSearch');
    if (search && search.value) { search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true })); }
    const all = [...document.querySelectorAll('.slCdxStatus button')].find((b) => /^todos\b/.test(norm(b.textContent)));
    if (all) click(all);
    await waitFor(() => document.querySelector('button.slCdxItem[data-kind]'), 4000);
    await sleep(400);

    const skip = cfg.codexSkip || {};
    for (const id of Object.keys(skip)) if (skip[id] < now) delete skip[id];
    const entries = codexEntries();
    let t = cfg.codexTarget;
    if (t) {
      const cur = entries.find((e) => e.id === t.id);
      if (!cur || !cur.missing) { log(`Codex: ${t.name} pronto, pontos de talento pegos.`); t = null; }
      else if (cur.done > t.done) { t.done = cur.done; t.since = now; }
      else if (now - t.since > CODEX_STALL_MS) {
        skip[t.id] = now + 24 * 3600000;
        log(`Codex: ${t.name} sem marco novo em 1 h; pulo por 24 h.`);
        t = null;
      }
    }
    const list = entries.filter((e) => e.missing && e.area <= cap && !skip[e.id])
      .sort((a, b) => (t ? (b.id === t.id) - (a.id === t.id) : 0) || a.area - b.area || a.order - b.order);
    let chosen = null;
    let res = null;
    for (const e of list.slice(0, 6)) {
      res = await codexGo(e);
      if (res.state !== 'none') { chosen = e; break; }
      skip[e.id] = now + CODEX_IDLE_MS; // rota fechada (dificuldade, rank, evento): tenta de novo depois
    }
    cfg.codexSkip = skip;
    if (!chosen) {
      cfg.codexTarget = null;
      if (!list.length) {
        cfg.codexIdleUntil = now + CODEX_IDLE_MS;
        log(`Codex: nenhum ponto de talento pendente até o Nv ${cap} (que eu consiga caçar). Volto para a caçada normal.`);
      }
      saveCfg();
      await closePanels();
      return false;
    }
    if (!t || t.id !== chosen.id) {
      t = { id: chosen.id, name: chosen.name, done: chosen.done, since: now };
      const pts = list.reduce((s, e) => s + e.missing, 0);
      log(`Codex: ${res.state === 'live' ? 'já estou caçando' : 'fui caçar'} ${chosen.name} (${CODEX_KIND[chosen.kind]}, área ${chosen.area}, `
        + `falta${chosen.missing > 1 ? 'm' : ''} ${chosen.missing} ponto${chosen.missing > 1 ? 's' : ''})${res.where ? ` em ${res.where}` : ''}. `
        + `Pendentes até o Nv ${cap}: ${list.length} entradas, ${pts} pontos.`);
    }
    cfg.codexTarget = t;
    saveCfg();
    await sleep(800);
    await closePanels();
    return true;
  }

  // EXP/h: mede a área R (a Recomendada ou, em party, a melhor que abre para todos) e a logo
  // abaixo (expSampleMin cada, uma rodada por vez) e fica na que render mais. Mede de novo
  // quando R muda ou a cada 4 h. Devolve true quando já resolveu a rodada; false = fluxo normal.
  const EXP_RETEST_MS = 4 * 3600000;
  const EXP_MARGIN = 0.1; // a de baixo precisa render 10% a mais: o HUD arredonda o EXP/h
  async function compareLower(nodes, R, selectNode) {
    const key = (n) => `${n.start}-${n.end}`;
    const live = nodes.find((n) => n.state === 'live');
    const L = nodes.filter((n) => n.start < R.start && n.state !== 'locked').sort((a, b) => b.start - a.start)[0];
    if (!L) return false;
    let t = cfg.expTest;
    if (!t || t.rec !== key(R) || t.low !== key(L) || Date.now() - t.at > EXP_RETEST_MS) {
      t = cfg.expTest = { rec: key(R), low: key(L), at: Date.now(), enteredAt: 0 };
    }
    const here = live && key(live);
    const r = huntRate();
    if (!t.win && here && !r && !t.noRate) { t.noRate = true; log('EXP/h: não achei o EXP/h do Auto-Helper no HUD; fico na área de cima.'); }
    if (!t.win && r && r.secs >= cfg.expSampleMin * 60) {
      // O relógio tem que ter começado depois da nossa última troca de área.
      if (t.enteredAt && r.secs > (Date.now() - t.enteredAt) / 1000 + 120) {
        t.win = t.rec;
        log('EXP/h: o relógio do Auto-Helper não zerou ao trocar de área; fico na área de cima.');
      } else if (here === t.rec && t.recXph == null) t.recXph = r.xph;
      else if (here === t.low && t.lowXph == null) t.lowXph = r.xph;
      if (t.recXph != null && t.lowXph != null) {
        t.win = t.lowXph > t.recXph * (1 + EXP_MARGIN) ? t.low : t.rec;
        log(`EXP/h: ${t.rec} = ${fmtCompact(t.recXph)}, ${t.low} = ${fmtCompact(t.lowXph)}. Fico na ${t.win}.`);
      }
    }
    saveCfg();
    // Na cidade (Brok, morte) não há EXP/h: segue a medição de onde parou. Só sem HUD *dentro* da caçada fica em R.
    const goal = t.win || (t.recXph == null || (here && !r) ? t.rec : t.low);
    if (here === goal) { await closePanels(); return true; }
    const toR = goal === t.rec;
    if ((await selectNode(toR ? R : L)) !== 'enter') {
      if (toR) return false; // R pede Precisão ou está selada: segue o fluxo normal
      t.win = t.rec; saveCfg(); // a de baixo não abre para mim: volta para R já
      await closePanels(); lastHunt = 0;
      return true;
    }
    t.enteredAt = Date.now(); saveCfg();
    await enterSelectedArea(`${toR ? 'área melhor' : 'área de baixo'}, ${t.win ? 'mais EXP/h' : 'medindo EXP/h'}`);
    return true;
  }

  // EXP/h e tempo da caçada atual no HUD do Auto-Helper (navegador: .slHudAh; app desktop:
  // .slStripAuto). O jogo mostra o número compacto ("345,2 mil", "1,2 mi") e o relógio hh:mm:ss.
  function huntRate() {
    const strip = document.querySelector('section.slStripAuto');
    const rows = strip ? [...strip.querySelectorAll('.slStripAutoStats > div')] : [];
    const row = rows.find((d) => /^(exp|xp) ?\/ ?h/.test(norm(d.querySelector('dt')?.textContent))) || rows[3]; // ordem fixa: ouro, ouro/h, EXP, EXP/h
    const pairs = [
      [document.querySelector('.slHudAhRateVal'), document.querySelector('.slHudAhTime')],
      [row && row.querySelector('dd'), strip && strip.querySelector('.slStripAutoClock')],
    ];
    for (const [v, c] of pairs) {
      const xph = v ? parseCompact(v.textContent) : null;
      const secs = c ? parseClock(c.textContent) : null;
      if (xph != null && secs != null) return { xph, secs };
    }
    return null;
  }
  function parseCompact(text) {
    const m = norm(text).replace(/\s/g, '').match(/^([\d.,]+)(mil|mi|bi|tri|k|m|b|t)?$/);
    if (!m) return null;
    const n = m[2] ? m[1].replace(',', '.') : m[1].replace(/[.,]/g, ''); // com sufixo, o separador é decimal
    const mult = { mil: 1e3, k: 1e3, mi: 1e6, m: 1e6, bi: 1e9, b: 1e9, tri: 1e12, t: 1e12 }[m[2]] || 1;
    return Number.isFinite(Number(n)) ? Math.round(Number(n) * mult) : null;
  }
  function parseClock(text) {
    const m = String(text || '').trim().match(/^(\d+):(\d\d):(\d\d)$/);
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
  }
  const fmtCompact = (n) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  console.assert(parseCompact('345,2 mil') === 345200 && parseCompact('1,2 mi') === 1200000 && parseCompact('1.5M') === 1500000
    && parseCompact('950') === 950 && parseCompact('—') === null && parseClock('01:02:03') === 3723 && parseClock('--:--:--') === null,
  '[leveling-idle-auto] leitor do EXP/h quebrou');

  // Outras médias da caçada (Ouro/h, Abates/h): linha <dt> da faixa do app desktop ou a dica
  // (aria-label "… · Ouro/h 30,5 mil · XP/h 1,2 mi · Abates/h 850 · …") do botão do Auto-Helper.
  const statFromLabel = (text, label) => {
    const part = String(text || '').split('·').map((s) => s.trim()).find((s) => norm(s).startsWith(label + ' '));
    return part ? parseCompact(part.slice(label.length)) : null;
  };
  console.assert(statFromLabel('Auto-Helper · Ouro +1.234 · Ouro/h 30,5 mil · XP/h 1,2 mi · Abates/h 850', 'abates/h') === 850
    && statFromLabel('Ouro +1.234 · Ouro/h 30,5 mil', 'ouro/h') === 30500, '[leveling-idle-auto] leitor dos abates/h quebrou');
  function huntStat(label) {
    const row = [...document.querySelectorAll('section.slStripAuto .slStripAutoStats > div')]
      .find((d) => norm(d.querySelector('dt')?.textContent).replace(/\s/g, '') === label);
    if (row) return parseCompact(row.querySelector('dd')?.textContent);
    for (const el of document.querySelectorAll('[aria-label*="/h"]')) {
      const v = statFromLabel(el.getAttribute('aria-label'), label);
      if (v != null) return v;
    }
    return null;
  }
  // Uma linha por hora com o ritmo da caçada (média desde que ela começou), para acertar a meta de essência.
  function logStats() {
    const r = huntRate(), kph = huntStat('abates/h'), gph = huntStat('ouro/h');
    if (!r || kph == null || r.secs < 600) return false;
    cfg.lastKph = kph; // a Loja usa para a meta de essência
    saveCfg();
    log(`Caçada: ${fmtCompact(r.xph)} EXP/h · ${fmtCompact(kph)} abates/h${gph != null ? ` · ${fmtCompact(gph)} ouro/h` : ''}`
      + ` (essência para ${cfg.shopEveryHours} h: ~${fmtCompact(kph * cfg.shopEveryHours)}).`);
    return true;
  }

  // Na grade, ao escolher uma área a ficha dela toma o lugar da trilha (e o painel
  // reabre nela). O ✕ da ficha (button.slAtlasClose, "Voltar") traz a trilha de volta.
  async function showTrail() {
    if (huntAreaNodes().length) return true;
    const back = [...document.querySelectorAll("button.slAtlasClose")].find(visible);
    if (!back) return false;
    click(back);
    return !!(await waitFor(() => huntAreaNodes().length, 2500));
  }

  // Os quadros da party são dos outros membros; a coroa (.slPartyCrown) marca o líder.
  const partyLeaderIsOther = () => [...document.querySelectorAll('.slPartyFrame')].some((f) => visible(f) && f.querySelector('.slPartyCrown'));

  // Níveis dos outros membros da party (HUD: um .slPartyFrame por membro, com "Nv N").
  function partyLevels() {
    return [...document.querySelectorAll('.slPartyFrame')].filter(visible)
      .map((f) => { const m = norm(f.innerText).match(/\bnv\.? ?(\d+)/); return m ? Number(m[1]) : null; })
      .filter((n) => n !== null);
  }

  // Seu nível: o selo "Nível N" do painel Caçadas, o selo do cartão ou o texto do cartão.
  function ownLevel() {
    const chip = [...document.querySelectorAll('div, span, b, strong, small')].filter(visible)
      .find((e) => /^nivel \d+$/.test(norm(e.innerText)));
    if (chip) return Number(norm(chip.innerText).match(/\d+/)[0]);
    const seal = document.querySelector('.slHudSeal');
    const m = seal && norm(seal.innerText).match(/\d+/);
    return m ? Number(m[0]) : readLevel();
  }

  // Áreas da trilha das Caçadas: cada uma é um button.slAtlasNode, com o nível em
  // .slAtlasNodeLv / aria-label ("Orc Jovem · 21-25") e data-state = live (atual),
  // available ou locked.
  function huntAreaNodes() {
    return [...document.querySelectorAll('button.slAtlasNode')]
      .filter((b) => b.isConnected && b.getClientRects().length)
      .map((b) => {
        const lv = b.querySelector('.slAtlasNodeLv');
        const t = `${lv ? lv.textContent : ''} ${b.getAttribute('aria-label') || ''}`;
        const m = t.match(/(\d+)\s*[^\d\s]{1,3}\s*(\d+)/);
        return m ? { el: b, start: Number(m[1]), end: Number(m[2]), state: b.dataset.state || '', rec: !!b.querySelector('.slAtlasStar') } : null;
      })
      .filter(Boolean);
  }

  // Abas de dificuldade da trilha (Normal, Difícil, Pesadelo, Infernal, Monarca): button.slAtlasRank[data-dif],
  // trancada pelo nível com .slAtlasRankLocked. Cada aba continua a régua (Normal 1-70, Difícil 71-140, Pesadelo
  // 141-210...) e a trilha só mostra as áreas da aba escolhida. O painel abre na aba da caçada atual: sem isto
  // a party ficava presa no topo do Normal.
  const difTabs = () => [...document.querySelectorAll('button.slAtlasRank')].filter(visible);
  async function selectDif(dif) {
    await showTrail(); // na grade a ficha da área esconde as abas
    const t = difTabs().find((b) => b.dataset.dif === dif);
    if (!t) return false;
    if (t.classList.contains('slAtlasRankOn')) return true;
    click(t);
    if (!(await waitFor(() => difTabs().some((b) => b.dataset.dif === dif && b.classList.contains('slAtlasRankOn')), 2500))) return false;
    await sleep(300);
    return true;
  }
  // A aba mais alta liberada para o meu nível que tem área aberta até o limite (null = trilha sem abas).
  async function pickDifficulty(cap) {
    const difs = difTabs().filter((b) => !b.classList.contains('slAtlasRankLocked')).map((b) => b.dataset.dif).reverse();
    for (const d of difs) {
      if ((await selectDif(d)) && huntAreaNodes().some((n) => n.start <= cap && n.state !== 'locked')) return d;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Masmorras (aba das Caçadas). Cada masmorra em grupo ou chefe de chave (solo) é um button.slDgNode
  // com o nível de entrada em .slAtlasNodeLv ("Nv 191"), data-state = live / available / locked e as
  // chaves da mochila em .slDgKeyMarkOn. Filtros .slDgKindBtn: Todos, Chefes, Em grupo.
  // ---------------------------------------------------------------------------
  const dgKinds = () => [...document.querySelectorAll('.slDgKinds:not(.slDgKeysToggle) .slDgKindBtn')].filter(visible);
  const dgNodes = () => [...document.querySelectorAll('button.slDgNode')].filter(visible).map((el) => {
    const k = el.querySelector('.slDgKeyMarkOn');
    return { el, name: el.getAttribute('aria-label') || '', state: el.dataset.state || '',
      lv: num((el.querySelector('.slAtlasNodeLv') || {}).textContent), keys: k ? num(k.textContent) : 0 };
  });
  // Lista à vista: na grade a ficha de uma masmorra toma o lugar dela (o ✕ "Voltar" traz de volta).
  async function dgList() {
    if (dgKinds().length) return true;
    const back = visQ('button.slAtlasClose');
    if (back) click(back);
    return !!(await waitFor(() => dgKinds().length, 2500));
  }
  async function openDungeons() {
    if (!(await openHunts())) return false;
    const tab = findButton((t) => /^masmorras\b/.test(t) && !/dimensiona|soberano/.test(t));
    if (tab) { click(tab); await sleep(500); }
    if (!(await dgList())) return false;
    const keysView = visQ('.slDgKeysBtn.slDgKindBtnOn'); // a lista "Chaves" esconde o mapa
    if (keysView) { click(keysView); await sleep(400); }
    return true;
  }
  async function dgFilter(i) { // 0 = Todos, 1 = Chefes, 2 = Em grupo
    if (!(await dgList())) return false;
    const b = dgKinds()[i];
    if (b && !b.classList.contains('slDgKindBtnOn')) { click(b); await sleep(400); }
    return !!b;
  }
  // Numa masmorra ou chefe de chave agora?
  async function dungeonLive() {
    const live = (await openDungeons()) && (await dgFilter(0)) && dgNodes().some((n) => n.state === 'live');
    await closePanels();
    return live;
  }

  // Entra na masmorra (em grupo) ou no chefe de chave liberado de nível mais alto que tenha chave na
  // mochila. Em party só o líder leva o grupo; os outros membros só fazem chefes de chave. A Auto-masmorra
  // e as "Lutas seguidas" no máximo fazem o jogo repetir até as chaves acabarem (ou perder).
  async function doDungeon() {
    const member = partyLevels().length > 0 && partyLeaderIsOther(); // antes de abrir: na grade o painel cobre a party
    if (!(await openDungeons())) { log('Masmorras: não consegui abrir a aba.'); await closePanels(); return; }
    await dgFilter(0);
    const nodes = dgNodes();
    if (nodes.some((n) => n.state === 'live')) { inDungeon = true; await closePanels(); return; }
    inDungeon = false;
    const now = Date.now();
    cfg.dgCool = cfg.dgCool || {};
    // A repetição só para antes das chaves acabarem se a corrida não for limpa (ou alguém sair).
    const last = cfg.dgLast && nodes.find((n) => n.name === cfg.dgLast);
    if (last && last.keys > 0) {
      cfg.dgCool[last.name] = now + 6 * 3600000;
      log(`Masmorras: ${last.name} parou com ${last.keys} chave(s) sobrando (derrota?); tento de novo em 6 h.`);
    }
    cfg.dgLast = '';
    saveCfg();
    for (const kind of member ? [1] : [2, 1]) {
      if (!(await dgFilter(kind))) continue;
      const names = dgNodes().filter((x) => x.state === 'available' && x.keys > 0 && !(cfg.dgCool[x.name] > now))
        .sort((a, b) => b.lv - a.lv).map((x) => x.name);
      for (const name of names) { // se a mais alta não der (Chave Universal, erro), tenta a próxima
        if (!(await dgFilter(kind))) break;
        const n = dgNodes().find((x) => x.name === name);
        if (n && (await enterDungeon(n, kind === 1))) return;
      }
    }
    await closePanels();
  }

  async function enterDungeon(n, boss) {
    click(n.el);
    const enter = await waitFor(() => visQ('.slAtlasCta .slAtlasEnter'), 2500);
    if (!enter) return false;
    if (boss) {
      const max = visQ('.slAtlasCta .slNumMax'); // "Lutas seguidas": todas as chaves
      if (max) { click(max); await sleep(200); }
    } else {
      const auto = document.querySelector('.slAtlasCta .slDgSwitch input[type="checkbox"]');
      if (auto && !auto.checked) { auto.click(); await sleep(200); }
    }
    const before = new Set(buttons());
    click(enter); // líder: "Entrar com o grupo"; sem party: "Entrar sozinho"; chefe: "Entrar na masmorra"
    // Entrou: o jogo fecha o painel. Chave Universal: ele pergunta antes, e essas a extensão não gasta.
    const cancel = () => buttons().find((b) => !before.has(b) && norm(b.innerText) === 'cancelar');
    const r = await waitFor(() => cancel() || (!visQ('.slAtlasCta .slAtlasEnter') && 'in'), 5000);
    if (r !== 'in') {
      if (r) click(r);
      cfg.dgCool[n.name] = Date.now() + (r ? 24 : 1) * 3600000;
      saveCfg();
      log(r ? `Masmorras: ${n.name} gastaria Chave Universal; pulei por 24 h.` : `Masmorras: não consegui entrar em ${n.name}; tento de novo em 1 h.`);
      return false;
    }
    inDungeon = true;
    cfg.dgLast = n.name;
    saveCfg();
    log(`Masmorras: entrei em ${n.name} (Nv ${n.lv}, ${n.keys} chave(s), ${boss ? 'lutas seguidas até acabar' : 'Auto-masmorra'}).`);
    await closePanels();
    return true;
  }

  // Estado da área selecionada no detalhe das Caçadas.
  function selectedAreaState() {
    // Outra área aberta: o detalhe tem "Entrar no portal".
    const enter = findButton((t) => t === 'entrar no portal');
    if (enter) {
      if (enter.disabled) return 'locked';
      if ([...document.querySelectorAll('.slHuntAccBad')].some(visible)) return 'precision';
      return 'enter';
    }
    // Sem "Entrar no portal": ou está selada ("Portal selado") ou é a área atual
    // (o detalhe troca o botão por "Sair da caçada"). Não dá para contar os
    // "Sair da caçada": na grade o HUD tem mais um com o mesmo nome.
    const sealed = [...document.querySelectorAll('div, span, b, strong, p')].filter(visible)
      .some((e) => e.children.length === 0 && norm(e.innerText) === 'portal selado');
    return sealed ? 'locked' : 'current';
  }

  // Clica e, se o jogo pedir confirmação (party, etc.), confirma só no diálogo novo.
  async function clickConfirm(btn) {
    const before = new Set(buttons());
    click(btn);
    await sleep(1200);
    const confirm = buttons().find((b) => !before.has(b) && CONFIRM_WORDS.test(norm(b.innerText)));
    if (confirm) {
      const box = confirm.closest('[role="dialog"], [class*="Modal"], [class*="Confirm"], [class*="Dialog"]');
      const msg = norm(box ? box.innerText : '').slice(0, 140);
      click(confirm);
      log(`Confirmei troca de área${msg ? ` ("${msg}")` : ''}.`);
      await sleep(1200);
    }
  }

  async function enterSelectedArea(why) {
    const enter = findButton((t) => t === 'entrar no portal');
    // Nome da área: o título logo acima da linha "Portal Azul · Nv 21-25" do detalhe.
    const title = (() => {
      const sub = [...document.querySelectorAll('div, span, small, p')].filter(visible)
        .find((e) => e.children.length === 0 && /^portal .+ nv \d+\s*[-–]\s*\d+$/.test(norm(e.innerText).replace(/[·•]/g, '')));
      const prev = sub && (sub.previousElementSibling || sub.parentElement.previousElementSibling);
      const name = prev ? (prev.innerText || '').trim() : '';
      const where = sub ? (sub.innerText || '').trim() : '';
      return name && name.length < 40 ? `${name} (${where})` : (where || 'área nova');
    })();

    await clickConfirm(enter);
    log(`Fui para ${title} (${why}).`);
    await sleep(800);
    await closePanels();
  }


  // ---------------------------------------------------------------------------
  // 9) Loja do Brok: só abre falando com ele na cidade. O caçador sempre aparece no
  // mesmo ponto ao sair da caçada (na escada, debaixo do portal); dali o Brok fica
  // embaixo e à esquerda. Anda com as setas, aperta E e, se a loja não abrir, procura
  // em volta. Depois volta para a caçada pela rotina normal de área.
  // ---------------------------------------------------------------------------
  function inHunt() {
    const b = document.querySelector('button.slHudQbLeave');
    return !!b && !b.hidden && visible(b);
  }
  function shopOpen() { return [...document.querySelectorAll('.slShopCard')].some(visible); }
  async function walk(code, ms) {
    const o = { key: code, code, bubbles: true, cancelable: true };
    window.dispatchEvent(new KeyboardEvent('keydown', o));
    await sleep(ms);
    window.dispatchEvent(new KeyboardEvent('keyup', o));
    await sleep(150);
  }
  async function talk() {
    const o = { key: 'e', code: 'KeyE', bubbles: true, cancelable: true };
    window.dispatchEvent(new KeyboardEvent('keydown', o));
    window.dispatchEvent(new KeyboardEvent('keyup', o));
    return !!(await waitFor(shopOpen, 2000)); // a cidade com lag demora a abrir a loja
  }
  // Fecha a janela do jogo (.slWin) que contém o elemento pelo ✕ dela; o Escape só fecha a da frente.
  function closeWin(el) {
    const x = el && el.closest('.slWin')?.querySelector('.slWinClose');
    if (x) click(x); else if (el) pressKey('Escape', 'Escape');
    return !!el;
  }
  const num = (t) => Number(String(t || '').replace(/[^\d]/g, '')) || 0;
  function shopGold() {
    const p = [...document.querySelectorAll('.slShopPurse')].find((e) => visible(e) && !/Dia|Golden/.test(e.className));
    return p ? num(p.innerText) : 0;
  }
  function shopCard(name) {
    return [...document.querySelectorAll('.slShopCard')].filter(visible).find((c) => {
      const s = c.querySelector('.slShopName strong');
      return s && norm(s.innerText) === norm(name);
    }) || null;
  }
  const ownedOf = (c) => num((c.querySelector('.slShopOwned') || {}).innerText);
  const priceOf = (c) => num(((c.querySelector('.slShopPrice') || {}).innerText || '').split(/cada/i)[0]);

  // Compra o que falta para a meta numa compra só: digita a quantidade no campo do card
  // (input.slNumInput), que o jogo limita ao estoque máximo (poções 10.000, Revivers 999) e ao ouro.
  async function buyItem(name, target, reserve = cfg.shopGoldReserve) {
    const card = shopCard(name);
    if (!card) { log(`Loja: não achei "${name}".`); return 0; }
    const have = ownedOf(card), price = priceOf(card);
    const need = target - have;
    if (need <= 0 || !price) return 0;
    const afford = Math.floor((shopGold() - reserve) / price);
    if (afford < 1) { log(`Loja: ouro no limite da reserva (${reserve}); parei em ${name}.`); return 0; }
    const input = card.querySelector('input.slNumInput');
    const buy = card.querySelector('.slShopBuy');
    if (!input || !buy) { log(`Loja: o card de "${name}" mudou; não comprei.`); return 0; }
    input.value = String(Math.min(need, afford));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(300);
    if (!(Number(input.value) > 0) || buy.disabled) return 0;
    const before = new Set(buttons());
    click(buy);
    const ok = await waitFor(() => buttons().find((b) => !before.has(b) && /^(adquirir|comprar)\b/.test(norm(b.innerText))), 3000);
    if (!ok) return 0;
    click(ok);
    const got = await waitFor(() => { const c = shopCard(name); return c && ownedOf(c) > have ? c : null; }, 5000);
    return got ? ownedOf(got) - have : 0;
  }

  // Maior tamanho já liberado no nível (o card trancado ganha .slShopOff): Grande a partir do 20, Média do 10.
  const SHOP_SIZES = [
    [['Poção Grande', 'Poção Média', 'Poção Pequena'], 'shopHp'],
    [['Poção de Mana Grande', 'Poção de Mana Média', 'Poção de Mana Pequena'], 'shopMp'],
    [['Reviver Grande', 'Reviver Médio', 'Reviver Pequeno'], 'shopRevive'],
  ];
  const ESSENCE_MAX = 9999; // limite da pilha
  // Meta de essência: o mínimo do painel ou os abates/h medidos × horas até a próxima ida (+20%).
  const essenceTarget = (min, kph, hours) => Math.min(ESSENCE_MAX, Math.max(min, Math.ceil((kph || 0) * hours * 1.2)));
  console.assert(essenceTarget(1000, 800, 6) === 5760 && essenceTarget(1000, 5000, 6) === ESSENCE_MAX
    && essenceTarget(1000, 0, 6) === 1000, '[leveling-idle-auto] meta de essência quebrou');

  // Vende ao Brok as peças Comum e Incomum que sobram na mochila (tela "Vender itens").
  // O jogo já esconde as vestidas, as das sombras, gemas, essências e pedras; as trancadas não marcam.
  const SELL_RARITIES = ['comum', 'incomum'];
  const SELL_CATEGORIES = ['armas', 'armadura', 'acessorios']; // nunca "Materiais" nem "Materiais de Imbuimento"

  // Quais Raras vender. dups: de cada nome fica só a de maior nível (uma trancada ou encantada conta como a que
  // fica). max: depois disso, vende as de menor nível até sobrarem max. Nunca vende trancada nem encantada.
  function rareToSell(rows, dups, max) {
    const keep = new Set();
    const byName = new Map();
    for (const r of rows) byName.set(r.name, [...(byName.get(r.name) || []), r]);
    for (const list of byName.values()) {
      const best = list.find((r) => r.fixed) || list.reduce((a, b) => (b.lv > a.lv ? b : a));
      for (const r of list) if (!dups || r === best || r.fixed) keep.add(r);
    }
    const kept = rows.filter((r) => keep.has(r)).sort((a, b) => (b.fixed - a.fixed) || b.lv - a.lv);
    for (const r of kept.slice(max)) if (!r.fixed) keep.delete(r);
    return rows.filter((r) => !keep.has(r));
  }
  console.assert((() => {
    const R = (name, lv, fixed = false) => ({ name, lv, fixed });
    const rows = [R('a', 60), R('a', 50), R('a', 40, true), R('b', 70), R('b', 70), R('c', 10)];
    const s = (d, m) => rareToSell(rows, d, m).map((r) => r.name + r.lv).join();
    return s(true, Infinity) === 'a60,a50,b70' && s(true, 2) === 'a60,a50,b70,c10' && s(false, 4) === 'a50,c10' && s(false, Infinity) === '';
  })(), '[leveling-idle-auto] escolha das Raras para vender quebrou');

  // Linha da tela de venda: nome em .slSellName b (com " +N" se encantada), "Raro · Arma · Nv 120" no small.
  function parseSellRow(el) {
    const txt = (el.querySelector('.slSellName b')?.textContent || '').trim();
    const lv = norm(el.querySelector('.slSellName small')?.textContent).match(/\bnv (\d+)/);
    return { name: norm(txt.replace(/\s\+\d+$/, '')), lv: lv ? Number(lv[1]) : 0,
      fixed: /\s\+\d+$/.test(txt) || el.classList.contains('locked') };
  }

  async function sellJunk() {
    const openBtn = visQ('.slShopSell');
    if (!openBtn) return;
    click(openBtn);
    const back = async () => { const b = visQ('.slSellBack'); if (b) { click(b); await waitFor(shopOpen, 4000); } };
    if (!(await waitFor(() => (visQ('.slSellListInfo')?.textContent || '').trim(), 10000))) {
      log('Loja: a lista de venda não carregou.');
      await back();
      return;
    }
    const chips = (g) => [...([...(visQ('.slSellFilters')?.querySelectorAll('.slChips') || [])][g]?.querySelectorAll('button.slChip') || [])];
    const label = (b) => norm(b.firstChild?.textContent);
    const on = (g) => chips(g).filter((b) => b.classList.contains('slChipOn')).map(label);
    if (cfg.shopSellJunk) {
      for (const r of SELL_RARITIES) {
        const b = chips(1).find((x) => label(x) === r);
        if (b && !b.classList.contains('slChipOn')) { click(b); await sleep(300); }
      }
      // Sem raridade marcada o filtro mostra TODAS: só marca com Comum/Incomum ligados e nada além.
      const safe = (cat) => on(0).join() === cat && on(1).length > 0 && on(1).every((r) => SELL_RARITIES.includes(r));
      for (const cat of SELL_CATEGORIES) {
        const b = chips(0).find((x) => label(x) === cat);
        if (!b) continue; // nada dessa categoria na mochila
        click(b);
        await sleep(400);
        if (!safe(cat)) continue;
        const mark = buttons(visQ('.slSellBar') || document).find((x) => /^marcar todos/.test(norm(x.innerText)));
        if (mark && !mark.disabled) { click(mark); await sleep(300); }
      }
    }
    // Raras: a lista tem 40 por página. Lê todas as páginas das 3 categorias, decide e volta marcando
    // (a seleção do jogo vale para todos os filtros e páginas, então a venda continua uma só).
    let rares = 0;
    if (cfg.shopSellRareDups || cfg.shopRareCap) {
      for (const b of chips(1)) {
        if (b.classList.contains('slChipOn') !== (label(b) === 'raro')) { click(b); await sleep(300); }
      }
      const pag = () => [...(visQ('.slSellPager')?.querySelectorAll('button.slPagBtn') || [])]; // « ‹ › »
      const pagLabel = () => visQ('.slSellPager .slPagLabel')?.textContent || '';
      const eachPage = async (cat, fn) => {
        const b = chips(0).find((x) => label(x) === cat);
        if (!b) return; // nada dessa categoria na mochila
        if (!b.classList.contains('slChipOn')) { click(b); await sleep(400); }
        if (on(0).join() !== cat || on(1).join() !== 'raro') return;
        if (pag()[0] && !pag()[0].disabled) { click(pag()[0]); await sleep(400); }
        for (let page = 1; page <= 40; page++) {
          const els = [...document.querySelectorAll('.slSellList .slSellRow')].filter(visible);
          fn(page, els);
          const next = pag()[2];
          const before = pagLabel();
          if (!next || next.disabled) return;
          click(next);
          if (!(await waitFor(() => pagLabel() !== before, 2500))) return;
          await sleep(200);
        }
      };
      const rows = [];
      for (const cat of SELL_CATEGORIES) {
        await eachPage(cat, (page, els) => els.forEach((el, i) => rows.push({ cat, page, i, ...parseSellRow(el) })));
      }
      const sell = rareToSell(rows, cfg.shopSellRareDups, cfg.shopRareCap ? Math.max(1, cfg.shopRareMax) : Infinity);
      for (const cat of SELL_CATEGORIES) {
        const mine = sell.filter((r) => r.cat === cat);
        if (mine.length) await eachPage(cat, (page, els) => { for (const r of mine) if (r.page === page && els[r.i]) { click(els[r.i]); rares++; } });
      }
    }
    const go = visQ('.slSellGo');
    if (go && !go.disabled) {
      const count = num((visQ('.slSellSumCount')?.textContent || '').split('·')[0]);
      const gold = num(visQ('.slSellSumGold')?.textContent);
      const before = new Set(buttons());
      click(go);
      const dlg = await waitFor(() => visQ('.slSellConfirm'), 3000);
      const pick = (re) => buttons().find((x) => !before.has(x) && visible(x) && re.test(norm(x.innerText)));
      if (dlg && !dlg.querySelector('.slSellConfirmRare')) { // aviso de Épica ou melhor: não vende
        const ok = await waitFor(() => pick(/^vender$/), 2000);
        if (ok) {
          click(ok);
          log(`Loja: vendi ${count} peça(s)${rares ? ` (${rares} Rara${rares > 1 ? 's' : ''})` : ''} por ${gold.toLocaleString('pt-BR')} de ouro.`);
          await sleep(1500);
        }
      } else if (dlg) {
        const cancel = pick(/^cancelar$/);
        if (cancel) click(cancel);
        log('Loja: a venda incluía peça Épica ou melhor; cancelei.');
        await sleep(400);
      }
    }
    await back();
  }

  async function doShop() {
    cfg.lastShop = Date.now();
    saveCfg();
    await closePanels();
    if (inHunt()) {
      const leave = document.querySelector('button.slHudQbLeave');
      const before = new Set(buttons());
      click(leave);
      const ok = await waitFor(() => buttons().find((b) => !before.has(b) && /^sair da cacada\b/.test(norm(b.innerText))), 4000);
      if (!ok) { log('Loja: não consegui sair da caçada.'); return; }
      click(ok);
      if (!(await waitFor(() => !inHunt(), 8000))) { log('Loja: a caçada não fechou.'); return; }
      await sleep(5000); // cena da cidade carregando (com lag, andar antes disso erra o caminho)
    }
    // Rota a partir do ponto de chegada: ~2,1 s para baixo e ~1,5 s para a esquerda.
    await walk('ArrowDown', 2100);
    await walk('ArrowLeft', 1500);
    let open = await talk();
    const search = [['ArrowLeft', 300], ['ArrowRight', 600], ['ArrowLeft', 300], ['ArrowUp', 300], ['ArrowDown', 600],
      ['ArrowUp', 300], ['ArrowLeft', 600], ['ArrowDown', 300], ['ArrowRight', 1200], ['ArrowUp', 600], ['ArrowLeft', 1200]];
    for (const [k, ms] of search) {
      if (open || shopOpen()) break; // a loja pode abrir atrasada, depois do fim da espera do talk()
      await walk(k, ms);
      open = await talk();
    }
    open = open || shopOpen();
    if (!open) {
      // Tenta de novo em 15 min (até 3 vezes seguidas), em vez de esperar as horas inteiras.
      cfg.shopRetries = (cfg.shopRetries || 0) + 1;
      const retry = cfg.shopRetries <= 3;
      if (retry) cfg.lastShop = Date.now() - cfg.shopEveryHours * 3600000 + 15 * 60000;
      saveCfg();
      log(`Loja: não achei o Brok (voltei para a caçada${retry ? '; tento de novo em 15 min' : ''}).`);
      lastHunt = 0;
      await doHunt();
      return;
    }
    cfg.shopRetries = 0;
    saveCfg();
    await sleep(500);
    if (cfg.shopSellJunk || cfg.shopSellRareDups || cfg.shopRareCap) await sellJunk(); // antes das compras: o ouro da venda já entra na conta
    const tab = findButton((t) => /^consumiveis\b/.test(t));
    if (tab) { click(tab); await sleep(400); }
    const all = findButton((t) => /^todos\b/.test(t));
    if (all) { click(all); await sleep(400); }
    const done = [];
    for (const [names, key] of SHOP_SIZES) {
      if (!(cfg[key] > 0)) continue;
      const name = names.find((n) => { const c = shopCard(n); return c && !c.classList.contains('slShopOff'); });
      if (!name) continue;
      const n = await buyItem(name, cfg[key]);
      if (n) done.push(`${n} ${name}`);
    }
    // As essências ficam na aba própria da loja.
    const essTab = document.querySelector('.slTab[data-tab="essences"]');
    if (cfg.shopEssence > 0 && essTab) {
      click(essTab);
      await sleep(400);
      const target = essenceTarget(cfg.shopEssence, cfg.lastKph, cfg.shopEveryHours);
      if (target === ESSENCE_MAX) log(`Loja: ${cfg.shopEveryHours} h de caça pedem mais de ${ESSENCE_MAX} essências; diminua "A cada (horas)".`);
      const n = await buyItem('Essência de Extração', target);
      if (n) done.push(`${n} Essência de Extração`);
    }
    // Boosters: o jogo limita a 10 por semana (renova domingo 00:01) e trava o card quando bate o limite.
    const boostTab = document.querySelector('.slTab[data-tab="boosters"]');
    if (cfg.shopBoostExp && boostTab) {
      click(boostTab);
      await sleep(800); // a aba pergunta ao servidor quantas já foram compradas na semana
      const c = shopCard(BOOST_EXP);
      if (c && !c.classList.contains('slShopBlocked') && !c.classList.contains('slShopOff')) { // Off = limite da semana
        const n = await buyItem(BOOST_EXP, ownedOf(c) + 10, cfg.shopBoostReserve);
        if (n) done.push(`${n} ${BOOST_EXP}`);
      }
    }
    log(done.length ? `Loja do Brok: comprei ${done.join(', ')}.` : 'Loja do Brok: estoque já estava completo.');
    // A tela de venda e a loja são janelas separadas (.slWin): fecha as duas pelo ✕.
    for (let i = 0; i < 3; i++) {
      const el = visQ('.slSell') || visQ('.slShopCard');
      if (!el) break;
      closeWin(el);
      await sleep(500);
    }
    if (cfg.shopBoostExp) await useBoosts();
    lastHunt = 0;
    await doHunt();
  }

  // Usa na bolsa as Cargas de Boost de EXP (compradas ou ganhas na Ascensão). Cada uma soma 1 h ao boost,
  // e o tempo só corre caçando: usar todas de uma vez não desperdiça nada.
  const BOOST_EXP = 'Carga de Boost de EXP';
  async function useBoosts() {
    if (!(await openInventory())) return;
    const search = visQ('input.slInvSearch');
    if (!search) { await closePanels(); return; }
    search.value = BOOST_EXP;
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(1200); // a busca da bolsa espera a digitação parar
    const cell = [...document.querySelectorAll('.slInvGrid .slInvCell:not(.slInvPad)')].find(visible);
    const detailIs = () => norm((visQ('.slInvDetailName') || {}).textContent) === norm(BOOST_EXP);
    if (cell) click(cell);
    const use = cell && (await waitFor(detailIs, 2000)) && (await waitFor(() =>
      findButton((t) => /^usar todas \(\d+\)$/.test(t)) || findButton((t) => t === 'usar'), 2000));
    if (use) {
      const n = num(use.innerText) || 1;
      click(use);
      await sleep(800);
      log(`Boost: usei ${n} ${BOOST_EXP} (+${n} h de EXP, o tempo corre caçando).`);
    }
    const x = visQ('button.slInvSearchX');
    if (x) click(x);
    await closePanels();
  }

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------
  let running = false;
  let lastLevel = null;
  let lastEquip = 0;
  let lastPoints = 0;
  let lastTeam = 0;
  let lastHunt = 0;
  let lastTalents = 0;
  let lastRewards = 0;
  let lastMail = 0;
  let lastExped = 0;
  let lastEnchant = 0;
  let lastStats = 0;
  let lastImbue = 0;
  let lastPromo = 0;
  let lastCollections = 0;
  let inDungeon = false; // visto na última rodada de caçada: Loja e Promoção esperam a corrida acabar
  let lastDungeon = 0;
  let mailSoon = 0;

  function readLevel() {
    const card = document.querySelector('.slHudCard');
    const t = norm(card ? card.innerText : '');
    const m = t.match(/nivel (\d+)/);
    return m ? Number(m[1]) : null;
  }

  function userIsTyping() {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable) && !a.closest('#lvlAutoRoot');
  }

  async function tick(force = false) {
    if (running || (!cfg.enabled && !force)) return;
    if (!document.querySelector('.slHudCard')) return; // ainda não entrou no jogo
    if (userIsTyping() || isBusyScene()) return;
    running = true;
    setStatus('trabalhando…');
    try {
      const now = Date.now();
      const lvl = readLevel();
      const levelUp = lvl !== null && lastLevel !== null && lvl > lastLevel;
      if (lvl !== null) lastLevel = lvl;
      // O "+N" do cartão (.slHudPoints) só aparece com pontos livres: é o sinal
      // mais confiável (no IdleDeck o cartão compacto nem mostra "Nível N").
      // Espera 1 min entre tentativas para não ficar em loop se algo falhar.
      const pendingBtn = document.querySelector('button.slHudPoints');
      const hasPending = visible(pendingBtn) && Number((pendingBtn.innerText.match(/\d+/) || [0])[0]) >= Math.max(1, cfg.minPoints);
      const pointsDue = hasPending && now - lastPoints > 60000;

      if (cfg.autoPoints && (force || levelUp || pointsDue || now - lastPoints > cfg.pointsEveryMin * 60000)) {
        lastPoints = now;
        await doPoints();
      }
      if (cfg.autoTalents && (force || now - lastTalents > cfg.talentsEveryMin * 60000)) {
        lastTalents = now;
        await doTalents();
      }
      if (cfg.autoEquip && (force || levelUp || now - lastEquip > cfg.equipEveryMin * 60000)) {
        lastEquip = now;
        await doEquip();
      }
      if (cfg.autoTeam && (force || now - lastTeam > cfg.teamEveryMin * 60000)) {
        lastTeam = now;
        await doTeam();
      }
      // Coleções depois do equipamento: uma peça melhor que acabou de cair é vestida antes, e vestida nunca é registrada.
      if (cfg.autoCollections && (force || now - lastCollections > cfg.collectionsEveryMin * 60000)) {
        lastCollections = now;
        if (cfg.autoEquip && lastEquip !== now) { lastEquip = now; await doEquip(); }
        await doCollections();
      }
      // Forja antes das Missões: "Encante um item até +1" já sai resgatado na mesma rodada.
      if (cfg.autoEnchant && (force || now - lastEnchant > cfg.enchantEveryMin * 60000)) {
        lastEnchant = now;
        await doEnchant();
      }
      if (cfg.autoImbue && (force || now - lastImbue > cfg.imbueEveryMin * 60000)) {
        lastImbue = now;
        await doImbue();
      }
      // Expedições antes das Missões: enviar uma conta para o objetivo diário "Envie 1 expedição".
      if (cfg.autoExped && (force || now - lastExped > cfg.expedEveryMin * 60000)) {
        lastExped = now;
        await doExpeditions();
      }
      if (cfg.autoRewards && (force || now - lastRewards > cfg.rewardsEveryMin * 60000)) {
        lastRewards = now;
        await doMissions();
        await doDaily();
        await doPass();
      }
      if (cfg.autoRewards && (force || (mailSoon && now > mailSoon) || now - lastMail > cfg.rewardsEveryMin * 60000)) {
        lastMail = now;
        mailSoon = 0;
        await doMail();
      }
      // Loja: a cada N horas, ou logo que estiver na cidade (ex.: depois de morrer).
      const shopAge = now - (cfg.lastShop || 0);
      if (cfg.autoShop && !force && !(inDungeon && inHunt()) && (shopAge > cfg.shopEveryHours * 3600000 || (!inHunt() && shopAge > 30 * 60000))) {
        await doShop();
        lastHunt = now;
      }
      if (cfg.autoPromo && now - lastPromo > cfg.promoEveryMin * 60000 && !(inDungeon && inHunt()) && atRankCap()) {
        lastPromo = now;
        await doPromotion();
        lastHunt = 0; // depois do teste o jogo leva para a cidade: volta a caçar na mesma rodada
      }
      // Masmorras antes da caçada: entrando, a rodada de caçada já vê a corrida e não troca de área.
      if (cfg.autoDungeon && (force || now - lastDungeon > cfg.dungeonEveryMin * 60000)) {
        lastDungeon = now;
        await doDungeon();
      }
      // No modo Codex olha o progresso a cada 5 min: 200 abates num mapa antigo saem rápido.
      const huntGap = cfg.autoCodex && cfg.codexTarget ? Math.min(5, cfg.huntEveryMin) : cfg.huntEveryMin;
      if (cfg.autoHunt && (force || levelUp || now - lastHunt > huntGap * 60000)) {
        lastHunt = now;
        await doHunt();
      }
      if (now - lastStats > 3600000 && inHunt() && logStats()) lastStats = now;
    } catch (e) {
      log('Erro: ' + (e && e.message ? e.message : e));
      await closePanels().catch(() => {});
    } finally {
      running = false;
      setStatus(cfg.enabled ? 'ligado' : 'desligado');
    }
  }

  // ---------------------------------------------------------------------------
  // Trava de morte: conta as mortes (tela .slHudDeath do jogo). Com N mortes dentro
  // da janela, a caçada passa a usar uma área abaixo por um tempo. Também fecha o
  // aviso "Seu caçador morreu" depois que o caçador volta para a cidade.
  // ---------------------------------------------------------------------------
  let wasDead = false;
  function deathWatch() {
    if (!document.querySelector('.slHudCard')) return;
    const dead = visible(document.querySelector('.slHudDeath'));
    if (dead && !wasDead && Date.now() - promoAt > 10 * 60000) { // morte no teste de promoção não conta
      const now = Date.now();
      const win = Math.max(1, cfg.deathWindowMin) * 60000;
      cfg.deaths = (cfg.deaths || []).filter((t) => now - t < win);
      cfg.deaths.push(now);
      saveCfg();
      log(`Morri (${cfg.deaths.length} em ${cfg.deathWindowMin} min).`);
      // Quem não é líder da party não desce sozinho (sairia da caçada do grupo).
      if (cfg.enabled && cfg.deathGuard && !partyLeaderIsOther() && cfg.deaths.length >= Math.max(1, cfg.deathLimit)) {
        cfg.huntPauseUntil = now + Math.max(5, cfg.deathPauseMin) * 60000;
        cfg.deaths = [];
        saveCfg();
        lastHunt = 0; // a próxima rodada já desce de área
        log(`Trava de morte: ${cfg.deathLimit} mortes seguidas. Caço uma área abaixo até ${new Date(cfg.huntPauseUntil).toLocaleTimeString()}.`);
      }
    }
    wasDead = dead;
    if (!dead && cfg.enabled) {
      const pop = [...document.querySelectorAll('.slHudPopupLoss')].find((p) => visible(p) && /morreu/.test(norm(p.innerText)));
      if (pop) {
        const ok = buttons(pop.closest('.slHudPopups') || pop).find((b) => /^entendi\b/.test(norm(b.innerText)));
        if (ok) click(ok);
      }
    }
  }
  setInterval(deathWatch, 2000);

  // Checa a cada ~20 s se o nível mudou; as ações em si respeitam os intervalos.
  (async function loop() {
    for (;;) {
      await sleep(jitter(20000));
      await tick(false);
    }
  })();

  // ---------------------------------------------------------------------------
  // Painel
  // ---------------------------------------------------------------------------
  let $status, $log, $buildSel, $talSel;

  // Planos da classe atual (descoberta ao abrir os Talentos; antes disso, mostra todos).
  function renderTalentSelect() {
    if (!$talSel || !PLANS) return;
    const cls = Object.keys(PLANS).find((c) => PLANS[c].some((p) => p.build === cfg.talentPlanSeen));
    const names = cls ? PLANS[cls].map((p) => p.build) : Object.values(PLANS).flat().map((p) => p.build);
    $talSel.innerHTML = '';
    for (const n of ['', ...names]) {
      const o = document.createElement('option');
      o.value = n;
      o.textContent = n || 'Igual à build de atributos';
      if (norm(n) === norm(cfg.talentBuild)) o.selected = true;
      $talSel.appendChild(o);
    }
  }

  function setStatus(s) { if ($status) $status.textContent = s; }
  function renderLog() { if ($log) $log.textContent = (cfg.log || []).join('\n'); }
  function renderBuildSelect() {
    if (!$buildSel) return;
    const opts = ['', ...(cfg.knownBuilds || [])];
    $buildSel.innerHTML = '';
    for (const n of opts) {
      const o = document.createElement('option');
      o.value = n;
      o.textContent = n || 'Build padrão da classe';
      if (norm(n) === norm(cfg.buildName)) o.selected = true;
      $buildSel.appendChild(o);
    }
  }

  // No IdleDeck o menu nativo do <select> abre atrás do painel. Então mostra um botão com o
  // valor escolhido e abre a lista (o próprio <select size>) por cima, dentro do painel.
  function dropdown(sel) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dd';
    const sync = () => { btn.textContent = `${sel.selectedOptions[0]?.textContent || '—'} ▾`; };
    const close = () => { sel.classList.remove('show'); sync(); };
    btn.addEventListener('click', () => {
      for (const s of document.querySelectorAll('#lvlAutoRoot select.show')) if (s !== sel) s.classList.remove('show');
      sel.classList.toggle('show');
    });
    sel.addEventListener('change', close);
    sel.addEventListener('click', close); // clicar na opção que já estava escolhida também fecha
    new MutationObserver(sync).observe(sel, { childList: true }); // as listas de build são recriadas
    sel.before(btn);
    sync();
  }

  function buildPanel() {
    const root = document.createElement('div');
    root.id = 'lvlAutoRoot';
    root.innerHTML = `
      <style>
        #lvlAutoRoot{position:fixed;left:12px;bottom:12px;z-index:2147483647;font:12px/1.4 system-ui,sans-serif;color:#eee}
        #lvlAutoRoot .fab{background:#7c4dff;color:#fff;border:0;border-radius:6px;padding:6px 10px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px #0008}
        #lvlAutoRoot .fab.on{background:#2ecc71;color:#06210f}
        #lvlAutoRoot .box{display:none;margin-bottom:6px;width:280px;max-width:calc(100vw - 24px);max-height:calc(100vh - 64px);overflow-y:auto;box-sizing:border-box;background:#15121f;border:1px solid #4b3a8a;border-radius:8px;padding:10px;box-shadow:0 4px 16px #000a}
        #lvlAutoRoot.open .box{display:block}
        #lvlAutoRoot label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:5px 0;position:relative}
        #lvlAutoRoot .dd{background:#221c33;color:#eee;border:1px solid #4b3a8a;border-radius:4px;padding:2px 6px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;text-align:left}
        #lvlAutoRoot select[size]{display:none;position:absolute;right:0;top:100%;z-index:1;width:180px;max-width:none;box-shadow:0 4px 12px #000c}
        #lvlAutoRoot select[size].show{display:block}
        #lvlAutoRoot option:checked{background:#7c4dff linear-gradient(#7c4dff,#7c4dff);color:#fff}
        #lvlAutoRoot select,#lvlAutoRoot input[type=number],#lvlAutoRoot input[type=text]{height:auto;background:#221c33;color:#eee;border:1px solid #4b3a8a;border-radius:4px;padding:2px 4px;max-width:150px}
        #lvlAutoRoot input[type=number]{width:56px}
        #lvlAutoRoot h4{margin:8px 0 2px;font-size:11px;letter-spacing:.06em;color:#b9a7ff;text-transform:uppercase}
        #lvlAutoRoot .row{display:flex;gap:6px;margin-top:8px}
        #lvlAutoRoot .row button{flex:1;background:#2a2342;color:#eee;border:1px solid #4b3a8a;border-radius:4px;padding:4px;cursor:pointer}
        #lvlAutoRoot pre{max-height:110px;overflow:auto;background:#0d0b14;border-radius:4px;padding:6px;margin:6px 0 0;white-space:pre-wrap;font-size:11px;color:#bbb}
        #lvlAutoRoot .st{color:#9f9}
      </style>
      <div class="box">
        <label><b>Automação</b><input type="checkbox" data-k="enabled"></label>
        <div>Status: <span class="st"></span></div>
        <h4>Pontos de atributo</h4>
        <label>Distribuir sozinho<input type="checkbox" data-k="autoPoints"></label>
        <label>Build<select size="4" data-k="buildName"></select></label>
        <label>Mínimo de pontos<input type="number" min="1" max="500" data-k="minPoints"></label>
        <label>Checar a cada (min)<input type="number" min="2" max="240" data-k="pointsEveryMin"></label>
        <h4>Talentos</h4>
        <label>Investir sozinho<input type="checkbox" data-k="autoTalents"></label>
        <label>Plano<select size="4" data-k="talentBuild"></select></label>
        <label>Checar a cada (min)<input type="number" min="5" max="240" data-k="talentsEveryMin"></label>
        <h4>Equipamento</h4>
        <label>Equipar melhores sozinho<input type="checkbox" data-k="autoEquip"></label>
        <label>Critério<select size="4" data-k="criterion">${CRITERIA.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}</select></label>
        <label>A cada (min)<input type="number" min="2" max="240" data-k="equipEveryMin"></label>
        <label>Encantar vestidas (só garantido)<input type="checkbox" data-k="autoEnchant"></label>
        <label>A cada (min)<input type="number" min="5" max="240" data-k="enchantEveryMin"></label>
        <label>Imbuir vestidas (nível I)<input type="checkbox" data-k="autoImbue"></label>
        <label>A cada (min)<input type="number" min="15" max="720" data-k="imbueEveryMin"></label>
        <label>Ordem do imbuimento<input type="text" data-k="imbueOrder"></label>
        <label>Registrar prontos nas Coleções<input type="checkbox" data-k="autoCollections"></label>
        <label>A cada (min)<input type="number" min="10" max="720" data-k="collectionsEveryMin"></label>
        <h4>Promoção de rank</h4>
        <label>Tentar o teste no limite do rank<input type="checkbox" data-k="autoPromo"></label>
        <label>A cada (min)<input type="number" min="10" max="240" data-k="promoEveryMin"></label>
        <h4>Exército</h4>
        <label>Montar melhor time sozinho<input type="checkbox" data-k="autoTeam"></label>
        <label>A cada (min)<input type="number" min="5" max="240" data-k="teamEveryMin"></label>
        <label>Equipar melhores nas sombras<input type="checkbox" data-k="shadowGear"></label>
        <label>Vagas para treinar sombra<input type="checkbox" data-k="shadowTrainee"></label>
        <label>Quantas (1 = vaga 6, 2 = vagas 5 e 6)<input type="number" min="1" max="2" data-k="traineeSlots"></label>
        <h4>Recompensas</h4>
        <label>Resgatar Missões, Diária, Correio e Passe<input type="checkbox" data-k="autoRewards"></label>
        <label>A cada (min)<input type="number" min="5" max="240" data-k="rewardsEveryMin"></label>
        <label>Expedições (só fora do time)<input type="checkbox" data-k="autoExped"></label>
        <label>A cada (min)<input type="number" min="5" max="240" data-k="expedEveryMin"></label>
        <h4>Caçada</h4>
        <label>Ir para a área recomendada<input type="checkbox" data-k="autoHunt"></label>
        <label>Checar a cada (min)<input type="number" min="5" max="240" data-k="huntEveryMin"></label>
        <label>Modo Codex: voltar a mapas antigos até pegar os pontos de talento<input type="checkbox" data-k="autoCodex"></label>
        <label>Comparar EXP/h com a área de baixo<input type="checkbox" data-k="expCompare"></label>
        <label>Medir cada área por (min)<input type="number" min="5" max="120" data-k="expSampleMin"></label>
        <label>Descer de área após mortes<input type="checkbox" data-k="deathGuard"></label>
        <label>Mortes em 15 min para descer<input type="number" min="1" max="10" data-k="deathLimit"></label>
        <label>Ficar na área de baixo (min)<input type="number" min="5" max="480" data-k="deathPauseMin"></label>
        <h4>Masmorras</h4>
        <label>Entrar com as chaves da mochila<input type="checkbox" data-k="autoDungeon"></label>
        <label>A cada (min)<input type="number" min="10" max="240" data-k="dungeonEveryMin"></label>
        <h4>Loja do Brok</h4>
        <label>Comprar poções, Revivers e essências<input type="checkbox" data-k="autoShop"></label>
        <label>A cada (horas)<input type="number" min="1" max="48" data-k="shopEveryHours"></label>
        <label>Poção de vida (manter)<input type="number" min="0" max="10000" data-k="shopHp"></label>
        <label>Poção de mana (manter)<input type="number" min="0" max="10000" data-k="shopMp"></label>
        <label>Reviver (manter)<input type="number" min="0" max="999" data-k="shopRevive"></label>
        <label>Essência (mínimo)<input type="number" min="0" max="9999" data-k="shopEssence"></label>
        <label>Vender peças Comum/Incomum<input type="checkbox" data-k="shopSellJunk"></label>
        <label>Vender Raras repetidas<input type="checkbox" data-k="shopSellRareDups"></label>
        <label>Limitar Raras na mochila<input type="checkbox" data-k="shopRareCap"></label>
        <label>Máximo de Raras<input type="number" min="5" max="500" data-k="shopRareMax"></label>
        <label>Reserva de ouro<input type="number" min="0" max="99999999" data-k="shopGoldReserve"></label>
        <label>Comprar e usar Boost de EXP (10/semana)<input type="checkbox" data-k="shopBoostExp"></label>
        <label>Ouro mínimo para o boost<input type="number" min="0" max="999999999" data-k="shopBoostReserve"></label>
        <div class="row"><button data-act="now">Rodar agora</button><button data-act="shop">Comprar agora</button><button data-act="clear">Limpar log</button></div>
        <pre></pre>
      </div>
      <button class="fab">AUTO</button>`;
    document.body.appendChild(root);

    $status = root.querySelector('.st');
    $log = root.querySelector('pre');
    $buildSel = root.querySelector('select[data-k="buildName"]');
    $talSel = root.querySelector('select[data-k="talentBuild"]');
    const fab = root.querySelector('.fab');

    const paintFab = () => { fab.classList.toggle('on', !!cfg.enabled); fab.textContent = cfg.enabled ? 'AUTO ✓' : 'AUTO'; };

    for (const el of root.querySelectorAll('[data-k]')) {
      const k = el.dataset.k;
      if (el.type === 'checkbox') el.checked = !!cfg[k];
      else if (k !== 'buildName' && k !== 'talentBuild') el.value = cfg[k];
      el.addEventListener('change', () => {
        if (el.type === 'checkbox') cfg[k] = el.checked;
        else if (el.type === 'number' || k === 'criterion') cfg[k] = el.value !== '' && Number.isFinite(Number(el.value)) ? Number(el.value) : DEFAULTS[k];
        else cfg[k] = el.value;
        saveCfg();
        paintFab();
        setStatus(cfg.enabled ? 'ligado' : 'desligado');
        if (k === 'autoCodex') { cfg.codexTarget = null; cfg.codexSkip = {}; cfg.codexIdleUntil = 0; saveCfg(); lastHunt = 0; }
        if (k === 'enabled' && cfg.enabled) { lastEquip = 0; lastPoints = 0; lastTeam = 0; lastHunt = 0; lastTalents = 0; lastRewards = 0; lastMail = 0; lastExped = 0; lastEnchant = 0; lastImbue = 0; lastCollections = 0; lastDungeon = 0; tick(false); }
      });
      // não deixar as teclas do painel virarem atalho do jogo
      el.addEventListener('keydown', (e) => e.stopPropagation());
    }
    for (const s of root.querySelectorAll('select')) dropdown(s); // depois do valor salvo, para o botão já mostrar a escolha
    root.querySelector('[data-act="now"]').addEventListener('click', () => tick(true));
    root.querySelector('[data-act="shop"]').addEventListener('click', async () => {
      if (running) return;
      running = true; setStatus('indo na loja…');
      try { await doShop(); } catch (e) { log('Erro: ' + (e && e.message ? e.message : e)); }
      finally { running = false; setStatus(cfg.enabled ? 'ligado' : 'desligado'); }
    });
    root.querySelector('[data-act="clear"]').addEventListener('click', () => { cfg.log = []; saveCfg(); renderLog(); });
    fab.addEventListener('click', () => root.classList.toggle('open'));

    renderBuildSelect();
    renderTalentSelect();
    renderLog();
    paintFab();
    setStatus(cfg.enabled ? 'ligado' : 'desligado');
  }

  buildPanel();
})();
