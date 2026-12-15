#!/usr/bin/env python3
"""Porteira do cofre — varre texto atrás de dado pessoal e segredo ANTES de ele entrar no git.

Uso:
  python3 scripts/porteira_do_cofre.py --staged            # o que está no índice do git (antes do commit)
  python3 scripts/porteira_do_cofre.py M4/ supabase/       # pastas ou arquivos
  python3 scripts/porteira_do_cofre.py --teste             # só o autoteste
  opções: --contexto (mostra a linha, mascarada) · --so-bloqueios · --redigir (troca por marcador as classes seguras)

Sai com código 1 se houver BLOQUEIO. «VER» é candidato: leia a linha no arquivo antes de decidir.

Regras que este arquivo carrega (CLAUDE.md §8 / .claude/rules/cofre.md):
- a expressão que DETECTA é a mesma que ESCONDE. Nunca se imprime o valor — só dois caracteres e o tamanho.
  Em 11/09/2026 uma máscara diferente da detecção deixou uma senha passar inteira para a conversa; horas
  depois um create_secret('<hex>') passou pelo contexto de outra. Por isso o contexto mascara TAMBÉM qualquer
  token de 20+ caracteres, tenha régua ou não.
- toda régua nova entra COM um caso no autoteste, senão ela não existe. O autoteste roda antes de toda varredura.
- 11/09: seis agentes de red team furaram a versão anterior em 90 de 127 casos sintéticos (CPF com espaço, RG,
  cartão, PIX, Basic Auth, senha em prosa, chave privada em base64…). Os casos deles viraram o autoteste daqui.
"""
import re, sys, os, subprocess, glob

EU = 'medeirosmoreiragustavo'
# o cofre é o que mais entra, mas migration e config também carregam segredo: em 21/07 uma migration do
# Lovable gravou o segredo do webhook do Care em claro, e ficou no git até 11/09
EXTENSOES = ('.md', '.tsv', '.csv', '.txt', '.json', '.base', '.sql', '.toml', '.yml', '.yaml', '.env', '.example', '.ini', '.conf')
# domínio de sistema, de exemplo ou de serviço: e-mail ali não identifica pessoa
DOMINIOS_DO_SISTEMA = ('m4gestaofitness.com.br', 'exemplo.com', 'exemplo.com.br', 'example.com', 'example.org', 'example.net',
                       'dominio.com', 'email.com', 'empresa.com', 'anthropic.com', 'supabase.co', 'resend.dev', 'lovable.dev',
                       'github.com', 'gitlab.com', 'bitbucket.org')
TLD_INTERNO = ('.local', '.lan', '.internal', '.localhost', '.invalid')
# caixa genérica de empresa (não identifica pessoa): support@, contato@, integrations@, git@…
CAIXAS_GENERICAS = ('noreply', 'no-reply', 'support', 'suporte', 'contato', 'contact', 'info', 'hello', 'help', 'sales', 'vendas',
                    'comercial', 'integrations', 'integracoes', 'api', 'atendimento', 'sac', 'admin', 'team', 'dev', 'developers',
                    'partners', 'parcerias', 'git', 'ops', 'root', 'postmaster', 'abuse', 'security', 'billing', 'financeiro', 'rh')

# placeholder: <SENHA>, ${X}, $X, [redigido], {{x}}, A_COISA_HEX (maiúsculas com _), ..., •••, xxx
PLACEHOLDER = re.compile(r'^(<[^>]*>|\$\{[^}]*\}|\$[A-Z_][A-Z0-9_]*|\[[^\]]*\]|\{\{[^}]*\}\}|[A-Z][A-Z0-9_]{3,}|\.{3}|…|[•·*]{3,}|x{1,4}|X{3,}|senha|nova|antiga|atual|string|boolean|number|null|undefined|true|false)$')
INICIO_PLACEHOLDER = ('<', '[', '{', '$', '…', '•', '*', '%', 'process.', 'env(', 'os.', 'import.', 'this.', 'self.', 'config.', 'settings.')

def eh_placeholder(v):
    return bool(PLACEHOLDER.match(v)) or v.startswith(INICIO_PLACEHOLDER) or bool(re.match(r'^[A-Za-z_][A-Za-z0-9_.]*\($', v))

def eh_identificador(v):
    # data.access_token || session.refreshToken — código, não valor. Palavra solta (hunter22xy) NÃO é identificador: pode ser a senha.
    v = v.lstrip('!')   # !!r.temSenha
    ident = r'[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+'
    return bool(re.fullmatch(ident + r'(?:\s*(?:\|\||&&|\?\?|\?|:)\s*' + ident + r')*', v)) or bool(re.fullmatch(r'[a-z][a-zA-Z0-9]*(?:\s*(?:\|\||&&|\?\?)\s*[a-z][a-zA-Z0-9]*)+', v))

def classes(v):
    """letras (com acento) contam UMA vez — camelCase e «inválido» são palavra, não senha; pontuação de código (. _ | & : / -) não conta"""
    return sum(bool(re.search(p, v)) for p in (r'[^\W\d_]', r'\d', r'[^\w\s._|&:/()\[\]-]'))

def parece_senha(v):
    """8+ com duas classes, ou 7+ com as três (Abc123!). Código (chamada, template, markdown) não é senha."""
    v = v.rstrip('*`\\.,:;')
    if re.search(r'[(){}\\]|\$\{', v): return False
    c = classes(v)
    return (len(v) >= 8 and c >= 2) or (len(v) >= 7 and c == 3)

def sev_senha(m, grupo=1):
    return 'bloqueia' if parece_senha(m.group(grupo)) else 'ver'

def filtro_senha(m, grupo=1):
    v = m.group(grupo)
    return not eh_placeholder(v) and not eh_identificador(v)

def cpf_valido(digs):
    if len(digs) != 11 or len(set(digs)) == 1: return False
    for n in (9, 10):
        s = sum(int(digs[i]) * (n + 1 - i) for i in range(n)); d = (s * 10) % 11 % 10
        if d != int(digs[n]): return False
    return True

def luhn(digs):
    if len(set(digs)) == 1: return False
    tot = 0
    for i, ch in enumerate(reversed(digs)):
        d = int(ch)
        if i % 2 == 1:
            d *= 2
            if d > 9: d -= 9
        tot += d
    return tot % 10 == 0

def so_digitos(s): return re.sub(r'\D', '', s)

