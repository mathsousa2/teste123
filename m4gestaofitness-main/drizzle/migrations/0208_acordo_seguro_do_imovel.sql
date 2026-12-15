-- 0208 — M4 Acordo: subcategoria «Imóvel › Seguro do imóvel» (Gustavo 10/12: «pode criar»).
-- Só dado de configuração. perfil null = o Acordo guarda, classifica e faz o OCR, mas ainda não lê os campos
-- (regra da 0200: sem gabarito o contrato fica 'pendente' fora da fila do extrator). O gabarito
-- (seguradora, apólice, vigência, imóveis cobertos, coberturas, valor segurado, beneficiário, prêmio e parcelas)
-- entra quando houver uma apólice real para medir — não se escreve leitor sem documento.
-- «Bancos e financeiro › Seguros» (banco_seguro) continua para vida, equipamentos e frota.
-- Reversível: delete da linha enquanto nenhum contrato a usar.
insert into public.m4_acordo_subcategorias (key, categoria, nome, escopo, perfil, ordem)
values ('imovel_seguro', 'imovel', 'Seguro do imóvel', 'ambos', null, 6)
on conflict (key) do nothing;
