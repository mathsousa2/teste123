// Ficha única de cada módulo M4. Ao criar um módulo novo, adicione a ficha
// AQUI e faça os pontos consumirem daqui — não duplique nome/cor/ícone/rota
// em telas.



export type ModuleStatus = "active" | "soon" | "future";
export type ModuleKey = "finance" | "care" | "human" | "legal" | "supply";

/**
 * Identidade do e-mail do módulo. Consumida pelo construtor compartilhado
 * (`src/lib/shared/inviteEmail.ts`) — nenhuma cor de e-mail mora em template.
 */
export type ModuleMailTheme = {
  /** Remetente completo, no formato "Nome <endereco@dominio>". */
  from: string;
  moduleName: string;
  /** Sufixo colorido do logotipo ("Care", "Finance"). */
  short: string;
  subtitle: string;
  logoUrl: string;
  font: string;
  dark: boolean;
  width: number;
  pageBg: string; pageBgImg?: string | null;
  panelBg: string; panelBgImg?: string | null;
  headerBg: string; headerBgImg?: string | null;
  footerBg: string; footerBgImg?: string | null;
  border: string;
  headerBorder: string;
  accent: string;
  accentText: string;
  linkColor: string;
  heading: string;
  text: string;
  muted: string;
  strong: string;
  nameColor: string;
  footerColor: string;
  footerText: string;
  /** Frase que explica o módulo para quem nunca entrou. */
  explain: string;
  /** Como o módulo fala do escopo do acesso. */
  scopeWording: "unidade" | "lista";
  /** Início do assunto; o escopo entra depois de " — ". */
  subjectPrefix: string;
};

/** Cores da tela de aceite de convite (e telas irmãs) do módulo. */
export type ModuleBrand = {
  accent: string;
  accentText: string;
  iconBorder?: string;
  pageBg: string;
  panelBg: string;
  border: string;
  heading: string;
  text: string;
  muted: string;
  inputBg: string;
  inputBorder: string;
  chipBg: string;
  chipText: string;
  noteBg: string;
  noteBorder: string;
};

/**
 * Um item do menu do usuário. Mora na ficha do módulo porque muda por módulo —
 * e é exatamente por isso que ele NÃO pode voltar a ser escrito no AppShell.
 */
export type ModuleMenuItem = {
  to: string;
  label: string;
  /** Nome do ícone lucide, resolvido no AppShell. */
  icon: string;
  /**
   * Quem enxerga:
   *  · "admin_app" — só quem tem o papel `admin` global (comportamento de hoje);
   *  · "modulo"    — qualquer um que já esteja dentro do módulo.
   */
  nivel: "admin_app" | "modulo";
  /** Agrupa itens sob um submenu; ausente = item solto. */
  grupo?: string;
  grupoIcon?: string;
};

/**
 * Submarca do módulo no Brandbook M4 v1.0 (23/11/2026): o nome novo, a IA
 * própria (nome de constelação), o ícone (o M com o símbolo encaixado) e a cor.
 * `cor` vale no claro; `corEscuro` é a mesma cor clareada para fundo grafite.
 * 🔴 Por decisão do Gustavo (24/11/2026), por enquanto SÓ o /hub lê isto: por
 * dentro dos módulos continuam `name`/`short`/`brand` de sempre.
 * ⚠️ Cores e ícones saíram do PDF do manual — provisórios até os vetores.
 * Os VETORES chegaram com o kit final (07/12/2026) e entram em campos novos:
 * `simbolo`/`corSimbolo` (símbolo do módulo) e `iaSimbolo`/`iaCor` (constelação
 * da IA). Por enquanto só a página principal lê estes; o /hub segue com
 * `icone`/`cor` até a troca ser pedida.
 */
export type ModuleSubmarca = {
  nome: string;
  ia: string;
  icone: string;
  cor: string;
  corEscuro: string;
  simbolo: string;
  corSimbolo: string;
  iaSimbolo: string;
  iaCor: string;
};

