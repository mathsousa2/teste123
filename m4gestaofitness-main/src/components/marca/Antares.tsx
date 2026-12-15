// Antares — a IA central da M4 (Brandbook M4 v1.0, p. 53). Vive no /hub como
// um botão no canto inferior direito que abre um chat no formato do Orion
// (src/components/finance/FinanceAssistant.tsx): painel flutuante à direita,
// estado vazio com o símbolo e a saudação, campo de pergunta embaixo.
//
// 🔴 EM DESENVOLVIMENTO (decisão do Gustavo, 24/11/2026): o chat abre, mas
// ainda não responde. O manual manda apresentar o que está em desenvolvimento
// como em desenvolvimento — por isso o campo fica desligado e o painel diz.
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import "./antares.css";

function EstrelaAntares({ tamanho }: { tamanho: number }) {
  return (
    <span className="m4ant-logo" style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      <i />
    </span>
  );
}

export function Antares({ saudacao, nome, centro }: { saudacao: string; nome: string; centro?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const fecharRef = useRef<HTMLButtonElement>(null);

  const fechar = useCallback(() => {
    setAberto(false);
    requestAnimationFrame(() => botaoRef.current?.focus());
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAberto((v) => !v);
      } else if (e.key === "Escape") {
        setAberto(false);
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  useEffect(() => {
    if (aberto) requestAnimationFrame(() => fecharRef.current?.focus());
  }, [aberto]);

  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <>
      {!aberto && (
        <button
          ref={botaoRef}
          type="button"
          className={`m4ant-gatilho${centro ? " m4ant-gatilho--centro" : ""}`}
          onClick={() => setAberto(true)}
          aria-label="Abrir o Antares"
          title={`Antares (${isMac ? "⌘" : "Ctrl+"}K)`}
        >
          <EstrelaAntares tamanho={34} />
          <span>Antares</span>
          <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
        </button>
      )}

      {aberto && (
        <>
          <div className="m4ant-veu" onClick={fechar} />
          <section className="m4ant-painel" role="dialog" aria-modal="true" aria-label="Antares">
            <header className="m4ant-topo">
              <div className="m4ant-id">
                <EstrelaAntares tamanho={30} />
                <div>
                  <strong>Antares</strong>
                  <small>IA central da M4 · em desenvolvimento</small>
                </div>
              </div>
              <button ref={fecharRef} type="button" className="m4ant-fechar" onClick={fechar} aria-label="Fechar">
                <X />
              </button>
            </header>

            <div className="m4ant-conversa">
              <div className="m4ant-vazia">
                <EstrelaAntares tamanho={60} />
                <div className="m4ant-saudacao">
                  <div className="m4ant-s1">
                    {saudacao}
                    {nome ? "," : ""}
                  </div>
                  {nome && <div className="m4ant-s2">{nome}</div>}
                </div>
                <p className="m4ant-aviso">
                  O Antares ainda está em desenvolvimento. Quando estiver pronto, vai responder sobre
                  qualquer unidade, juntando o que as IAs de cada módulo sabem.
                </p>
              </div>
            </div>

            <div className="m4ant-entrada">
              <div className="m4ant-campo" aria-disabled="true">
                <span>Em desenvolvimento</span>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
