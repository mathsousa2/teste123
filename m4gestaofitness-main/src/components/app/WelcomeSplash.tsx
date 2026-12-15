import { useEffect, useState } from "react";

import { ModuleIcon, ModuleWordmark, useCurrentModule } from "@/components/app/ModuleMark";
import { useMyProfile } from "@/components/app/useMyProfile";

const OLD_SESSION_FLAG = "m4:welcomed";
const ADMIN_DAILY_PREFIX = "m4:welcomed:";
const FIRST_DAY_KEY = "m4:welcomeFirstDay";

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayKey() {
  return `${ADMIN_DAILY_PREFIX}${todayStr()}`;
}

type Phase = "cover" | "in" | "out" | "hidden";

export function WelcomeSplash() {
  const { data: profile, isLoading } = useMyProfile();
  const modulo = useCurrentModule();
  // Começa cobrindo a tela imediatamente para evitar flash do conteúdo
  const [phase, setPhase] = useState<Phase>("cover");
  const [decided, setDecided] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [isFirstOfDay, setIsFirstOfDay] = useState(false);

  // Decide o que fazer assim que o perfil carrega
  useEffect(() => {
    if (decided) return;
    if (isLoading || !profile) return;
    setDecided(true);

    if (typeof window === "undefined") {
      setPhase("hidden");
      return;
    }

    let shouldShow = true;
    if (profile.isAdmin) {
      const key = todayKey();
      try {
        if (localStorage.getItem(key)) {
          shouldShow = false;
        } else {
          localStorage.setItem(key, "1");
          // limpa chaves antigas de outros dias
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(ADMIN_DAILY_PREFIX) && k !== key) {
              localStorage.removeItem(k);
              i--;
            }
          }
        }
      } catch {
        // ignore
      }
    }

    if (shouldShow) {
      // Detecta primeiro acesso do dia (qualquer papel)
      try {
        const today = todayStr();
        const saved = localStorage.getItem(FIRST_DAY_KEY);
        if (saved !== today) {
          setIsFirstOfDay(true);
          localStorage.setItem(FIRST_DAY_KEY, today);
        }
      } catch {
        // ignore
      }
      setShowGreeting(true);
      setPhase("in");
    } else {
      // Admin que já viu hoje: fade-out rápido da cobertura
      setPhase("out");
    }
  }, [isLoading, profile, decided]);

  useEffect(() => {
    if (phase === "in") {
      const t1 = setTimeout(() => setPhase("out"), 3500);
      const t2 = setTimeout(() => setPhase("hidden"), 4000);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
    if (phase === "out") {
      const t = setTimeout(() => setPhase("hidden"), 500);
      return () => clearTimeout(t);
    }
  }, [phase]);

  if (phase === "hidden") return null;

  const firstName = (profile?.display_name ?? "").split(" ")[0] || "";
  const backSuffix = isFirstOfDay ? "" : " de volta";
  const greeting =
    profile?.gender === "feminino"
      ? `Seja bem-vinda${backSuffix}, Sra. ${firstName}`
      : profile?.gender === "masculino"
        ? `Seja bem-vindo${backSuffix}, Sr. ${firstName}`
        : firstName
          ? `Seja bem-vindo(a)${backSuffix}, ${firstName}`
          : `Seja bem-vindo(a)${backSuffix}`;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center transition-opacity duration-500"
      style={{
        opacity: phase === "out" ? 0 : 1,
        pointerEvents: phase === "out" ? "none" : "auto",
        background: modulo?.brand?.pageBg ?? "var(--background)",
      }}
      aria-hidden={phase === "out"}
    >
      <div className="flex flex-col items-center gap-6 animate-fade-in">
        <ModuleIcon module={modulo} size={96} />
        {showGreeting && (
          <div className="text-center px-6">
            <div
              className="font-display text-xl sm:text-2xl font-extrabold tracking-tight"
              style={{ color: modulo?.brand?.heading ?? "var(--foreground)" }}
            >
              {greeting}
            </div>
            <div className="mt-2 text-[11px] uppercase tracking-[0.28em]">
              <ModuleWordmark
                module={modulo}
                className="font-display text-[11px] font-bold uppercase tracking-[0.28em]"
              />
            </div>
          </div>
        )}
      </div>
      {showGreeting && phase === "in" && (
        <button
          onClick={() => setPhase("out")}
          className="absolute bottom-6 right-6 text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
        >
          Pular
        </button>
      )}
    </div>
  );
}

export function clearWelcomeFlag() {
  try {
    sessionStorage.removeItem(OLD_SESSION_FLAG);
    if (typeof localStorage !== "undefined") {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(ADMIN_DAILY_PREFIX)) {
          localStorage.removeItem(k);
          i--;
        }
      }
    }
  } catch {
    // ignore
  }
}
