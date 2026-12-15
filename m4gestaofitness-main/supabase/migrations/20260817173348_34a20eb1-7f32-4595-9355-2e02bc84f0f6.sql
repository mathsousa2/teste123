ALTER TABLE public."_backup_extras_rdp_20260810" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."_backup_extras_rdp_20260810" FROM anon, authenticated;
GRANT ALL ON public."_backup_extras_rdp_20260810" TO service_role;