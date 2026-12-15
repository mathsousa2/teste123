-- Quarto tipo de carga do Care: máquina sem bateria e sem anilheiro, com motor eletrônico e tela touch (Technogym Biostrength).
-- Nome e categoria conferidos pelo Gustavo em 04/11/2026. O valor novo só pode ser usado depois do commit desta migration.
alter type public.care_load_type add value if not exists 'motor_eletronico';