def email_de_pessoa(m, grupo=0):
    e = m.group(grupo).lower().replace('%40', '@')
    if EU in e: return False
    local, _, dom = e.partition('@')
    if dom.endswith(DOMINIOS_DO_SISTEMA) or dom.endswith(TLD_INTERNO) or local in CAIXAS_GENERICAS: return False
    linha = m.string[m.string.rfind('\n', 0, m.start()) + 1:m.start()]
    if re.search(r'\bssh-(?:rsa|ed25519|ecdsa|dss)\b|AAAA[A-Za-z0-9+/]{20,}', linha): return False  # comentário de chave pública
    return True

def telefone_de_verdade(m):
    d = so_digitos(m.group())[-8:]
    return not re.fullmatch(r'(\d)\1{7}', d) and d not in ('12345678', '87654321', '00000000')

def nao_checksum(m):
    return not re.search(r'(?i)sha-?256|sha-?512|sha-?1\b|checksum|digest|md5|\bhash\b|commit|blake|pgdmp|\.dump|\.backup|etag|fingerprint|impress',
                         m.string[max(0, m.start() - 300):m.end() + 80])

PALAVRA_SENSIVEL = r'(?:\bRG\b|\bCNH\b|\bPIS\b|\bCTPS\b|(?i:\bcpf\b|salário|salario|aprendiz|demiss|demitid|desligad|dispensad|rescis|holerite|atestado|afastamento|admiss|contratad[oa]|funcionári[oa]|colaborador|estagiári[oa]))'
NOME_PROPRIO = r'\b[A-ZÀ-Ú][a-zà-ú]{2,}\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú][a-zà-ú]{2,}\b'
# pares de maiúsculas que NÃO são pessoa (lugar, empresa, produto, campo)
NAO_E_PESSOA = {'Rio', 'Pedras', 'São', 'Paulo', 'Santa', 'Santo', 'Nova', 'Novo', 'Porto', 'Rua', 'Avenida', 'Alameda', 'Gym', 'Finance', 'Care', 'Legal',
    'Human', 'Supply', 'Gestão', 'Fitness', 'Claude', 'Code', 'Lovable', 'Cloud', 'Supabase', 'Santander', 'Google', 'Meta', 'Fly', 'Vercel', 'Conta',
    'Corrente', 'Fundo', 'Propaganda', 'Décimo', 'Terceiro', 'Notificação', 'Lançamento', 'Senha', 'Tech', 'Sales', 'Delivery', 'Delayed', 'Gerente',
    'Geral', 'Diretor', 'Direção', 'Taipas', 'Aricanduva', 'Wellhub', 'Gympass', 'Totalpass', 'Resend', 'Chrome', 'Mac', 'Obsidian', 'Projeto',
    'Registro', 'Documento', 'Bruto', 'Padaria', 'Rosas', 'Ouro', 'Lepada', 'Panificação', 'Rosa', 'Cadastro', 'Contrato', 'Trabalhistas', 'Clt',
    'Estágio', 'Evo', 'Pátio', 'Orion', 'Base', 'Vista', 'Unidade', 'Módulo', 'Cross', 'Over', 'Aba', 'Processos', 'Curitiba', 'Brasil'}

# Exceções DECLARADAS, com motivo — (arquivo, régua). Uma exceção sem motivo é um furo com nome bonito.
EXCECOES = {
    ('drizzle/migrations/0034_correcao_pedida_ao_finance.sql', 'email_terceiro'):
        'o e-mail é a CHAVE da concessão do papel diretor (insert em user_roles por profiles.email); redigir quebraria a migration num banco reconstruído. Aplicada em 08/09.',
    ('drizzle/migrations/0112_regiao_termometro_rede.sql', 'cartao'):
        'os «números de cartão» são coordenadas (latitude/longitude com 15 casas, ex. -23.596048141651686) das unidades Gaviões; conferido linha a linha em 27/11. Aplicada em 27/11.',
}

CHAVE_ROTULO = r'(?<![A-Za-z])[A-Za-z0-9_.-]*(?i:senha|password|passphrase|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|privkey|preshared[_-]?key|client[_-]?key(?:[_-]?data)?|chave\s+de\s+acesso)[A-Za-z0-9_]*'
# & e # entram no valor (senhas têm), menos quando abrem outro par chave=valor de query string
VALOR = r'((?:[&#](?![A-Za-z_]+=)|[^\s"\'`«»,;)&?#\]<>]){7,})'

