import { useEffect, useState } from "react";
import { Smartphone, Monitor, Download, Share, X, Plus, MoreVertical, Info } from "lucide-react";
import { MODULES, type ModuleKey } from "@/lib/modules/registry";
import {
  detectInstallPlatform,
  isMobileDevice,
  isStandalone,
  type InstallPlatform,
} from "@/lib/pwa/platform";
import {
  getInstallPrompt,
  isAlreadyInstalled,
  onInstallPromptChange,
  triggerInstallPrompt,
} from "@/lib/pwa/installPrompt";

/**
 * Convite para instalar o app do módulo. Compartilhado entre módulos: nome,
 * cor de destaque e chave de dispensa saem do registry (src/lib/modules/registry.ts).
 *
 * Rebranding interno (08/12/2026): superfícies e texto pelos tokens do tema
 * (claro/escuro pela Aparência); o destaque é `--primary`, a cor do módulo. Antes
 * havia uma «pele» escura por módulo escrita à mão (âmbar do Care, vermelho do Finance).
 */
export function InstallBanner({ module }: { module: ModuleKey }) {
  const mod = MODULES[module];
  // Chave POR MÓDULO: dispensar no Care não pode esconder no Finance.
  const dismissKey = `m4_${module}_install_dismissed`;
  const legacyKey = module === "care" ? "m4care_install_dismissed" : null;

  const [visible, setVisible] = useState(false);
  const [hasPrompt, setHasPrompt] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [mobile, setMobile] = useState(true);
  const [platform, setPlatform] = useState<InstallPlatform>("unknown");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandalone()) return;
    try {
      if (localStorage.getItem(dismissKey) === "1") return;
      if (legacyKey && localStorage.getItem(legacyKey) === "1") return;
    } catch { /* ignore */ }

    let alive = true;
    const isMobile = isMobileDevice();
    setMobile(isMobile);
    setPlatform(detectInstallPlatform());

    // O evento pode ter chegado ANTES desta montagem: lemos do módulo que o
    // captura na entrada do cliente, e continuamos ouvindo para o caso de
    // chegar depois.
    const sync = () => {
      if (!alive) return;
      const evt = getInstallPrompt();
      setHasPrompt(Boolean(evt));
      if (evt) setVisible(true);
    };
    const unsub = onInstallPromptChange(sync);
    sync();

    // Celular: convida sempre (no iPhone o beforeinstallprompt nunca vem).
    // Computador: só depois que o navegador oferecer instalação de fato.
    if (isMobile) setVisible(true);

    // Já instalado neste aparelho (quando o navegador sabe dizer): não convida.
    void isAlreadyInstalled().then((yes) => {
      if (alive && yes) setVisible(false);
    });

    const onInstalled = () => setVisible(false);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      alive = false;
      unsub();
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [dismissKey, legacyKey]);

  if (!visible) return null;

  const dismiss = () => {
    try { localStorage.setItem(dismissKey, "1"); } catch {}
    setVisible(false);
  };

  const onInstall = async () => {
    if (hasPrompt) {
      const accepted = await triggerInstallPrompt();
      setHasPrompt(Boolean(getInstallPrompt()));
      if (accepted) setVisible(false);
      return;
    }
    setShowSheet(true);
  };

  const Icon = mobile ? Smartphone : Monitor;

  const sheetTitle =
    platform === "ios"
      ? "Instalar no iPhone"
      : platform === "android"
      ? "Instalar no Android"
      : platform === "desktop"
      ? "Instalar no computador"
      : "Instalação não disponível";

  return (
    <>
      <div
        className={`flex items-center gap-3 rounded-[13px] border border-border bg-card px-3 py-2.5${mobile ? "" : " max-w-md"}`}
      >
        <div
          className="flex items-center justify-center shrink-0 bg-primary/10 text-primary"
          style={{ width: 36, height: 36, borderRadius: 8 }}
        >
          <Icon size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-foreground" style={{ fontSize: 13, fontWeight: 500 }}>
            {mobile ? `Tenha o ${mod.name} no celular` : `Instale o ${mod.name} no seu computador`}
          </div>
          <div className="text-muted-foreground" style={{ fontSize: 11 }}>
            {mobile
              ? "Acesse com um toque, como um app."
              : "Abra direto, em janela própria, sem procurar a aba."}
          </div>
        </div>
        <button
          onClick={onInstall}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          <Download size={13} />
          Instalar
        </button>
        <button
          onClick={dismiss}
          aria-label="Dispensar"
          className="p-1 rounded-md text-muted-foreground hover:bg-muted"
        >
          <X size={16} />
        </button>
      </div>

      {showSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60"
          onClick={() => setShowSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl border border-border bg-popover text-popover-foreground px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {platform === "unknown" ? (
                  <Info size={18} className="text-primary" />
                ) : (
                  <Icon size={18} className="text-primary" />
                )}
                <div style={{ fontWeight: 600, fontSize: 14 }}>{sheetTitle}</div>
              </div>
              <button onClick={() => setShowSheet(false)} aria-label="Fechar" className="text-muted-foreground">
                <X size={18} />
              </button>
            </div>

            {platform === "ios" && (
              <ol className="space-y-3 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary">1.</span>
                  <span className="flex items-center gap-1.5">
                    Toque em <Share size={14} className="text-primary" /> Compartilhar
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">2.</span>
                  <span className="flex items-center gap-1.5">
                    Escolha <Plus size={14} className="text-primary" /> "Adicionar à Tela de Início"
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">3.</span>
                  <span>Confirme em "Adicionar"</span>
                </li>
              </ol>
            )}

            {platform === "android" && (
              <ol className="space-y-3 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary">1.</span>
                  <span className="flex items-center gap-1.5">
                    Abra o menu do navegador <MoreVertical size={14} className="text-primary" /> (três pontinhos)
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">2.</span>
                  <span>Toque em "Instalar app" ou "Adicionar à tela inicial"</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">3.</span>
                  <span>Confirme em "Instalar"</span>
                </li>
              </ol>
            )}

            {platform === "desktop" && (
              <ol className="space-y-3 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary">1.</span>
                  <span className="flex items-center gap-1.5">
                    Clique no ícone <Download size={14} className="text-primary" /> de instalar, na barra de endereço
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">2.</span>
                  <span>Ou abra o menu do navegador → "Instalar {mod.name}"</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">3.</span>
                  <span>Confirme em "Instalar"</span>
                </li>
              </ol>
            )}

            {platform === "unknown" && (
              <div className="text-sm text-muted-foreground">
                Este navegador pode não permitir instalar o {mod.name} como app.
                Você pode continuar usando normalmente pelo site — tudo funciona
                igual. Se quiser o ícone na tela inicial, tente abrir o site no
                Chrome (Android) ou no Safari (iPhone).
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
