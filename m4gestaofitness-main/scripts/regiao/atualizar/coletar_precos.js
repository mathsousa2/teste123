// Leitor do preço do «START RECORRENTE MENSAL» na página de matrícula de UMA unidade Gaviões
// (https://evo-totem.w12app.com.br/gavioes/<unidade>/site/oportunidade). Roda DENTRO da aba do Chrome do Gustavo
// (javascript_tool da ponte), uma página por vez, depois de navegar e esperar ~2 s. Não é robô de fora: o Cloudflare
// bloqueia curl/headless e isso não se contorna.
// Armadilhas medidas em 27/11/2026:
//  - várias unidades ABREM na aba «Recorrentes Anuais» (anual é mais barato: Vila Augusta R$ 129 anual × R$ 139 mensal) →
//    clicar a aba mensal antes de ler; o nome varia («Recorrentes Mensais» / «Recorrente Mensais»);
//  - «START» tem R: regex com [^R] cortava o nome; unidades premium vendem «START PREMIUM RECORRENTE MENSAL» (R$ 199–299);
//  - pré-venda mostra «de 139,00 por R$ 99 No primeiro mês»: o ticket é o «de» (139), não o do 1º mês;
//  - a saída não pode ter «=» (a ponte bloqueia como query string).
// Saída: «<unidade> | <PLANO> R$ <valor> | ...» só com os planos MENSAIS que não são Plus nem bioimpedância.
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 25 && !/por m[eê]s|primeiro m[eê]s/.test(document.body.innerText); i++) await sl(300);
const aba = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && /^Recorrentes? Mensa/.test(e.textContent.trim()));
if (aba) { aba.click(); aba.parentElement.click(); }
await sl(1800);
const t = document.body.innerText.replace(/\s+/g, " ");
const planos = [...t.matchAll(/Recorrente ((?:(?!Recorrente ).){1,80}?) (?:de (\d+),\d+ por )?R\$ (\d+) ,(\d+) (?:por m|No primeiro)/g)]
  .filter((x) => /MENSAL/.test(x[1]) && !/^PLUS (PREMIUM )?RECORRENTE MENSAL$|BIOIMPED/.test(x[1].trim()))
  .map((x) => `${x[1].trim()} R$ ${x[2] ?? x[3]}`);
[location.pathname.split("/")[2], ...planos].join(" | ");