# (nome, regex, severidade | função(m)->severidade, filtro | None, o que fazer)
# severidade: 'bloqueia' = não commita assim; 'ver' = leia a linha; 'conta' = só informa
REGUAS = [
    # ---- pessoa física
    ('cpf', r'(?<![\d.\-/])(\d{3}[.\s]\d{3}[.\s]\d{3}[-–.\s]\d{2})(?![\d.\-/])', 'bloqueia',
        lambda m: cpf_valido(so_digitos(m.group(1))), 'CPF vira `[CPF redigido]`; nome junto vira cargo'),
    ('cpf_sem_pontuacao', r'(?i)\b(?:cpf|documento|titular)\b\W{0,3}(?:n[ºo°.]?\s*)?[^\n\d]{0,60}?(?<!\d)(\d{11})(?!\d)', 'bloqueia',
        lambda m: cpf_valido(m.group(1)), 'CPF vira `[CPF redigido]`'),
    ('rg', r'\bRG\b\s*(?:n[ºo°.]?\s*)?:?\s*(\d{1,2}\.?\d{3}\.?\d{3}-?[\dXx])\b', 'bloqueia', None, 'RG vira `[RG redigido]`'),
    ('cnh', r'\bCNH\b[^\n\d]{0,25}(\d{11})\b', 'bloqueia', None, 'CNH vira `[CNH redigida]`'),
    ('passaporte', r'(?i)\bpassaporte\b[^\n]{0,25}?\b([A-Z]{2}\d{6})\b', 'bloqueia', None, 'passaporte vira `[passaporte redigido]`'),
    ('pis_nis', r'\b(?:PIS|NIS|NIT|PASEP|PIS/PASEP)\b[^\n\d]{0,25}(\d{3}\.?\d{5}\.?\d{2}-?\d)\b', 'bloqueia', None, 'PIS/NIS vira `[PIS redigido]`'),
    ('titulo_eleitor', r'(?i)\bt[íi]tulo\s+(?:de\s+)?eleitor(?:al)?\b[^\n\d]{0,25}(\d{4}\s?\d{4}\s?\d{4})\b', 'bloqueia', None, 'título de eleitor vira marcador'),
    ('ctps', r'\bCTPS\b[^\n\d]{0,25}(\d{5,8})\b', 'bloqueia', None, 'CTPS vira marcador'),
    ('data_de_nascimento', r'(?i)(?:nascid[oa]\s+em|data\s+de\s+nascimento|dt\.?\s*(?:de\s+)?nasc\.?)\s*:?\s*(\d{1,2}/\d{1,2}/\d{4}|\d{4}-\d{2}-\d{2})',
        lambda m: 'bloqueia' if re.search(NOME_PROPRIO, m.string[max(0, m.start()-80):m.end()+80]) else 'ver', None,
        'data de nascimento junto de nome identifica pessoa — vira `[data redigida]`; formato de exemplo é VER'),
    ('nome_da_mae', r'(?i)\b(?:nome\s+da\s+m[ãa]e|filia[çc][ãa]o)\s*:\s*(' + NOME_PROPRIO[2:] + r')', 'bloqueia', None, 'nome da mãe é dado cadastral sensível — redigir'),
    ('nome_em_contexto_sensivel', r'(?:' + PALAVRA_SENSIVEL + r'[^\n]{0,60}?' + NOME_PROPRIO + r'|' + NOME_PROPRIO + r'[^\n]{0,60}?' + PALAVRA_SENSIVEL + r')', 'ver',
        lambda m: not any(w in NAO_E_PESSOA for w in re.findall(r'[A-ZÀ-Ú][a-zà-ú]{2,}', m.group())),
        'nome de pessoa a até 60 chars de salário/CPF/demissão…: nome vira cargo'),
    ('endereco_com_nome', r'(?:(' + NOME_PROPRIO + r')[^\n]{0,120}?\bCEP\s*:?\s*\d{5}-?\d{3}\b|\bCEP\s*:?\s*\d{5}-?\d{3}\b[^\n]{0,120}?(' + NOME_PROPRIO + r'))', 'ver',
        lambda m: not any(w in NAO_E_PESSOA for w in re.findall(r'[A-ZÀ-Ú][a-zà-ú]{2,}', m.group(1) or m.group(2) or '')), 'endereço residencial de pessoa — redigir; de unidade fica'),
    ('placa_com_nome', r'(?i:placa)\s*:?\s*[A-Z]{3}-?\d[A-Z0-9]\d{2}\b', 'ver', None, 'placa de carro junto de nome identifica pessoa'),
    # ---- contato
    ('email_terceiro', r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b', 'bloqueia', email_de_pessoa, 'e-mail de terceiro vira `[e-mail redigido]`'),
    ('email_url_encoded', r'(?i)\b[a-z0-9._+-]+%40[a-z0-9.-]+\.[a-z]{2,}\b', 'bloqueia', email_de_pessoa, 'e-mail codificado em URL — vira `[e-mail redigido]`'),
    ('email_ofuscado', r'(?i)\b[a-z0-9._%+-]{3,}\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|\{\s*at\s*\}|\barroba\b)\s*[a-z0-9-]{3,}(?:\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\)|\bponto\b|\.)\s*[a-z]{2,})+', 'bloqueia', None,
        'e-mail ofuscado ainda é e-mail — redigir'),
    ('whatsapp_link', r'(?i)\b(?:wa\.me/|api\.whatsapp\.com/send/?\?phone=|whatsapp://send\?phone=)\+?\d{10,15}\b', 'bloqueia', None, 'link de WhatsApp de pessoa — redigir'),
    ('tel_link', r'(?i)\btel:\+?\d[\d.-]{7,18}\d\b', 'bloqueia', None, 'link tel: de pessoa — redigir'),
    ('telefone', r'(?<![\d.])(?:\+?55[ \t.-]?)?\(?\d{2}\)?[ \t.-]?9[ \t.-]?\d{4}[ \t.-]\d{4}(?!\d)(?!\.\d)', 'ver', telefone_de_verdade,
        'celular de pessoa vira `[telefone redigido]`; placeholder (99999-9999) e número comercial ficam'),
    ('telefone_fixo', r'(?<![\d.])\(\d{2}\)\s?[2-5]\d{3}-\d{4}(?!\d)', 'ver', telefone_de_verdade, 'fixo — de pessoa redigir, de unidade fica'),
    # ---- banco (de PESSOA; de empresa/CNPJ pode ficar — por isso VER)
    ('agencia_conta', r'(?i)\b(?:ag[êe]ncia|ag\.?|agency)["\']?\s*[:=]?\s*["\']?(\d{3,5}(?:-?[\dxX])?)["\']?\b[^\n]{0,60}?\b(?:conta(?:[ -](?:corrente|poupan[çc]a|sal[áa]rio))?|c/c|cc|conta_?corrente)["\']?\s*[:=]?\s*["\']?(\d{4,12}-?[\dxX]?)', 'ver', None,
        'agência+conta de PESSOA vira `[conta redigida]`; da empresa pode ficar — decida lendo'),
    ('conta_agencia_invertida', r'(?i)\b(?:c/c|cc|conta(?:[ -]corrente)?)\s*:?\s*\d{4,12}-?[\dxX]?\b[^\n]{0,40}?\b(?:ag[êe]ncia|ag\.?)\s*:?\s*\d{3,5}', 'ver', None, 'conta+agência — idem'),
    ('agencia_conta_tabela', r'\|\s*\d{3,5}(?:-\d)?\s*\|\s*\d{4,12}-[\dxX]\s*\|', 'ver', None, 'tabela com agência | conta — de pessoa, redigir'),
    ('pix_chave', r'(?i)\bpix\b[^\n\d@]{0,60}?(?<![\d./-])(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|\+?55\s?\(?\d{2}\)?\s?9?\s?\d{4}[- ]?\d{4}|\(\d{2}\)\s?9\d{4}-\d{4}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?![\d/])',
        'bloqueia', lambda m: not re.fullmatch(r'[\d.\-]+', m.group(1)) or cpf_valido(so_digitos(m.group(1))) or len(so_digitos(m.group(1))) != 11, 'chave PIX identifica pessoa — redigir'),
    ('pix_cnpj', r'(?i)\bpix\b[^\n\d]{0,60}?(?<!\d)(\d{14}|\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2})(?!\d)', 'ver', None, 'chave PIX de CNPJ — empresa, pode ficar'),
    ('cartao', r'(?<![\d-])(\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}|\d{4}[ -]?\d{6}[ -]?\d{5})(?![\d-])',
        lambda m: 'bloqueia' if (re.search(r'[ -]', m.group(1)) or re.search(r'(?i)cart[ãa]o|card|visa|master|amex|elo\b|cr[ée]dito|d[ée]bito', m.string[max(0, m.start()-60):m.end()+20])) else 'ver',
        lambda m: luhn(so_digitos(m.group(1))), 'número de cartão — NUNCA; redigir (16 dígitos colados sem contexto de cartão = VER: pode ser id)'),
    ('cvv', r'(?i)\bcvv2?\s*:?\s*\d{3,4}\b', 'bloqueia', None, 'CVV — NUNCA'),
    ('boleto', r'(?<![\d.])(?:\d{5}\.\d{5}\s+\d{5}\.\d{6}\s+\d{5}\.\d{6}\s+\d\s+\d{14}|8\d{10}-\d\s+\d{11}-\d\s+\d{11}-\d\s+\d{11}-\d|\d{47,48})(?![\d.])', 'ver', None, 'linha digitável de boleto — da empresa pode ficar'),
    ('iban', r'\b(?:IBAN\s*:?\s*)?BR\d{2}(?:\s?[A-Z0-9]{4}){5,6}(?:\s?[A-Z0-9]{1,4})?\b', 'ver', None, 'IBAN — de pessoa redigir'),
    # ---- segredos rotulados e chaves
    ('jwt', r'\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}', 'bloqueia', None, 'JWT (mesmo anon) vira `[jwt redigido]`'),
    ('sb_secret', r'\bsb_secret_[A-Za-z0-9_-]{8,}', 'bloqueia', None, 'chave secreta do Supabase — NUNCA; redigir e girar'),
    ('sb_publishable', r'\bsb_publishable_[A-Za-z0-9_-]{8,}', 'ver', None, 'chave publicável do Supabase: pública por desenho, mas confira se é do banco certo'),
    ('chave_de_api', r'(?<![A-Za-z0-9_-])(sk-ant-[A-Za-z0-9_-]{20,}|sk-(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{20,}|re_[A-Za-z0-9]{6,12}_[A-Za-z0-9]{16,}|re_(?=[A-Za-z0-9]{0,30}\d)[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[abpr]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|fo1_[A-Za-z0-9_-]{20,}|FlyV1 (?:fm[12]_[A-Za-z0-9_=-]{20,},?)+|EAA[A-Za-z0-9]{40,}|SG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|glpat-[A-Za-z0-9_-]{20,}|npm_[A-Za-z0-9]{36}|shpat_[a-f0-9]{32})(?![A-Za-z0-9_-])',
        'bloqueia', None, 'chave de API — redigir e GIRAR no provedor'),
    ('basic_auth', r'\bBasic\s+(?![<\[{$])([A-Za-z0-9+/]{16,}={0,2})(?![A-Za-z0-9+/=])', 'bloqueia', None, 'Authorization: Basic é usuário:senha em base64 — redigir e girar'),
    ('bearer_token', r'\bBearer\s+(?![<\[{$])([A-Za-z0-9._~+/=-]{20,})', 'bloqueia',
        lambda m: not re.fullmatch(r'[A-Z0-9_]+', m.group(1)) and not m.group(1).startswith('eyJ'), 'Bearer token — redigir e girar'),
    ('url_com_credencial', r'\b(?:https?|ftp|sftp|ssh|redis|rediss|mongodb(?:\+srv)?|amqp|mysql|smtp|imap|postgres(?:ql)?)://[^:\s/@]+:([^@\s/]{4,})@', 'bloqueia',
        lambda m: not eh_placeholder(m.group(1)), 'URL com usuário:senha — redigir e girar a senha'),
    ('senha_rotulada', CHAVE_ROTULO + r'["\']?[ \t]*[:=][ \t]*["\'`«]?' + VALOR, sev_senha, filtro_senha,
        'senha/segredo com rótulo (SENHA=, "client_secret":, VERCEL_TOKEN=, pwd:) — redigir e girar (VER = só letras: pode ser prosa)'),
    ('senha_apos_quebra', r'(?im)^[ \t]*' + CHAVE_ROTULO + r'[ \t]*[:=][ \t]*[>|]?[ \t]*\n[ \t]*["\'`«]?' + VALOR, sev_senha, filtro_senha,
        'rótulo numa linha e o valor na seguinte (YAML multilinha) — idem'),
    ('segredo_em_prosa', r'(?i)\b(?:token|senha|password|passphrase|secret|segredo|chave|api[_ -]?key)\b[^\n:=`"\']{0,40}?\b(?:é|e|is|era|foi|será|sera|vale|fica)\s+["\'`«]?' + VALOR,
        lambda m: 'bloqueia' if parece_senha(m.group(1)) and re.search(r'\d', m.group(1)) else None, filtro_senha,   # prosa sem dígito não vale nem VER
        'segredo dito em prosa («a senha é …») — redigir e girar'),
    ('senha_de_linha_de_comando', r'(?i)(?:-pass(?:in|out)?\s+pass:|(?<![\w/])pass:|\bsshpass\s+-p\s+|\bPGPASSWORD=|\bMYSQL_PWD=|--password[=\s]+|\bREDISCLI_AUTH=)["\']?([^\s"\'`]{4,})', 'bloqueia',
        lambda m: not eh_placeholder(m.group(1)) and m.group(1) not in ('x', 'xx', 'xxx'), 'senha em linha de comando (passin/PGPASSWORD/--password) — redigir; e sai do histórico do shell'),
    ('senha_com_simbolo', r'[`"\']([A-Za-z]{3,}[@#$%!&*][A-Za-z0-9@#$%!&*]*\d[A-Za-z0-9@#$%!&*]*)[`"\']', 'bloqueia', None,
        'token com forma de senha (Palavra@123) entre aspas — foi assim que a senha do .p12 passou em 11/09'),
    ('hex_longo_entre_aspas', r'[\'"`]([0-9a-f]{48,})[\'"`]', lambda m: 'bloqueia' if nao_checksum(m) else 'ver', None,
        'hex de 48+ entre aspas é segredo gerado (webhook, token) — redigir e girar; sha256 de arquivo fica'),
    ('vault_create_secret', r'(?i)\b(?:create_secret|update_secret)\s*\(\s*[\'"]([^\'"]{8,})[\'"]', 'bloqueia',
        lambda m: not eh_placeholder(m.group(1)) and not m.group(1).startswith(('http://', 'https://')), 'valor passado ao Vault do Supabase — redigir e girar (URL não é segredo)'),
    ('bcrypt', r'\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}', 'bloqueia', None, 'hash de senha — redigir'),
    # ---- material criptográfico
    ('chave_privada', r'-----BEGIN (?:[A-Z0-9]+ ){0,3}PRIVATE KEY(?: BLOCK)?-----|---- BEGIN SSH2 ENCRYPTED PRIVATE KEY ----|\bPuTTY-User-Key-File-\d:', 'bloqueia', None, 'chave privada — NUNCA no cofre; gerar outra'),
    ('chave_privada_base64', r'(?<![A-Za-z0-9+/])(?:LS0tLS1CRUdJTiB(?:QUklWQVRFIEtF|SU0EgUFJJVkFURSBL|FQyBQUklWQVRFIEtF|PUEVOU1NIIFBSSVZBVEUgS0VZ|FTkNSWVBURUQgUFJJVkFURSBL|EU0EgUFJJVkFURSBL)|b3BlbnNzaC1rZXktdjEAAAAA|MHcCAQEEI|MI[IJKL][A-Za-z0-9+/]{2}[AQgw]IBA(?:AK(?:CA[Qg]EA|BgQ)|DANBgkqhkiG9w0BAQEFAAS[BC]))[A-Za-z0-9+/=]{16,}', 'bloqueia', None,
        'chave privada em base64 (PEM colado, kubeconfig, .env) — NUNCA; gerar outra'),
    ('pfx_base64', r'(?<![A-Za-z0-9+/])MI[IJKL][A-Za-z0-9+/]{2}[AQgw]IBAzCC[A-Za-z0-9+/]{3}GCSqGSIb3DQEHAaCC[A-Za-z0-9+/]{8,}', 'bloqueia', None, 'blob .pfx/.p12 em base64 — NUNCA; o certificado não sai do Mac'),
    ('chave_privada_hex', r'(?i)\b(?:chave\s+privada|private[ _-]?key|privkey)\b[^\n]{0,40}?(?<![0-9a-f])(?:0x)?([0-9a-f]{64})(?![0-9a-f])', 'bloqueia', None, 'chave privada hex — NUNCA'),
    ('seed_phrase', r'(?im)\b(?:seed|mnemonic|semente|recovery)\b[^\n]{0,60}?[:=\-–—]\s*((?:[a-z]{3,8} ){11}[a-z]{3,8}|(?:[a-z]{3,8} ){23}[a-z]{3,8})\s*(?:$|[.`"\'])', 'bloqueia', None, 'seed phrase de carteira — NUNCA'),
    ('jwk_privada', r'"kty"\s*:\s*"(?:RSA|EC|OKP|oct)"[^{}]{0,4000}?"(?:d|k)"\s*:\s*"[A-Za-z0-9_-]{16,}"|"(?:d|k)"\s*:\s*"[A-Za-z0-9_-]{16,}"[^{}]{0,4000}?"kty"\s*:\s*"(?:RSA|EC|OKP|oct)"', 'bloqueia', None, 'JWK com parte privada — NUNCA'),
    # ---- só contamos
    ('cnpj', r'\b\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}\b', 'conta', None, 'CNPJ é pessoa jurídica — fica; só contamos'),
]
COMPILADAS = [(n, re.compile(rx), sev, filtro, acao) for n, rx, sev, filtro, acao in REGUAS]
# união de todas as réguas + qualquer token longo: para mascarar o contexto inteiro de uma linha
TOKEN_LONGO = re.compile(r'[A-Za-z0-9_+/=-]{20,}')
_SEM_FLAGS = [re.sub(r'\(\?i[m]?\)', '', rx) for _, rx, sev, _, _ in REGUAS if sev != 'conta']   # flags inline só valem no início; o (?i) de cada régua já foi absorvido pelo re.I abaixo
COMPILADAS_TODAS = re.compile('|'.join('(?:' + rx + ')' for rx in _SEM_FLAGS), re.I | re.M)

def mascara(valor):
    """A ÚNICA forma de um achado aparecer na tela."""
    return f'{valor[:2]}{"•" * max(3, min(len(valor) - 2, 12))} ({len(valor)} chars)'

def contexto(texto, ini, fim, rx):
    ctx = rx.sub(lambda mm: mascara(mm.group()), texto[ini:fim])
    ctx = COMPILADAS_TODAS.sub(lambda mm: mascara(mm.group()), ctx)
    ctx = TOKEN_LONGO.sub(lambda mm: mascara(mm.group()), ctx)
    return ctx[:160].replace('\n', '⏎')

def varrer_tabelas(texto):
    """tabela markdown com coluna «senha»/«password»: o valor está em OUTRA linha, sem rótulo ao lado"""
    achados = []
    linhas = texto.split('\n'); i = 0
    while i < len(linhas):
        l = linhas[i]
        if l.lstrip().startswith('|') and re.search(r'(?i)\|\s*(?:senha|password|passphrase|passwd|pwd|chave de acesso)\s*\|', l):
            cabecalho = [c.strip().lower() for c in l.strip().strip('|').split('|')]
            cols = [k for k, c in enumerate(cabecalho) if c in ('senha', 'password', 'passphrase', 'passwd', 'pwd', 'chave de acesso')]
            j = i + 1
            if j < len(linhas) and re.match(r'^\s*\|?\s*:?-+', linhas[j]): j += 1
            while j < len(linhas) and linhas[j].lstrip().startswith('|'):
                cels = [c.strip().strip('`"\'') for c in linhas[j].strip().strip('|').split('|')]
                for k in cols:
                    if k < len(cels) and cels[k] and not eh_placeholder(cels[k]) and parece_senha(cels[k]):
                        achados.append(('bloqueia', 'senha_em_tabela', j + 1, mascara(cels[k]), 'senha numa coluna de tabela — redigir e girar',
                                        contexto(texto, sum(len(x) + 1 for x in linhas[:j]), sum(len(x) + 1 for x in linhas[:j]) + len(linhas[j]), TOKEN_LONGO)))
                j += 1
            i = j
        else:
            i += 1
    return achados

def varrer_texto(texto):
    achados = []
    for nome, rx, sev0, filtro, acao in COMPILADAS:
        for m in rx.finditer(texto):
            if filtro and not filtro(m):
                continue
            sev = sev0(m) if callable(sev0) else sev0
            if sev is None: continue
            linha = texto.count('\n', 0, m.start()) + 1
            ini = texto.rfind('\n', 0, m.start()) + 1; fim = texto.find('\n', m.end()); fim = len(texto) if fim == -1 else fim
            achados.append((sev, nome, linha, mascara(m.group()), acao, contexto(texto, ini, fim, rx)))
    achados += varrer_tabelas(texto)
    return achados

# ------------------------------------------------------------------ autoteste: tudo INVENTADO
CPF_OK = '481.273.596-37'   # dígitos verificadores válidos, número fictício
def autoteste():
    hex64 = 'a1b2c3d4e5f6' * 5 + 'abcd'
    casos_pegar = [
        ('cpf', f'o titular {CPF_OK} recebeu'), ('cpf', 'CPF 481 273 596 37 anotado'), ('cpf', 'cpf 481.273.596.37 sem hífen'), ('cpf', 'CPF 481.273.596–37 com travessão'),
        ('cpf_sem_pontuacao', 'CPF: 48127359637'), ('cpf_sem_pontuacao', 'CPF do responsável legal pela unidade: 48127359637'), ('cpf_sem_pontuacao', '{"documento": "48127359637", "nome": "Zoraldo Petruquino"}'),
        ('cpf_sem_pontuacao', 'CPF:\n48127359637'),
        ('rg', 'RG 32.416.578-X SSP/PR'), ('cnh', 'CNH nº 04512398766, categoria B'), ('passaporte', 'Passaporte FZ482913, válido até 2031'),
        ('pis_nis', 'PIS/PASEP 120.45678.90-1 do estagiário'), ('titulo_eleitor', 'Título de eleitor 1234 5678 0132, zona 004'), ('ctps', 'CTPS 0045678 série 0012-PR'),
        ('data_de_nascimento', 'Brunilda Escaravelho, nascida em 14/03/1987'), ('data_de_nascimento', 'Nome: Zoraldo Petruquino · Data de nascimento: 1987-03-14'),
        ('nome_da_mae', 'Nome da mãe: Ondulina Petruquino Sarapatel'), ('nome_em_contexto_sensivel', 'o CPF de Fulano Silva está na folha'),
        ('endereco_com_nome', 'Brunilda Escaravelho mora na Rua das Gralhas, 412, CEP 04567-890'), ('placa_com_nome', 'o carro de Zoraldo, placa BRA2E19'),
        ('email_terceiro', 'convidei fulano.silva@gmail.com ontem'), ('email_terceiro', 'contato: ana@tntfit.com.br'), ('email_terceiro', 'zoraide.fontes@FAKE.TEST'), ('email_terceiro', 'Ednilson.Vaz@Exemplo.Org'),
        ('email_ofuscado', 'nivaldo.serrano [at] exemplo [dot] org'), ('email_ofuscado', 'rosangela.tavares arroba fake ponto test'), ('email_url_encoded', '?email=cleonice.bastos%40fake.test'),
        ('whatsapp_link', 'https://wa.me/5511983712046'), ('tel_link', 'tel:+5511983712046'),
        ('telefone', 'ligou de (11) 98123-7766'), ('telefone', 'celular (11) 98371-2046.'), ('telefone', 'zap 11.98371.2046 ok'), ('telefone', '+55-11-98371-2046'),
        ('telefone_fixo', 'fixo (11) 3271-8846'),
        ('agencia_conta', 'Agência: 1234 · Conta: 12345-6'), ('agencia_conta', 'ag 1234 cc 56789-0'), ('agencia_conta', 'Ag.: 1234-5 / C/C: 12345-6'), ('agencia_conta', '{"agencia": "1234", "conta": "56789-0"}'),
        ('conta_agencia_invertida', 'C/C 12345-6, ag. 1234'), ('agencia_conta_tabela', '| Banco X (999) | 1234 | 56789-0 | Zenóbio |'),
        ('pix_chave', 'chave PIX: 48127359637'), ('pix_chave', 'PIX 48127359637 (chave do personal)'), ('pix_chave', 'chave pix celular: (11) 98123-4567'), ('pix_chave', 'chave pix aleatória: 9f3c2a1b-7d4e-4b8a-9c6d-2e5f7a8b9c0d'),
        ('cartao', 'cartão 4539 1488 0343 6467'), ('cartao', 'número do cartão: 5555341244441115'), ('cartao', 'Visa 4916-3385-0608-6742'), ('cartao', 'Amex 3701 234567 89017'), ('cvv', 'val 11/28 · cvv 321'),
        ('boleto', 'linha digitável: 23793.38128 60000.000003 00000.000400 1 84340000012345'), ('iban', 'IBAN BR64 0987 6543 0123 4000 0567 890C 1'),
        ('jwt', 'KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.abcdefghijklmnop"'), ('sb_secret', 'sb_secret_AbCdEfGh123456789'),
        ('chave_de_api', 'RESEND_API_KEY=re_8ZkfP2Qx_7YbCdEfGhIjKlMnOpQrStUvW'), ('chave_de_api', 'token fo1_abcdefghijklmnopqrstuvwxyz1234'),
        ('chave_de_api', 'GITHUB_OAUTH=gho_FakeFakeFake1234567890abcdefGHIJKLmn'), ('chave_de_api', 'FLY_API_TOKEN="FlyV1 fm2_lJPEFAKEFAKEFAKEfakefake1234567890abcdef,fm2_lJPEFAKEfakefakefake12"'),
        ('chave_de_api', 'ANTHROPIC_API_KEY=sk-ant-api03-FakeFakeFake_1234567890-abcdefghijklmnop'), ('chave_de_api', 'aws_access_key_id = AKIAFAKEFAKEFAKE1234'),
        ('basic_auth', 'Authorization: Basic ZXZvX2Zha2VfZG5zOnNlbmhhRmFrZUV2bzIwMjY='), ('bearer_token', 'Authorization: Bearer tk_9fQ2xLm7Rp4Vw8Zs1Hn6Kj3Bd5Yc0Ge'),
        ('url_com_credencial', 'postgresql://worker_banco:s3nhaReal99@db.x.supabase.co:5432/postgres'), ('url_com_credencial', 'https://usuario:Senh4Fake@host.fake.test/api'),
        ('senha_rotulada', 'senha: Tr0c4r-1sso'), ('senha_rotulada', 'password = "hunter22xy"'), ('senha_rotulada', 'token=abc123DEF456ghi'), ('senha_rotulada', 'senha: Abc123!'),
        ('senha_rotulada', 'SANTANDER_CLIENT_SECRET=FakeSecret2026abcXYZ'), ('senha_rotulada', '{"client_secret": "FakeSecretSantander2026xyz"}'),
        ('senha_rotulada', 'client_id=fake1234abcd&client_secret=FakeSecret2026abcXYZ&grant_type=x'), ('senha_rotulada', 'aws_secret_access_key = wJalrFAKEFAKEFAKE/K7MDENG/bPxRfiCYFAKEKEY'),
        ('senha_rotulada', 'VERCEL_TOKEN=FakeVercelTok3n1234567890ab'), ('senha_rotulada', f'CARE_WEBHOOK_SECRET={hex64}'), ('senha_rotulada', 'DB_PASSWORD=Zt5%yHg3kLm'),
        ('senha_rotulada', 'pwd: Tq2&wEr7yUi'), ('senha_rotulada', 'chave de acesso: Mn3!bVc7xZq'), ('senha_rotulada', 'PGPASSWORD=Rt5^yUi9oPa psql -h db'),
        ('senha_rotulada', 'GOOGLE_PRIVATE_KEY=MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQ'), ('senha_rotulada', '[Interface]\nPrivateKey = yAnz5TF+lXXJte14tji3zlMNq+hd2rYUIgJBgB3fBmk='),
        ('senha_apos_quebra', 'client_secret: >\n  FakeSecret2026xyzABCdef'), ('senha_apos_quebra', 'senha:\nBv5!nMq8xRt'),
        ('segredo_em_prosa', 'o token do Vercel é FakeVercelTok3n1234567890ab, guardei'), ('segredo_em_prosa', 'a senha é Xk9#pLm2qR e vale para o portal'), ('segredo_em_prosa', 'o .p12 foi exportado com a senha nova, que é Fz4nBv7cXq2'),
        ('senha_de_linha_de_comando', 'openssl pkcs12 -export -passout pass:Lk7!mQ2xZv -out cert.p12'), ('senha_de_linha_de_comando', 'openssl pkcs12 -in cert.p12 -passin pass:Wz3$rTy8uIo -nokeys'),
        ('senha_com_simbolo', 'continuam `Mudar@123`, como vieram'), ('senha_com_simbolo', 'a senha era "Troca#2026"'),
        ('hex_longo_entre_aspas', "PERFORM vault.create_secret('" + 'ab12' * 16 + "', 'x')"), ('vault_create_secret', "vault.create_secret('segredo-qualquer-1', 'nome')"),
        ('bcrypt', '$2a$10$' + 'N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'),
        ('chave_privada', '-----BEGIN PRIVATE KEY-----'), ('chave_privada', '-----BEGIN DSA PRIVATE KEY-----'), ('chave_privada', '-----BEGIN PGP PRIVATE KEY BLOCK-----'),
        ('chave_privada', '---- BEGIN SSH2 ENCRYPTED PRIVATE KEY ----'), ('chave_privada', 'PuTTY-User-Key-File-3: ssh-ed25519'),
        ('chave_privada_base64', 'client-key-data: LS0tLS1CRUdJTiBSU0EgUFJJVkFURSBLRVktLS0tLQpNSUlFcEFJQkFBS0NBUUVB'), ('chave_privada_base64', 'b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMw'),
        ('chave_privada_base64', 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7VJTUt9Us8cKB'),
        ('pfx_base64', 'MIII8QIBAzCCCLcGCSqGSIb3DQEHAaCCCKgEggikMIIIoDCCAxcGCSqGSIb3DQEHBqCCAwgwggME'),
        ('chave_privada_hex', 'chave privada da carteira: 0x' + 'ab12cd34' * 8), ('seed_phrase', 'seed phrase: zebra cactus mango apple river stone cloud tiger honey lemon harbor pencil'),
        ('jwk_privada', '{"kty": "RSA", "n": "abc", "d": "UGVyc29uYWxQcml2YXRlS2V5MTIzNDU2"}'),
        ('senha_em_tabela', '| usuário | senha |\n|---|---|\n| worker_fake | Hj6#kLp9mNb |'),
        ('cnpj', 'CNPJ 12.345.678/0001-90'),
    ]
    casos_deixar = [
        ('cpf', 'máscara do campo CPF: 000.000.000-00'), ('cpf', 'CPF 123.456.789-00 (dígito inválido, exemplo de tela)'), ('cpf_sem_pontuacao', 'documento 11987654321 (telefone, não CPF)'),
        ('email_terceiro', f'{EU}@gmail.com'), ('email_terceiro', 'care@m4gestaofitness.com.br'), ('email_terceiro', 'noreply@lovable.dev'), ('email_terceiro', 'support@lovable.dev'),
        ('email_terceiro', 'integrations@wellhub.com'), ('email_terceiro', 'git clone git@github.com:exemplo-org/repo-fake.git'), ('email_terceiro', 'exemplo de formato no manual: usuario@dominio.com'),
        ('email_terceiro', 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC7fake ops@build-runner-01.fake.test'), ('email_terceiro', 'servidor interno: admin@nas.local'),
        ('telefone', 'placeholder "(11) 99999-9999"'), ('telefone', 'formato (11) 12345-6789'),
        ('cartao', 'CNPJ 12.345.678/0001-90 e o pedido 1234 5678 9012 3456'),
        ('url_com_credencial', 'postgresql://worker_banco:<SENHA_HEX>@db.x.supabase.co:5432/postgres'), ('url_com_credencial', 'postgresql://worker_banco:A_NOVA_SENHA_HEX@HOST:5432/postgres'),
        ('senha_rotulada', 'senha: <a senha nova>'), ('senha_rotulada', 'password: process.env.SENHA'), ('senha_rotulada', 'senha mínima 6 caracteres'), ('senha_rotulada', 'token: string'),
        ('senha_rotulada', 'verify?token=[redigido]&type=magiclink'), ('senha_rotulada', 'Senha: trocar via updateUser'), ('senha_rotulada', 'SUPABASE_SERVICE_ROLE_KEY=<cole aqui a service_role>'),
        ('senha_rotulada', 'RESEND_API_KEY=${RESEND_API_KEY}'), ('senha_rotulada', 'token: data.access_token || session.refreshToken'), ('senha_rotulada', 'const token = process.env.META_WA_TOKEN;'),
        ('senha_rotulada', 'senha = Secret Key por unidade'), ('senha_rotulada', 'SENHA_HEX=SENHA_NOVA_HEX'),
        ('segredo_em_prosa', 'a chave é a mesma para as três unidades'), ('segredo_em_prosa', 'o token é renovado a cada hora'),
        ('senha_de_linha_de_comando', 'openssl pkcs12 -info -noout -nomacver -passin pass:x -in cert.p12'),
        ('senha_com_simbolo', '`max-w-[720px]`'), ('senha_com_simbolo', 'ssh-keygen -C "worker@ci"'),
        ('chave_de_api', '<div class="sk-fading-circle-container-wrapper">'), ('chave_de_api', 'const re_extraiValorDaLinhaInteira = /^x/;'),
        ('basic_auth', 'headers: { Authorization: `Basic ${btoa(dns + ":" + token)}` }'), ('bearer_token', 'curl -H "Authorization: Bearer $FLY_API_TOKEN"'), ('bearer_token', 'Authorization: Bearer <TOKEN>'),
        ('hex_longo_entre_aspas', 'sha256 do dump: "' + 'e3b0c442' * 8 + '"'), ('hex_longo_entre_aspas', 'md5 `6730f63e217ccc5bdc1770fb48fc5b5a`'),
        ('vault_create_secret', "vault.create_secret('https://x.lovable.app', 'care_webhook_base_url')"),
        ('chave_privada', 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFake worker@ci'), ('chave_privada', '-----BEGIN CERTIFICATE-----'),
        ('jwk_privada', '{"kty": "RSA", "n": "abc", "e": "AQAB"}'), ('seed_phrase', 'a seed phrase tem 12 palavras e nunca entra no cofre'),
        ('pix_cnpj', 'chave PIX da empresa: 12.345.678/0001-90'), ('cnpj', 'CNPJ 12.345.678/0001-90'),
    ]
    erros = []
    for nome, txt in casos_pegar:
        ach = [a for a in varrer_texto(txt) if a[1] == nome]
        if not ach: erros.append(f'devia PEGAR [{nome}]: {txt[:40]!r}')
        elif nome != 'cnpj' and not any(a[0] == 'bloqueia' for a in ach) and nome not in ('telefone', 'telefone_fixo', 'agencia_conta', 'conta_agencia_invertida', 'agencia_conta_tabela', 'boleto', 'iban', 'nome_em_contexto_sensivel', 'endereco_com_nome', 'placa_com_nome', 'sb_publishable', 'pix_cnpj'):
            erros.append(f'devia BLOQUEAR [{nome}]: {txt[:40]!r}')
    for nome, txt in casos_deixar:
        if any(a[1] == nome and a[0] == 'bloqueia' for a in varrer_texto(txt)):
            erros.append(f'devia DEIXAR [{nome}]: {txt[:40]!r}')
    # a máscara nunca mostra o valor inteiro, nem no contexto — inclusive token sem régua
    sonda = "senha: Tr0c4r-1sso e ao lado create_secret('" + 'f' * 64 + "') e um blob QWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXo="
    for a in varrer_texto(sonda):
        if 'Tr0c4r-1sso' in a[3] or 'Tr0c4r-1sso' in a[5] or 'f' * 20 in a[5] or 'QWJjZGVmZ2hp' in a[5]:
            erros.append('máscara/contexto vazou valor')
    return erros

# ------------------------------------------------------------------ redação e varredura
REDIGIVEIS = {'cpf': '[CPF redigido]', 'cpf_sem_pontuacao': '[CPF redigido]', 'rg': '[RG redigido]', 'cnh': '[CNH redigida]', 'passaporte': '[passaporte redigido]',
              'pis_nis': '[PIS redigido]', 'titulo_eleitor': '[título redigido]', 'ctps': '[CTPS redigida]', 'data_de_nascimento': '[data redigida]',
              'email_terceiro': '[e-mail redigido]', 'email_url_encoded': '[e-mail redigido]', 'email_ofuscado': '[e-mail redigido]', 'whatsapp_link': '[whatsapp redigido]', 'tel_link': '[telefone redigido]',
              'pix_chave': '[chave PIX redigida]', 'cartao': '[cartão redigido]', 'cvv': '[cvv redigido]',
              'jwt': '[jwt redigido]', 'sb_secret': '[segredo redigido]', 'chave_de_api': '[chave redigida]', 'basic_auth': '[credencial redigida]', 'bearer_token': '[token redigido]',
              'url_com_credencial': '[senha redigida]', 'hex_longo_entre_aspas': '[segredo redigido]', 'vault_create_secret': '[segredo redigido]', 'bcrypt': '[hash redigido]',
              'chave_privada_base64': '[chave privada redigida]', 'pfx_base64': '[pfx redigido]', 'chave_privada_hex': '[chave privada redigida]', 'seed_phrase': '[seed redigida]'}

def redigir_arquivo(f):
    """Troca os BLOQUEIOS das classes seguras pelo marcador. Senha rotulada/prosa/tabela e agência+conta ficam para a mão."""
    texto = open(f, encoding='utf-8').read(); novo = texto; n = 0
    for nome, rx, sev0, filtro, acao in COMPILADAS:
        if nome not in REDIGIVEIS: continue
        def troca(m):
            nonlocal n
            if filtro and not filtro(m): return m.group()
            sev = sev0(m) if callable(sev0) else sev0
            if sev != 'bloqueia': return m.group()
            n += 1
            if m.lastindex:  # só o grupo sensível, preservando o que está em volta
                return m.group()[:m.start(1) - m.start()] + REDIGIVEIS[nome] + m.group()[m.end(1) - m.start():]
            return REDIGIVEIS[nome]
        novo = rx.sub(troca, novo)
    if n: open(f, 'w', encoding='utf-8').write(novo)
    return n

def arquivos_staged():
    out = subprocess.run(['git', 'diff', '--cached', '--name-only', '--diff-filter=AM'], capture_output=True, text=True).stdout.split()
    return [f for f in out if f.endswith(EXTENSOES) or os.path.basename(f).startswith('.env')]

def main(argv):
    erros = autoteste()
    if erros:
        print('🔴 AUTOTESTE FALHOU — a porteira não vale nada assim:'); [print('  ', e) for e in erros]; return 2
    if '--teste' in argv:
        print('autoteste ok'); return 0
    if '--staged' in argv:
        alvos = arquivos_staged()
    else:
        alvos = []
        for a in [x for x in argv[1:] if not x.startswith('--')] or ['M4']:
            alvos += [a] if os.path.isfile(a) else glob.glob(os.path.join(a, '**', '*'), recursive=True)
        alvos = [f for f in alvos if os.path.isfile(f) and (f.endswith(EXTENSOES) or os.path.basename(f).startswith('.env'))]
    if '--redigir' in argv:
        tot = 0
        for f in alvos:
            n = redigir_arquivo(f)
            if n: print(f'redigido: {f}  ({n})'); tot += n
        print(f'redigir: {tot} troca(s)')
    bloqueios = vers = cnpjs = excecoes = 0
    for f in alvos:
        try:
            texto = open(f, encoding='utf-8', errors='replace').read()
        except OSError:
            continue
        for sev, nome, linha, masc, acao, ctx in varrer_texto(texto):
            if (os.path.relpath(f), nome) in EXCECOES:
                excecoes += 1; continue
            if sev == 'conta':
                cnpjs += 1; continue
            if sev == 'bloqueia': bloqueios += 1
            else: vers += 1
            if '--so-bloqueios' in argv and sev != 'bloqueia': continue
            print(f'{"🔴" if sev == "bloqueia" else "⚠️ "} {f}:{linha}  {nome}  {masc}  → {acao}')
            if '--contexto' in argv: print(f'      │ {ctx}')
    print(f'\nporteira: {len(alvos)} arquivos · {bloqueios} bloqueio(s) · {vers} para ver · {cnpjs} CNPJ (ficam) · {excecoes} exceção(ões) declarada(s)')
    return 1 if bloqueios else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv))
