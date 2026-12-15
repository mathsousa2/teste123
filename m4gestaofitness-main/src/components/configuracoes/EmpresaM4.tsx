import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import { faltandoEmpresa, lerEmpresaM4, salvarEmpresaM4, type EmpresaM4 as Ficha } from "@/lib/m4/empresa.functions";
import { formatarCnpj } from "@/lib/m4/unidades";
import { InventarioM4 } from "./InventarioM4";
import "./unidades.css";

/**
 * Configurações › M4 Gestão Fitness › Empresa (Gustavo 10/12/2026: «a m4 é empresa e não unidade
 * de academia»). Até aqui a M4 aparecia em Unidades como «Escritório»; agora tem ficha própria.
 * Mesmos campos e o mesmo desenho da parte Empresa/Endereço da ficha da unidade.
 */
const CHAVE = ["m4", "empresa"] as const;

function Campo({ rot, children, largo }: { rot: string; children: React.ReactNode; largo?: boolean }) {
  return (
    <label className={largo ? "un-c un-c--largo" : "un-c"}>
      {rot}
      {children}
    </label>
  );
}

const paraTela = (e: Ficha): Ficha => ({
  ...e,
  cnpj: e.cnpj ? formatarCnpj(e.cnpj) : null,
  cep: e.cep ? e.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2") : null,
});

export function EmpresaM4() {
  const ler = useServerFn(lerEmpresaM4);
  // staleTime 0: o cache do app vai para o IndexedDB (24 h) e o padrão é 5 min; ficha de cadastro
  // tem de vir do banco ao abrir (em 10/12 a ficha apareceu vazia depois de preenchida, medido).
  const q = useQuery({ queryKey: CHAVE, queryFn: () => ler(), retry: false, staleTime: 0 });
  if (q.isLoading) return <p className="un-nota">Lendo a ficha da empresa…</p>;
  if (q.isError || !q.data)
    return (
      <section className="m4c-caixa">
        <h2>Não consegui ler a ficha da empresa</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>{q.error instanceof Error ? q.error.message : "Recarregue."}</p>
      </section>
    );
  return <Formulario e={q.data} />;
}

function Formulario({ e }: { e: Ficha }) {
  const qc = useQueryClient();
  const salvarFn = useServerFn(salvarEmpresaM4);
  const [c, setC] = useState<Ficha>(() => paraTela(e));
  useEffect(() => setC(paraTela(e)), [e]);
  const salvar = useMutation({
    mutationFn: () => {
      const { nome: _n, ...resto } = c;
      return salvarFn({ data: resto as never });
    },
    onSuccess: () => {
      toast.success("Ficha da empresa salva.");
      void qc.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (x) => toast.error(x instanceof Error ? x.message : String(x)),
  });
  const t = (k: keyof Ficha) => ({
    value: (c[k] as string | null) ?? "",
    onChange: (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setC({ ...c, [k]: ev.target.value === "" ? null : ev.target.value }),
  });
  const falta = faltandoEmpresa(e);

  return (
    <>
      <section className="un-gestora">
        <SimboloM4 m="var(--creme, #f4f1ea)" quatro="var(--verde, #90d67c)" className="un-gestora-sb" titulo="" />
        <span className="un-tx">
          <b>{e.nome}</b>
          <small>Empresa gestora: administra as academias, não é uma delas.</small>
        </span>
        <span className="un-bt-cl un-bt-cl--escuro" style={{ cursor: "default" }}>
          {falta.length ? `Faltam ${falta.length}: ${falta.join(", ")}` : "Ficha completa"}
        </span>
      </section>

      {/* Gustavo 14/12/2026: «deixe empresa / endereço do escritório minimizados, abre ao clicar». */}
      <details className="m4c-caixa un-dobra">
        <summary>
          <h2>Empresa</h2>
          <small>{[c.cnpj, c.regimeTributario].filter(Boolean).join(" · ") || "CNPJ, razão social, regime e inscrições"}</small>
        </summary>
        <div className="un-f">
          <Campo rot="CNPJ">
            <input {...t("cnpj")} inputMode="numeric" placeholder="00.000.000/0000-00" />
          </Campo>
          <Campo rot="Razão social">
            <input {...t("razaoSocial")} />
          </Campo>
          <Campo rot="Nome fantasia">
            <input {...t("nomeFantasia")} />
          </Campo>
          <Campo rot="Regime tributário">
            <select {...t("regimeTributario")}>
              <option value="">Não informado</option>
              {["Simples Nacional", "Lucro Presumido", "Lucro Real"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Campo>
          <Campo rot="Inscrição estadual">
            <input {...t("inscricaoEstadual")} />
          </Campo>
          <Campo rot="Inscrição municipal">
            <input {...t("inscricaoMunicipal")} />
          </Campo>
          <Campo rot="Validade do certificado A1">
            <input type="date" {...t("certificadoValidade")} />
          </Campo>
        </div>
      </details>

      <details className="m4c-caixa un-dobra">
        <summary>
          <h2>Endereço do escritório</h2>
          <small>{[c.logradouro && `${c.logradouro}${c.numero ? `, ${c.numero}` : ""}`, c.cidade && `${c.cidade}${c.uf ? `/${c.uf}` : ""}`].filter(Boolean).join(" · ") || "CEP, rua, número e cidade"}</small>
        </summary>
        <div className="un-f">
          <Campo rot="CEP">
            <input {...t("cep")} inputMode="numeric" placeholder="00000-000" />
          </Campo>
          <Campo rot="Logradouro" largo>
            <input {...t("logradouro")} />
          </Campo>
          <Campo rot="Número">
            <input {...t("numero")} />
          </Campo>
          <Campo rot="Complemento">
            <input {...t("complemento")} />
          </Campo>
          <Campo rot="Bairro">
            <input {...t("bairro")} />
          </Campo>
          <Campo rot="Cidade">
            <input {...t("cidade")} />
          </Campo>
          <Campo rot="UF">
            <input {...t("uf")} maxLength={2} />
          </Campo>
        </div>
        <p className="un-nota">A conta bancária da M4 entra numa próxima etapa.</p>
      </details>
      <div className="un-acoes">
        <button type="button" className="un-bt" disabled={salvar.isPending} onClick={() => salvar.mutate()}>
          {salvar.isPending ? "Salvando…" : "Salvar"}
        </button>
      </div>

      {/* Gustavo 11/12/2026: o inventário da M4 é da EMPRESA (a M4 não é unidade). */}
      <section className="m4c-caixa">
        <h2 style={{ marginBottom: 2 }}>Inventário da M4</h2>
        <p className="un-nota" style={{ marginTop: 0 }}>O que é do escritório: informática, móveis, utensílios. Itens vêm do Catálogo.</p>
      </section>
      <InventarioM4 empresaId="m4" unidadeId={null} />
    </>
  );
}
