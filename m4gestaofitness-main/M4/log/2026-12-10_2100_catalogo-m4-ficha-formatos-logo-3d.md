---
data: 2026-12-10 21:00 UTC
titulo: Ficha da máquina no Catálogo M4 — logo da marca, 4 formatos (ficha, crachá, placa, prancha) e onde o 3D mora
estado: MOCKUP (andaime /tela-teste-maquinas, fora do git), NADA IMPLEMENTADO
resumo: 3D hoje = caminho em care_products.model_3d_url (1.084; 1.060 oficial, 24 genérico) + 1.076 .glb (676 MB) em public/care/modelos-3d, no git, fora do banco
area: care
tipo: registro
---

- **Gustavo, 10/12**: «temos cadastradas todas as logos das marcas, é importante que fique na ficha também, faça uma segunda sugestão em formato de crachá e outras 2 sugestões por criação sua em outro formato».
- **Mockup**: logo via LogoMarca (marcas_logos + registro em código) nos quatro formatos: A ficha técnica, B crachá (QR real), C placa da máquina (faixa grafite + QR em verde, criação minha), D prancha (vista de cima com cotas + carimbo, criação minha). O QR de B/C aponta para /catalogo/<código>: ⚠️ caminho inventado por mim, a decidir.
- **Gustavo, 10/12**: «essa em específico está sem o 3D mas não esqueça de armazenar o 3D no banco, e onde ele vai no catálogo?».
- **Medido**: care_products.model_3d_url preenchido em 1.084 de 1.945 (model_3d_source: oficial 1.060, genérico 24); todos são caminho do app (/care/modelos-3d/<x>.glb); a pasta public/care/modelos-3d tem 1.076 arquivos, 676 MB, dentro do repositório. O banco guarda só o endereço.
- **No mockup**: o 3D fica na ficha principal, na mesma área da foto (Foto | 3D, com o Modelo3DViewer de verdade, conferido no PL-HSQ). Sem 3D (SGS): «Esta máquina ainda não tem 3D» + «Enviar 3D (.glb)». No formulário: «Trocar 3D / Enviar 3D».
- ⚠️ **Recomendação, não decidida**: arquivos 3D novos irem para o Storage do Supabase (hoje todo .glb novo exige commit e deploy); o endereço e a fonte (oficial/genérico) seguem como campo da máquina no catálogo.
- **Reversível**: nada no banco.