/**
 * A cor do módulo POR DENTRO (rebranding interno, 08/12/2026 — «siga fielmente
 * o manual em todas as telas»). Hex EXATOS das paletas do kit final
 * (`~/Downloads/M4 2/02. Logotipos/02. Módulos/<módulo>/02. Cores/*.pdf`).
 *
 * Manual 3.7: «O petróleo domina, o off-white e o grafite sustentam, e as
 * cores vivas aparecem como identificação — no ícone do módulo, no destaque da
 * tela. Usadas como fundo de tudo, cansam.» Por isso o módulo NÃO pinta o
 * chão: o chão é o do casco M4 (`.m4-tema`, claro/escuro pela Aparência), e a
 * cor entra só em `--primary` (botão, aba ativa, foco, 1ª série do gráfico).
 *
 * O `FaviconSwitcher` escreve estes valores como `--mod-*` no documento; o
 * `area.css` os usa com o marinho/verde da M4 como reserva (fora de módulo).
 *
 * Contraste medido (WCAG, 08/12): `acento` com `acentoTexto` ≥ 4,5:1;
 * `tinta` ≥ 4,5:1 no fundo claro #E5E1DA; `acentoEscuro` ≥ 5:1 no cartão
 * grafite #2d2d2c, com o marinho por cima ≥ 5:1. No escuro o tom do kit não
 * passa (≈3:1), então `acentoEscuro` é o mesmo tom misturado com branco.
 */
export type ModuleCores = {
  /** Cor de identificação do kit (a mais viva que aguenta texto branco). */
  acento: string;
  acentoTexto: string;
  /** Mesma cor, escura o bastante para TEXTO e ícone sobre o claro. */
  tinta: string;
  /** No modo escuro: o tom do kit clareado (texto e botão). */
  acentoEscuro: string;
  acentoEscuroTexto: string;
  /** Ícone do módulo: quadrado na cor VIVA do módulo com o símbolo CREME
   * (#F4F1EA) — opção «A» escolhida pelo Gustavo em 08/12/2026. Fundo e símbolo
   * nunca no mesmo tom nem em tom vizinho (símbolo escuro sobre vivo ficou
   * «apagado», contraste 1,7–3,1; creme dá 3,9–5,6). */
  iconeFundo: string;
  iconeSimbolo: string;
  /** Opcional: positivo próprio quando a cor do módulo é verde (Contas). */
  positivo?: string;
  positivoEscuro?: string;
};

export type ModuleDef = {
  key: ModuleKey;
  name: string;
  short: string;
  subtitle: string;
  desc: string;
  color: string;
  submarca: ModuleSubmarca;
  cores: ModuleCores;
  status: ModuleStatus;
  pathPrefix: string | null;
  home: string | null;
  loginPath: string | null;
  /** Tela de redefinição de senha do módulo (dentro do escopo do PWA). */
  resetPath: string | null;
  /** Tela de aceite de convite do módulo (dentro do escopo do PWA). */
  invitePath: string | null;
  iconSvg: string | null;
  appleIcon: string | null;
  manifest: string | null;
  /** Cor da barra de status / theme-color do módulo (fonte única). */
  themeColor: string;
  /** Título usado pelo iOS na tela de início (apple-mobile-web-app-title). */
  appleTitle: string;
  /** Abas fixas do módulo na barra do AppShell (o Contas monta as dele por papel, no AppShell). */
  abas?: { to: string; label: string }[];
  /** Título do documento (<title>) das telas do módulo. */
  headTitle: string;
  /** Prefixo dos PNGs de splash do iOS (`<prefix>-750x1334.png`). */
  splashPrefix: string | null;
  /**
   * Quando as rotas do módulo são ssr:false, o head renderizado no servidor
   * não reflete a identidade do módulo — o server.ts precisa reescrever.
   */
  ssrHeadRewrite: boolean;
  rolesTable: string | null;
  mailFrom: string | null;
  /** Identidade do e-mail; null enquanto o módulo não envia e-mail. */
  mail: ModuleMailTheme | null;
  /** Cores das telas próprias do módulo; null enquanto não existem. */
  brand: ModuleBrand | null;
  /** Itens que este módulo põe no menu do usuário. `null` = nenhum. */
  menu: ModuleMenuItem[] | null;
};

/** Fonte única do endereço público. Exportado porque o e-mail precisa de
 * link absoluto — e um link de e-mail montado no cliente sairia `localhost`. */
export const SITE = "https://m4gestaofitness.com.br";


/** Neutros da M4 nos e-mails (manual 3.7: petróleo domina, off-white sustenta).
 * Contraste medido no branco: heading #0F2E3D 14,1:1 · text #3C5560 7,9:1 ·
 * muted #5B6E75 5,3:1. O acento do módulo (texto do nome e fundo do botão)
 * passa 4,5:1 no branco em todos (ver `ModuleCores`). */
