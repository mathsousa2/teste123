-- Crachá Gaviões × M4 (8f, aprovado 14–15/12): no logo da marca para fundo escuro, o gavião e o «24 horas»
-- ficam vermelhos (#FF0000) e «academia gaviões» branco. Arquivo novo ao lado do antigo, que fica guardado.
-- Só o crachá digital lê `logo_escuro` (src/lib/equipe/admissao.functions.ts); o `main` não lê este campo.
-- Reversível: voltar o valor para '/academias/gavioes-logo-escuro-hd.png'.
update public.m4_marca_fichas
   set logo_escuro = '/academias/gavioes-logo-escuro-gaviao-vermelho.png',
       atualizado_em = now()
 where id = 'gavioes'
   and logo_escuro = '/academias/gavioes-logo-escuro-hd.png';
