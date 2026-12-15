/**
 * M4 Equipe › Envios ao eSocial (D-93): o contador vê as admissões a enviar, abre a «Ficha para o contador», envia
 * ao governo no sistema dele e marca aqui «Enviada» com o recibo. Prazo: até o dia anterior ao início do trabalho.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { listarEnviosEsocial, registrarEnvioEsocial, type EnvioEsocial } from "@/lib/equipe/esocial.functions";
import { MolduraEquipe } from "./MolduraEquipe";

const dataBr = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

function Linha({ e, onFeito }: { e: EnvioEsocial; onFeito: () => void }) {
  const [recibo, setRecibo] = useState("");
  const [data, setData] = useState(hoje());
  const registrar = useServerFn(registrarEnvioEsocial);
  const m = useMutation({
    mutationFn: () => registrar({ data: { vinculoId: e.vinculoId, recibo, enviadoEm: data } }),
    onSuccess: () => { toast.success("Envio registrado."); onFeito(); },
    onError: (x: Error) => toast.error(x.message),
  });
  const atrasado = e.status === "pendente" && e.prazo !== null && hoje() > e.prazo;
  return (
    <tr>
      <td>{e.nome}<br /><span className="eq-nota">{e.cliente} · {e.unidade ?? "—"}</span></td>
      <td>{e.cargo ?? "—"}</td><td>{e.matricula ?? "—"}</td><td>{dataBr(e.desde)}</td>
      <td>{e.status === "enviado" ? "—" : <span className={atrasado ? "eq-atrasado" : undefined}>{dataBr(e.prazo)}{atrasado ? " · atrasado" : ""}</span>}</td>
      <td><Link to="/equipe/ficha/$vinculoId" params={{ vinculoId: e.vinculoId }} className="eq-acao">Ficha para o contador</Link></td>
      <td>
        {e.status === "enviado" ? <>Enviada em {dataBr(e.enviadoEm)}<br /><span className="eq-nota">recibo {e.recibo}</span></> : (
          <div className="eq-pix-linha">
            <input value={recibo} onChange={(x) => setRecibo(x.target.value)} placeholder="Nº do recibo" />
            <input type="date" value={data} max={hoje()} onChange={(x) => setData(x.target.value)} />
            <button type="button" className="eq-botao" disabled={recibo.trim().length < 5 || m.isPending} onClick={() => m.mutate()}>{m.isPending ? "…" : "Marcar enviada"}</button>
          </div>
        )}
      </td>
    </tr>
  );
}

export function EsocialEquipe() {
  const qc = useQueryClient();
  const ler = useServerFn(listarEnviosEsocial);
  const q = useQuery({ queryKey: ["equipe", "esocial"], queryFn: () => ler() });
  const d = q.data;
  const pend = d?.envios.filter((e) => e.status === "pendente") ?? [];
  const env = d?.envios.filter((e) => e.status === "enviado") ?? [];
  return (
    <MolduraEquipe aba="esocial">
      <div className="eq-cab">
        <div>
          <span className="eq-olho">M4 Equipe</span>
          <h1>Envios ao eSocial</h1>
          <p>Admissões feitas no M4 que o contador precisa enviar ao governo — até o dia anterior ao início do trabalho. Depois de enviar, marque aqui com o número do recibo. Quem foi cadastrado como «já trabalha» não aparece: já está registrado.</p>
        </div>
      </div>
      {q.isError ? <p className="eq-nota">{(q.error as Error).message}</p> : !d ? <p className="eq-nota">Carregando…</p> : !d.podeVer ? (
        <p className="eq-nota">Esta lista é do contador e do Diretor do cliente.</p>
      ) : (
        <div className="eq-blocos">
          <section className="eq-cartao eq-form">
            <h2>A enviar ({pend.length})</h2>
            {pend.length ? (
              <div className="eq-tabela"><table>
                <thead><tr><th>Pessoa</th><th>Cargo</th><th>Matrícula</th><th>Início</th><th>Prazo</th><th></th><th>Envio</th></tr></thead>
                <tbody>{pend.map((e) => <Linha key={e.vinculoId} e={e} onFeito={() => qc.invalidateQueries({ queryKey: ["equipe"] })} />)}</tbody>
              </table></div>
            ) : <p>Nada a enviar.</p>}
          </section>
          {env.length ? (
            <section className="eq-cartao eq-form">
              <h2>Enviadas ({env.length})</h2>
              <div className="eq-tabela"><table>
                <thead><tr><th>Pessoa</th><th>Cargo</th><th>Matrícula</th><th>Início</th><th>Prazo</th><th></th><th>Envio</th></tr></thead>
                <tbody>{env.map((e) => <Linha key={e.vinculoId} e={e} onFeito={() => undefined} />)}</tbody>
              </table></div>
            </section>
          ) : null}
        </div>
      )}
    </MolduraEquipe>
  );
}