function mailClaro(p: {
  from: string; moduleName: string; short: string; subtitle: string; logoUrl: string;
  acento: string; acentoTexto: string; link: string; footerText: string; explain: string;
  scopeWording: "unidade" | "lista"; subjectPrefix: string;
}): ModuleMailTheme {
  return {
    from: p.from, moduleName: p.moduleName, short: p.short, subtitle: p.subtitle, logoUrl: p.logoUrl,
    font: "'Manrope',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif",
    dark: false, width: 520,
    pageBg: "#E5E1DA", pageBgImg: null, panelBg: "#ffffff", panelBgImg: null,
    headerBg: "#ffffff", headerBgImg: null, footerBg: "#F4F1EA", footerBgImg: null,
    border: "#D6D0C5", headerBorder: "#E5E1DA",
    accent: p.acento, accentText: p.acentoTexto, linkColor: p.link,
    heading: "#0F2E3D", text: "#3C5560", muted: "#5B6E75", strong: "#0F2E3D",
    nameColor: "#0F2E3D", footerColor: "#5B6E75", footerText: p.footerText,
    explain: p.explain, scopeWording: p.scopeWording, subjectPrefix: p.subjectPrefix,
  };
}

/** As telas próprias do módulo (login, convite, senha, splash) seguem o casco
 * M4: cada cor é um TOKEN, então o claro/escuro da Aparência vale nelas também,
 * e o acento é o do módulo (`--primary`, escrito pelo FaviconSwitcher). */
const BRAND_M4: ModuleBrand = {
  accent: "var(--primary)", accentText: "var(--primary-foreground)",
  pageBg: "var(--background)", panelBg: "var(--card)", border: "var(--border)",
  heading: "var(--foreground)", text: "var(--card-foreground)", muted: "var(--muted-foreground)",
  inputBg: "var(--background)", inputBorder: "var(--input)",
  chipBg: "var(--muted)", chipText: "var(--foreground)",
  noteBg: "var(--muted)", noteBorder: "var(--border)",
};

