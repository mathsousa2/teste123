-- 0190 · Símbolo da marca (Gustavo 09/12/2026: «cade o simbolo da franquia?»).
-- Caminho do arquivo servido pelo site; a Gaviões usa o símbolo oficial que já está em public/academias/.
alter table public.m4_marcas add column if not exists simbolo text;
update public.m4_marcas set simbolo = '/academias/gaviao-simbolo-oficial.png' where empresa_id = 'gavioes' and simbolo is null;
