---
data: 2026-09-10T16:00:00Z
titulo: A pasta Trabalhistas na árvore do Legal, e o preview ganha endereço próprio — preview.m4gestaofitness.com.br
estado: NO AR (preview), NÃO PUBLICADO (produção intacta)
---

- **O Gustavo olhou o preview e corrigiu o desenho:** «errado: eu gostaria de TRABALHISTAS > (e aí sim como está na foto) CLT / ESTÁGIO». CLT e Estágio estavam soltas ao lado de Imóvel, Franquia e IPTU, como se não tivessem relação — são os dois vínculos de trabalho.

#### A pasta

- **`GrupoCategoria` é campo na FICHA DA CATEGORIA**, não uma lista à parte — §2: «se muda por categoria, é campo na ficha». Quem sabe a que pasta uma categoria pertence é a categoria; uma segunda lista de membros seria a cópia que diverge do §2.1.
- `GRUPOS` (chave na URL, rótulo na tela) · `FichaCategoria.grupo` · `raizDaArvore()` · `perfisDoGrupo()`.
- **A pasta é OPCIONAL por desenho:** as três categorias antigas seguem com `grupo: null` e a tela delas não muda em nada.
- **O nível 2 passou a ter dois estados** — a raiz e o miolo de uma pasta —, separados por `?grupo=`, com a mesma tranca que `?categoria=` já tinha: `?grupo=xpto` cai na raiz, nunca numa pasta vazia que pareceria pasta de verdade sem nada dentro.
- **A legenda da pasta soma categoria a categoria** («2 contratos · 1 termo») e não numa contagem única, porque as categorias de uma pasta não dividem o mesmo substantivo: CLT guarda contratos, estágio guarda termos.
- **O botão voltar do nível 3 volta PARA A PASTA** quando a categoria mora numa — pular a pasta faria o caminho de volta ser mais curto que o de ida.
- **Cinco testes novos.** O que mais importa: `nenhuma categoria fica fora da árvore, e nenhuma aparece duas vezes`. Categoria que não caísse nem na raiz nem numa pasta não seria alcançável por clique nenhum — sumiria da tela sem erro.
- **⚠️ NÃO renderizei.** A regra de desenho manda conferir hierarquia dentro do app e não consegui: a porta 5173 estava tomada por outro processo `node` e a ferramenta de preview não aceitou outra porta; o preview da Vercel está atrás do login. **A estrutura está provada por teste; a geometria — texto que corta ou transborda — segue por conferir.**

#### O link fixo de preview

- **A queixa:** «Cada preview sai com um link diferente eu nao gosto disso, nao teria como ter um link unico pra eu ja ter minha senha salva?»
- **⚠️ Erro meu de explicação:** eu disse que o endereço já era fixo por ramo e tratei o login como assunto separado. **Não é separado.** A documentação da Vercel diz que o token de autenticação «vale para uma única URL e não é reaproveitável entre URLs diferentes» — **é o endereço mudar que faz o login se repetir.** Ele tinha identificado a causa certa; eu é que separei em duas o que era uma.
- **Ramo `preview` criado**, de vida longa.
- **🔴 E ele nasceu SEM endereço — 404 por sete minutos, enquanto o outro ramo respondia 302.** Causa medida: **a Vercel publica por COMMIT, não por ramo.** Criei o `preview` apontando para o mesmo commit já publicado no ramo de trabalho, então ela não viu nada novo para construir, e sem publicação não existe alias. **Um commit vazio próprio resolveu na hora.** ⭐ Regra nova: ramo novo apontando para commit já publicado não ganha endereço.

#### O endereço próprio, e o que quase deu errado