export const MODULES: Record<ModuleKey, ModuleDef> = {
  finance: {
    key: "finance",
    name: "M4 Contas",
    short: "Contas",
    subtitle: "FINANCEIRO",
    desc: "DRE, lançamentos e indicadores.",
    // Paleta do kit «Contas» (#0C3004 · #326627 · #477C3E). O vermelho #B51F14
    // era o da Gaviões; saiu no rebranding interno (08/12/2026).
    color: "#477C3E",
    submarca: { nome: "M4 Contas", ia: "Mensa", icone: "/marca/modulos/finance.png", cor: "#3E8B78", corEscuro: "#5FB39D",
      simbolo: "/marca/modulos/finance.svg", corSimbolo: "#477C3E", iaSimbolo: "/marca/ias/mensa.svg", iaCor: "#477C3E" },
    cores: {
      acento: "#477C3E", acentoTexto: "#ffffff", tinta: "#326627",
      acentoEscuro: "#82A67C", acentoEscuroTexto: "#0F2E3D",
      iconeFundo: "#477C3E", iconeSimbolo: "#F4F1EA",
      // Decisão do Gustavo (24/11): no Contas o positivo deixa de ser verde.
      positivo: "#1E5F9E", positivoEscuro: "#7DB8E8",
    },
    status: "active",
    pathPrefix: "/contas",
    home: "/contas/lancamentos",
    loginPath: "/contas/login",
    resetPath: "/contas/reset-password",
    iconSvg: "/icons/finance.svg?v=2",
    appleIcon: "/icons/finance-180.png?v=2",
    manifest: "/manifest-finance.webmanifest",
    themeColor: "#0F2E3D",
    appleTitle: "M4 Contas",
    headTitle: "M4 Contas — Gestão financeira",
    splashPrefix: "/icons/finance-splash",
    ssrHeadRewrite: false,
    rolesTable: "profiles.role",
    mailFrom: "finance@m4gestaofitness.com.br",
    invitePath: "/contas/convite",
    mail: mailClaro({
      from: "M4 Contas <finance@m4gestaofitness.com.br>",
      moduleName: "M4 Contas",
      short: "Contas",
      subtitle: "Gestão financeira",
      logoUrl: `${SITE}/icons/finance-192.png?v=2`,
      acento: "#477C3E", acentoTexto: "#ffffff", link: "#326627",
      footerText: "M4 Contas — Gestão financeira das suas unidades",
      explain:
        "No M4 Contas você acompanha o resultado das suas unidades: faturamento, despesas, resultado do mês e a sua participação. Clique abaixo para criar seu acesso.",
      scopeWording: "lista",
      subjectPrefix: "Seu acesso ao M4 Contas",
    }),
    brand: BRAND_M4,
    menu: [
      { to: "/contas/usuarios", label: "Usuários", icon: "Users", nivel: "admin_app", grupo: "Administração", grupoIcon: "SlidersHorizontal" },
      { to: "/contas/backup", label: "Backup", icon: "Archive", nivel: "admin_app", grupo: "Administração", grupoIcon: "SlidersHorizontal" },
      { to: "/contas/integracao-evo", label: "EVO", icon: "Plug", nivel: "admin_app", grupo: "Integração", grupoIcon: "Plug" },
      { to: "/contas/integracao-banco", label: "Banco (Santander)", icon: "Landmark", nivel: "admin_app", grupo: "Integração", grupoIcon: "Plug" },
    ],
  },
  care: {
    key: "care",
    name: "M4 Zelo",
    short: "Zelo",
    subtitle: "MANUTENÇÃO",
    desc: "Manutenção e ordens de serviço.",
    // Paleta do kit «Zelo» (#335A60 · #0E819D). O âmbar saiu em 08/12/2026.
    color: "#0E819D",
    submarca: { nome: "M4 Zelo", ia: "Norma", icone: "/marca/modulos/care.png", cor: "#3A7F9A", corEscuro: "#5BA6C4",
      simbolo: "/marca/modulos/care.svg", corSimbolo: "#0E819D", iaSimbolo: "/marca/ias/norma.svg", iaCor: "#0E819D" },
    cores: {
      acento: "#0E819D", acentoTexto: "#ffffff", tinta: "#335A60",
      acentoEscuro: "#56A7BA", acentoEscuroTexto: "#0F2E3D",
      iconeFundo: "#0E819D", iconeSimbolo: "#F4F1EA",
    },
    status: "active",
    pathPrefix: "/zelo",
    home: "/zelo",
    loginPath: "/zelo/login",
    resetPath: "/zelo/reset-password",
    iconSvg: "/icons/care.svg?v=2",
    appleIcon: "/icons/care-180.png?v=2",
    manifest: "/manifest-care.webmanifest",
    themeColor: "#0F2E3D",
    appleTitle: "M4 Zelo",
    headTitle: "M4 Zelo — Manutenção",
    splashPrefix: "/icons/care-splash",
    ssrHeadRewrite: true,
    rolesTable: "care_user_roles",
    mailFrom: "care@m4gestaofitness.com.br",
    invitePath: null,
    mail: mailClaro({
      from: "M4 Zelo <care@m4gestaofitness.com.br>",
      moduleName: "M4 Zelo",
      short: "Zelo",
      subtitle: "Manutenção",
      logoUrl: `${SITE}/icons/care-mail.png?v=2`,
      acento: "#0E819D", acentoTexto: "#ffffff", link: "#335A60",
      footerText: "M4 Zelo — Manutenção dos equipamentos",
      explain:
        "No M4 Zelo a equipe registra e acompanha a manutenção dos equipamentos da academia. Clique abaixo para criar seu acesso.",
      scopeWording: "unidade",
      subjectPrefix: "Você foi convidado para o M4 Zelo",
    }),
    brand: BRAND_M4,
    menu: null,
  },
  human: {
    key: "human",
    name: "M4 Equipe",
    short: "Equipe",
    subtitle: "PESSOAS",
    desc: "Equipe, jornada e desempenho.",
    color: "#5D51B7",
    submarca: { nome: "M4 Equipe", ia: "Auriga", icone: "/marca/modulos/human.png", cor: "#30265E", corEscuro: "#9A92E0",
      simbolo: "/marca/modulos/human.svg", corSimbolo: "#5D51B7", iaSimbolo: "/marca/ias/auriga.svg", iaCor: "#322762" },
    cores: {
      acento: "#5D51B7", acentoTexto: "#ffffff", tinta: "#5D51B7",
      acentoEscuro: "#9C95D3", acentoEscuroTexto: "#0F2E3D",
      iconeFundo: "#5D51B7", iconeSimbolo: "#F4F1EA",
    },
    // 09/12/2026: abre com Colaboradores (cadastro e convite) — «quem cadastra colaborador é o módulo Equipe».
    status: "active",
    pathPrefix: "/equipe",
    home: "/equipe",
    loginPath: null,
    resetPath: null,
    iconSvg: null,
    appleIcon: null,
    manifest: null,
    themeColor: "#0F2E3D",
    appleTitle: "M4",
    headTitle: "M4",
    splashPrefix: null,
    ssrHeadRewrite: false,
    rolesTable: null,
    mailFrom: null,
    invitePath: null,
    mail: null,
    brand: null,
    menu: null,
  },
  legal: {
    key: "legal",
    name: "M4 Acordo",
    short: "Acordo",
    subtitle: "JURÍDICO",
    desc: "Contratos e conformidade.",
    // Paleta do kit «Acordo» (#1E3547 · #0B3A5E · #2878C0).
    color: "#2878C0",
    submarca: { nome: "M4 Acordo", ia: "Libra", icone: "/marca/modulos/legal.png", cor: "#4378C0", corEscuro: "#78A3E3",
      simbolo: "/marca/modulos/legal.svg", corSimbolo: "#2878C0", iaSimbolo: "/marca/ias/libra.svg", iaCor: "#2878C0" },
    cores: {
      acento: "#2878C0", acentoTexto: "#ffffff", tinta: "#0B3A5E",
      acentoEscuro: "#6BA2D4", acentoEscuroTexto: "#0F2E3D",
      iconeFundo: "#2878C0", iconeSimbolo: "#F4F1EA",
    },
    status: "active",
    pathPrefix: "/acordo",
    home: "/acordo/contratos",
    // Gustavo 10/12/2026: «Apontamentos» é aba fixa no Acordo e no Contas.
    abas: [
      { to: "/acordo/contratos", label: "Contratos" },
      { to: "/acordo/apontamentos", label: "Apontamentos" },
    ],
    loginPath: "/acordo/login",
    resetPath: "/acordo/reset-password",
    iconSvg: "/icons/legal.svg?v=2",
    appleIcon: "/icons/legal-180.png?v=2",
    manifest: "/manifest-legal.webmanifest",
    themeColor: "#0F2E3D",
    appleTitle: "M4 Acordo",
    headTitle: "M4 Acordo — Jurídico",
    splashPrefix: "/icons/legal-splash",
    ssrHeadRewrite: true,
    rolesTable: "legal_user_roles",
    mailFrom: "legal@m4gestaofitness.com.br",
    invitePath: "/acordo/convite",
    mail: mailClaro({
      from: "M4 Acordo <legal@m4gestaofitness.com.br>",
      moduleName: "M4 Acordo",
      short: "Acordo",
      subtitle: "Jurídico",
      logoUrl: `${SITE}/icons/legal-mail.png?v=2`,
      acento: "#2878C0", acentoTexto: "#ffffff", link: "#0B3A5E",
      footerText: "M4 Acordo — Contratos das unidades",
      explain:
        "No M4 Acordo ficam os contratos das unidades: o contrato, os aditivos " +
        "e a conferência do que está escrito neles com o que está lançado no M4 Contas. " +
        "Clique abaixo para criar seu acesso.",
      scopeWording: "lista",
      subjectPrefix: "Você foi convidado para o M4 Acordo",
    }),
    brand: { ...BRAND_M4 },
    menu: [
      { to: "/acordo/usuarios", label: "Acesso", icon: "Users", nivel: "modulo" },
    ],

  },
  supply: {
    key: "supply",
    name: "M4 Insumo",
    short: "Insumo",
    subtitle: "SUPRIMENTOS",
    desc: "Estoque e compras.",
    color: "#0D8777",
    submarca: { nome: "M4 Insumo", ia: "Eridanus", icone: "/marca/modulos/supply.png", cor: "#3E8676", corEscuro: "#62AE9C",
      simbolo: "/marca/modulos/supply.svg", corSimbolo: "#0D8777", iaSimbolo: "/marca/ias/eridanus.svg", iaCor: "#0D8777" },
    cores: {
      acento: "#0E594C", acentoTexto: "#ffffff", tinta: "#0E594C",
      acentoEscuro: "#56ABA0", acentoEscuroTexto: "#0F2E3D",
      iconeFundo: "#0D8777", iconeSimbolo: "#F4F1EA",
    },
    status: "future",
    pathPrefix: null,
    home: null,
    loginPath: null,
    resetPath: null,
    iconSvg: null,
    appleIcon: null,
    manifest: null,
    themeColor: "#0F2E3D",
    appleTitle: "M4",
    headTitle: "M4",
    splashPrefix: null,
    ssrHeadRewrite: false,
    rolesTable: null,
    mailFrom: null,
    invitePath: null,
    mail: null,
    brand: null,
    menu: null,
  },
};

