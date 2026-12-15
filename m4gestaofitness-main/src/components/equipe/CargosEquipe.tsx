/**
 * M4 Equipe › Cargos (D-55, D-68): os cargos HERDAM os perfis de acesso de Configurações — uma lista só. Nome e
 * acesso vêm do perfil; aqui o cliente preenche a ficha de RH (CBO, salário de referência, como paga, CREF) e liga
 * ou desliga o cargo. Cargo novo nasce em Configurações, como perfil.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ativarCargo, listarCargos, salvarCargo } from "@/lib/equipe/cargos.functions";
import {
  erroDoCargo,
  FORMAS_PAGAMENTO,
  formatarReais,
  nomeDaForma,
  type AcessoM4,
  type CargoEntrada,
  type CargoTrabalho,
} from "@/lib/equipe/cargos";
import { MolduraEquipe } from "./MolduraEquipe";

function paraEntrada(c: CargoTrabalho): CargoEntrada {
  return {
    nome: c.nome,
    cbo: c.cbo ?? "",
    salario: c.salarioReferencia === null ? "" : c.salarioReferencia.toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
    formaPagamento: c.formaPagamento,
    acesso: c.acesso ?? "",
    exigeCref: c.exigeCref,
  };
}

export function CargosEquipe() {
  const [empresaPedida, setEmpresaPedida] = useState<string | null>(null);
  const ler = useServerFn(listarCargos);
  const q = useQuery({ queryKey: ["equipe", "cargos", empresaPedida], queryFn: () => ler({ data: { empresaId: empresaPedida } }) });
  const [editando, setEditando] = useState<CargoTrabalho | null>(null);

  const d = q.data;
  return (
    <MolduraEquipe aba="cargos" clientes={d?.clientes} empresaId={d?.empresaId} onCliente={(id) => { setEditando(null); setEmpresaPedida(id); }}>
      <div className="eq-cab">
        <div>
          <span className="eq-olho">{d?.clientes.find((c) => c.id === d.empresaId)?.nome ?? "M4 Equipe"}</span>
          <h1>Cargos</h1>
          <p>Os cargos são os mesmos perfis de acesso de Configurações: o nome e o acesso vêm de lá. Aqui você completa a ficha de RH de cada um. Quem não usa o M4 existe igual no Equipe e na folha.</p>
        </div>
      </div>

      {q.isLoading ? <p className="eq-nota">Carregando os cargos…</p> : null}
      {q.error ? <p className="eq-erro">Não consegui ler os cargos: {(q.error as Error).message}</p> : null}
      {d && !d.empresaId ? <div className="eq-cartao eq-vazio">Você não administra nenhum cliente, então não há cargos para mostrar.</div> : null}

      {d?.empresaId && editando !== null ? (
        <FormCargo
          key={editando.id}
          empresaId={d.empresaId}
          cargo={editando}
          acessos={d.acessos}
          aoFechar={() => setEditando(null)}
        />
      ) : null}

      {d?.empresaId ? (
        <ListaCargos cargos={d.cargos} acessos={d.acessos} aoEditar={(c) => setEditando(c)} />
      ) : null}
    </MolduraEquipe>
  );
}

function ListaCargos({ cargos, acessos, aoEditar }: { cargos: CargoTrabalho[]; acessos: AcessoM4[]; aoEditar: (c: CargoTrabalho) => void }) {
  const qc = useQueryClient();
  const ativar = useServerFn(ativarCargo);
  const m = useMutation({
    mutationFn: (v: { id: string; ativo: boolean }) => ativar({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.ativo ? "Cargo em uso neste cliente." : "Cargo marcado como não usado. Ele continua nos vínculos que já o usam.");
      void qc.invalidateQueries({ queryKey: ["equipe", "cargos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!cargos.length) return <div className="eq-cartao eq-vazio">Nenhum cargo ainda. Os cargos vêm dos perfis de acesso de Configurações.</div>;
  const nomeAcesso = (k: string | null) => (k ? acessos.find((a) => a.key === k)?.nome ?? k : null);
  return (
    <div className="eq-cartao eq-tabela">
      <table>
        <thead>
          <tr>
            <th>Cargo</th><th>CBO</th><th>Salário de referência</th><th>Como paga</th><th>Acesso ao M4</th><th>CREF</th><th>Pessoas</th><th><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          {cargos.map((c) => (
            <tr key={c.id} style={c.ativo ? undefined : { opacity: 0.55 }}>
              <td><b>{c.nome}</b>{c.ativo ? null : <> <span className="eq-pilula">não usado</span></>}</td>
              <td>{c.cbo ?? "—"}</td>
              <td>{formatarReais(c.salarioReferencia)}{c.formaPagamento === "hora_aula" && c.salarioReferencia !== null ? " /hora" : ""}</td>
              <td>{nomeDaForma(c.formaPagamento)}</td>
              <td>{nomeAcesso(c.acesso) ?? "—"}</td>
              <td>{c.exigeCref ? "Exige" : "—"}</td>
              <td>{c.pessoas}</td>
              <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                <button type="button" className="eq-acao" onClick={() => aoEditar(c)}>Editar</button>
                <button type="button" className="eq-acao" disabled={m.isPending} onClick={() => m.mutate({ id: c.id, ativo: !c.ativo })}>
                  {c.ativo ? "Não uso" : "Usar"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormCargo({ empresaId, cargo, acessos, aoFechar }: { empresaId: string; cargo: CargoTrabalho; acessos: AcessoM4[]; aoFechar: () => void }) {
  const qc = useQueryClient();
  const salvar = useServerFn(salvarCargo);
  const [f, setF] = useState<CargoEntrada>(paraEntrada(cargo));
  const erro = erroDoCargo(f);
  const m = useMutation({
    mutationFn: () => salvar({ data: { ...f, id: cargo.id, empresaId } }),
    onSuccess: () => {
      toast.success("Ficha do cargo atualizada.");
      void qc.invalidateQueries({ queryKey: ["equipe", "cargos"] });
      aoFechar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const set = <K extends keyof CargoEntrada>(k: K, v: CargoEntrada[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="eq-cartao eq-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!erro) m.mutate();
      }}
    >
      <h2>Ficha de RH · {cargo.nome}</h2>
      <div className="eq-grade">
        <label className="eq-campo">Cargo (vem do perfil de acesso)
          <input value={cargo.nome} readOnly />
        </label>
        <label className="eq-campo">CBO (6 números, opcional)
          <input value={f.cbo} onChange={(e) => set("cbo", e.target.value)} inputMode="numeric" maxLength={7} />
        </label>
        <label className="eq-campo">Como paga
          <select value={f.formaPagamento} onChange={(e) => set("formaPagamento", e.target.value as CargoEntrada["formaPagamento"])}>
            {FORMAS_PAGAMENTO.map((x) => <option key={x.valor} value={x.valor}>{x.nome}</option>)}
          </select>
        </label>
        <label className="eq-campo">{f.formaPagamento === "hora_aula" ? "Valor da hora de referência (opcional)" : "Salário de referência (opcional)"}
          <input value={f.salario} onChange={(e) => set("salario", e.target.value)} placeholder="R$ 0,00" inputMode="decimal" />
        </label>
        <label className="eq-campo">Acesso que o cargo dá no M4
          <input value={acessos.find((a) => a.key === cargo.acesso)?.nome ?? cargo.acesso ?? "—"} readOnly />
        </label>
        <label className="eq-marcar">
          <input type="checkbox" checked={f.exigeCref} onChange={(e) => set("exigeCref", e.target.checked)} />
          Exige CREF para ativar
        </label>
      </div>
      <p className="eq-nota">Nome e acesso mudam só em Configurações. Quem tem login herda este acesso. O salário de referência é só o ponto de partida: na admissão o gerente pode mudar.</p>
      {erro && (f.cbo || f.salario) ? <p className="eq-erro">{erro}</p> : null}
      <div className="eq-acoes">
        <button type="submit" className="eq-botao" disabled={!!erro || m.isPending}>{m.isPending ? "Salvando…" : "Salvar cargo"}</button>
        <button type="button" className="eq-botao eq-botao--leve" onClick={aoFechar}>Cancelar</button>
      </div>
    </form>
  );
}