- **Medido antes de tocar em qualquer coisa:** NS `a.sec.dns.br`/`c.sec.dns.br`; apex e `www` em A → `76.76.21.21`; `preview.` livre; sem CAA; **🔴 DNSSEC ATIVO** (DS 41132 13 2).
- **🔴 A Vercel ofereceu o caminho que derrubaria tudo.** A aba **«Vercel DNS»** propõe trocar os nameservers para `ns1/ns2.vercel-dns.com`. **Com DNSSEC ligado, isso derruba a resolução do domínio inteiro — site e e-mail junto.** O Gustavo abriu essa aba; o alerta chegou a tempo. **O caminho certo é a aba «DNS Records»: uma linha CNAME, nada mais.**
- **A linha, criada por ele no Registro.br:** `CNAME` · nome `preview` · destino `51a7635fba03bbe0.vercel-dns-016.com.` — valor **específico do projeto**, copiado da tela dele. Valores de tutorial (`cname.vercel-dns.com`) não servem.
- **⭐ E a tela explicou o mistério das duas linhas laranja da produção:** *«We're expanding our IP range… The legacy records cname.vercel-dns.com and 76.76.21.21 will continue to work.»* O «DNS Change Recommended» é só a Vercel sugerindo o formato novo, e ela mesma diz que o antigo continua funcionando. **Não é falha e não é urgente.**
- **Resultado, medido nos dois lados:** painel em «Valid Configuration»; `preview.m4gestaofitness.com.br` → **302**; `m4gestaofitness.com.br` → **200**; `www` → **200**. **Mexemos na zona que segura o site e o e-mail e nada saiu do lugar.**

#### ⚠️ Erro meu: um medidor que dizia sucesso sobre uma falha

- Escrevi `code=$(curl … || echo 000)`. Quando o curl falhava, o próprio `|| echo` colava um segundo `000`, produzindo **`000000`** — que não é igual a `000` e passava pela guarda. **O script anunciou «responde: HTTP 000000» e saiu com sucesso sobre uma falha de TLS.**
- **É exatamente o defeito do §1: régua incapaz de dar a resposta que ela mesma pede.** Corrigido para decidir pelo **código de saída** do curl (35 = erro de TLS), não pelo texto.
- **⚠️ E antes disso eu tinha dado o link do ramo `preview` como se já funcionasse** — era expectativa, não medição, baseada em o ramo anterior ter subido rápido.

#### A limpeza que o Gustavo propôs — e por que só duas linhas saem

- Ele perguntou: «não é melhor limpar os que não usamos?». **Medido linha a linha, e a resposta é sim para DUAS, não para as outras.**
- **🔴 Não se toca:** os dois `A` → `76.76.21.21` (o site); `TXT resend._domainkey` (DKIM); `MX send.…` → `feedback-smtp.sa-east-1.amazonses.com`; `TXT send.…` → SPF. **Parecem sobra da Amazon e NÃO são: o Resend entrega por dentro da Amazon.** Medido no código: **oito arquivos usam Resend**, incluindo `passwordReset.ts` (chama `api.resend.com/emails`) e os `acesso.functions.ts` do M4 e do Legal. Apagar qualquer um faz e-mail de acesso e de senha cair em spam ou voltar.
- **⭐ Saem, e só elas:** `TXT _lovable.m4gestaofitness.com.br` e `TXT _lovable.www.m4gestaofitness.com.br` — prova de propriedade para um serviço que saiu do projeto em 08/09.
- **⏳ Adiado por decisão:** não no mesmo dia em que a zona já mudou uma vez. Mudar duas coisas de uma vez é não saber qual quebrou. **Uma de cada vez, medindo entre elas.**
- **⚠️ Anotado e não tratado:** o `_dmarc` está em `p=none` — observação, sem exigir nada de quem falsifica remetente. Assunto próprio.

#### Estado

- **Ramo `worktree-legal-trabalhista`:** a pasta Trabalhistas, em `1c6089de`. `tsc` limpo, **92 arquivos, 1225 testes** (eram 1220: +5 `it`).
- **Ramo `preview`:** o mesmo código, mais um commit vazio de marcação. Endereços: `m4-repo-git-preview-m4-gestao-fitness.vercel.app` e `preview.m4gestaofitness.com.br`.
- **🔴 NADA foi para o `main`.** Produção não mudou hoje, e está medida em 200.
- **⚠️ O preview fala com o BANCO DE PRODUÇÃO** — as variáveis de ambiente são as do projeto e eu não as alcanço. **Combinado com o Gustavo: janela para olhar.** Não subir documento, não apagar, não confirmar conferência.
- **⏳ Pendente:** o teste que prova a promessa (publicar de novo no ramo e ver se o login se repete); apagar as duas `_lovable`; renderizar a árvore para conferir a geometria; e o contrato de franquia, que ele está esperando chegar.