/** Padrões do app genérico (fora de qualquer módulo). */
// marinho da marca M4 (11/11/2026); era o preto #0a0a0a da identidade antiga
export const DEFAULT_THEME_COLOR = "#0F2E3D";
// nome sob o ícone na Tela de Início do iPhone (corta ~12 car.); «M4 Gestão» — Gustavo, 12/11
export const DEFAULT_APPLE_TITLE = "M4 Gestão";

/** Tamanhos de apple-touch-startup-image: [device-w, device-h, dpr, W, H]. */
export const IOS_SPLASH_SIZES: Array<[number, number, number, number, number]> = [
  [375, 667, 2, 750, 1334],
  [414, 896, 2, 828, 1792],
  [375, 812, 3, 1125, 2436],
  [414, 896, 3, 1242, 2688],
  [390, 844, 3, 1170, 2532],
  [428, 926, 3, 1284, 2778],
  [393, 852, 3, 1179, 2556],
  [430, 932, 3, 1290, 2796],
  [402, 874, 3, 1206, 2622],
  [440, 956, 3, 1320, 2868],
];

/**
 * A ficha de e-mail da ÁREA M4 — a que fala em nome da plataforma, não de um
 * módulo. Usada quando quem age é o M4: dar acesso a um módulo, avisar sobre a
 * conta. A moldura é a mesma dos outros (`buildModuleEmailShell`); o que muda é
 * o tema, e o tema é escolhido por E-MAIL, não fixo por módulo.
 *
 * 🔴 O M4 NÃO entra em `MODULES`: `ModuleKey` é a lista de módulos, e um «m4»
 * ali viraria um card no hub. Fica como constante própria.
 *
 * ⚠️ O verde, e não o vermelho: `--brand-red` é a cor da marca E a cor do M4
 * Finance no registro (`#B51F14` nos dois). Um e-mail do M4 em vermelho chega
 * na caixa parecendo do Finance. O verde não é invenção — `#16211c` é o
 * cabeçalho do `hub.tsx` e `#4cc38a` é a cor que o hub usa no nome de quem
 * entrou.
 *
 * Contrastes medidos sobre `panelBg` (06/09/2026): heading 16,65:1 ·
 * strong 14,68:1 · text 11,45:1 · link 10,53:1 · muted 5,63:1. No cabeçalho:
 * nameColor 14,94:1 · accent 7,47:1. No botão, `accentText` sobre `accent`:
 * 8,77:1 — na faixa do Care (8,11) e do Legal (5,36).
 *
 * ⚠️ `pageBgImg` e irmãs ficam nulas: Care e Legal têm PNGs de fundo em `/wa/`
 * para clientes que ignoram `background-color` (Outlook). Não existe um para
 * estes tons, e gerar imagem não é trabalho de código.
 */
