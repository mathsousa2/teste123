-- 04/09/2026 — Esta migration REAPLICA um texto que já está no banco.
-- Os três updates abaixo foram rodados direto, fora de migration, e o
-- _journal.json ficou sem eles. Como sao idempotentes, reaplica-los nao muda
-- nada — e e justamente isso que os traz de volta para a historia em arquivo.

update public.legal_gabaritos
   set o_que_procurar = 'o "TOTAL A PAGAR" do bloco VALOR A PAGAR, no fim do documento. ATENÇÃO: não é o "IMPOSTO CALCULADO" do demonstrativo, que vem antes das deduções/acréscimos e é maior. O TOTAL A PAGAR é o total dos impostos menos o valor compensado mais a atualização monetária — e é ele que vale.'
 where perfil = 'iptu' and campo = 'total_a_pagar';

update public.legal_perfis
   set avisos = E'DUAS ARMADILHAS DESTE DOCUMENTO.\nO "TOTAL A PAGAR" não é o "IMPOSTO CALCULADO". O demonstrativo traz o imposto\ncalculado ANTES das deduções e acréscimos, e ele é maior. O TOTAL A PAGAR, no\nbloco VALOR A PAGAR, já desconta o valor compensado e soma a atualização\nmonetária. É o TOTAL A PAGAR que vale.\nContribuinte e Solicitante são pessoas diferentes na maioria dos documentos. O\ncontribuinte é quem deve o imposto; o solicitante é quem tirou a 2ª via, e\naparece no rodapé. Não troque um pelo outro. E se o contribuinte estiver como\n"INFORMAÇÃO PROTEGIDA POR SIGILO FISCAL", grave esse texto exatamente: é uma\nresposta, não uma falha de leitura.'
 where perfil = 'iptu';

update public.legal_gabaritos
   set o_que_procurar = 'a "Área total (m²)" do bloco "Dados cadastrais do terreno". ATENÇÃO: o bloco traz também "Área incorporada" e "Área não incorporada"; é a ÁREA TOTAL que vale.'
 where perfil = 'iptu' and campo = 'area_terreno';