export const MAIL_M4: ModuleMailTheme = mailClaro({
  from: "M4 Gestão Fitness <m4@m4gestaofitness.com.br>",
  moduleName: "M4 Gestão Fitness",
  short: "Gestão Fitness",
  subtitle: "Acessos e permissões",
  logoUrl: `${SITE}/icons/m4-192.png`,
  // marinho, não verde: o verde some no branco (Gustavo, 07/12/2026)
  acento: "#0F2E3D", acentoTexto: "#F4F1EA", link: "#0F2E3D",
  footerText: "M4 Gestão Fitness",
  explain:
    "A M4 reúne os módulos da rede num acesso só. Cada pessoa entra apenas nos módulos que alguém liberou para ela.",
  scopeWording: "unidade",
  subjectPrefix: "Seu acesso na M4",
});

export const MODULE_LIST: ModuleDef[] = [
  MODULES.finance,
  MODULES.care,
  MODULES.human,
  MODULES.legal,
  MODULES.supply,
];

// Casa o pathname pelo pathPrefix mais específico (maior comprimento).
// Considera prefixo exato, "/prefix/..." e também "/prefix.foo" (rotas
// achatadas do TanStack, ex.: "/zelo.equipamentos").
export function moduleForPath(pathname: string): ModuleDef | null {
  let best: ModuleDef | null = null;
  let bestLen = -1;
  for (const m of MODULE_LIST) {
    const p = m.pathPrefix;
    if (!p) continue;
    const matches =
      pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + ".");
    if (matches && p.length > bestLen) {
      best = m;
      bestLen = p.length;
    }
  }
  return best;
}
