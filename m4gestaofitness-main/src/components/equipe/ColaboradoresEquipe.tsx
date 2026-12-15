/**
 * M4 Equipe › Colaboradores: uma linha por vínculo (com ou sem login), com matrícula, cargo, unidade, tipo,
 * situação e avisos (documento faltando, ASO/CREF vencendo). Quem administra o cliente vê todos; o gerente,
 * os da unidade dele. Acessos e convites de login seguem em Configurações › Pessoas e acessos (D-53).
 */
import { useServerFn } from "@tanstack/react-start";
import { BotaoExpandir } from "@/components/marca/moldura/MolduraModulo";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { listarColaboradores } from "@/lib/equipe/colaboradores.functions";
import { contadores, filtrar, NOME_SITUACAO, type Filtro } from "@/lib/equipe/colaboradores";
import { TIPOS_VINCULO } from "@/lib/equipe/admissao";
import { MolduraEquipe } from "./MolduraEquipe";

const FILTROS: { k: Filtro; nome: string }[] = [
  { k: "todos", nome: "Todos" },
  { k: "ativos", nome: "Ativos" },
  { k: "aguardando", nome: "Aguardando documentos" },
  { k: "vencendo", nome: "Vencendo" },
  { k: "sem_login", nome: "Sem login" },
  { k: "desligados", nome: "Desligados" },
];
const nomeTipo = (t: string | null) => TIPOS_VINCULO.find((x) => x.valor === t)?.nome ?? (t === "socio" ? "Sócio" : t ?? "—");

export function ColaboradoresEquipe({ unidadeInicial }: { unidadeInicial?: string } = {}) {
  const [empresaPedida, setEmpresaPedida] = useState<string | null>(null);
  const ler = useServerFn(listarColaboradores);
  const q = useQuery({ queryKey: ["equipe", "colaboradores", empresaPedida], queryFn: () => ler({ data: { empresaId: empresaPedida } }) });
  const d = q.data;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [unidade, setUnidade] = useState(unidadeInicial ?? "");
  const [busca, setBusca] = useState("");
  const lista = d ? filtrar(d.colaboradores, filtro, unidade, busca) : [];
  const c = d ? contadores(d.colaboradores) : null;

  return (
    <MolduraEquipe aba="colaboradores" clientes={d?.clientes} empresaId={d?.empresaId} onCliente={(id) => { setUnidade(""); setEmpresaPedida(id); }}>
      <div className="eq-cab">
        <div>
          <span className="eq-olho">{d?.clientes.find((x) => x.id === d.empresaId)?.nome ?? "M4 Equipe"}</span>
          <h1>Colaboradores</h1>
          <p>Todos que trabalham nas academias, com ou sem login no M4. Quem é novo entra pela Nova admissão; quem já tem o vínculo registrado na folha e no eSocial, por «Já registrados».</p>
        </div>
        {d?.podeAdmitir ? <div className="eq-acoes-topo"><Link to="/equipe/quem-ja-trabalha" className="eq-acao">Cadastrar colaborador já registrado</Link><Link to="/equipe/admissao" className="eq-botao">+ Nova admissão</Link><BotaoExpandir /></div> : null}
      </div>

      {q.isLoading ? <p className="eq-nota">Carregando…</p> : null}
      {q.error ? <p className="eq-erro">{(q.error as Error).message}</p> : null}
      {d && !d.empresaId ? <div className="eq-cartao eq-vazio">Você não administra nenhum cliente nem é gerente de unidade.</div> : null}

      {d?.empresaId && c ? (
        <>
          <div className="eq-contadores">
            <div className="eq-cartao"><b>{c.ativos}</b><span>Ativos</span></div>
            <div className="eq-cartao"><b>{c.aguardando}</b><span>Aguardando documentos</span></div>
            <div className="eq-cartao"><b>{c.vencendo}</b><span>Documento vencendo</span></div>
            <div className="eq-cartao"><b>{c.semLogin}</b><span>Sem login no M4</span></div>
          </div>

          <div className="eq-barra">
            <div className="eq-filtros" role="group" aria-label="Filtrar">
              {FILTROS.map((f) => (
                <button key={f.k} type="button" className={filtro === f.k ? "eq-filtro is-on" : "eq-filtro"} aria-pressed={filtro === f.k} onClick={() => setFiltro(f.k)}>{f.nome}</button>
              ))}
            </div>
            <div className="eq-barra-dir">
              {d.unidades.length > 1 ? (
                <select className="eq-sel" value={unidade} onChange={(e) => setUnidade(e.target.value)} aria-label="Unidade">
                  <option value="">Todas as unidades</option>
                  {d.unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              ) : null}
              <input className="eq-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, cargo ou matrícula" aria-label="Buscar" />
            </div>
          </div>

          {!d.colaboradores.length ? (
            <div className="eq-cartao eq-vazio">
              Ninguém cadastrado ainda. Comece pelos <Link to="/equipe/quem-ja-trabalha">colaboradores já registrados</Link>; quem for contratado entra pela <Link to="/equipe/admissao">Nova admissão</Link>.
            </div>
          ) : !lista.length ? (
            <div className="eq-cartao eq-vazio">Ninguém neste filtro.</div>
          ) : (
            <div className="eq-cartao eq-tabela">
              <table>
                <thead>
                  <tr><th>Matrícula</th><th>Colaborador</th><th>Cargo e unidade</th><th>Vínculo</th><th>Login</th><th>Situação</th></tr>
                </thead>
                <tbody>
                  {lista.map((x) => (
                    <tr key={x.vinculoId}>
                      <td>{x.matricula ?? "—"}</td>
                      <td><b>{x.nome}</b>{x.avisos.length ? <div className="eq-avisos">{x.avisos.map((a) => <span key={a} className="eq-aviso">{a}</span>)}</div> : null}</td>
                      <td>{x.cargo ?? "—"}<div className="eq-tenue">{x.unidade ?? "—"}</div></td>
                      <td>{nomeTipo(x.tipoVinculo)}{x.desde ? <div className="eq-tenue">desde {x.desde.split("-").reverse().join("/")}</div> : null}</td>
                      <td>{x.temLogin ? "Usa o M4" : <span className="eq-tenue">Sem login</span>}</td>
                      <td><span className={`eq-pilula eq-sit--${x.situacao}`}>{NOME_SITUACAO[x.situacao]}</span>
                        <div><Link to="/equipe/colaborador/$vinculoId" params={{ vinculoId: x.vinculoId }} className="eq-acao">Abrir ficha</Link> · <Link to="/equipe/ficha/$vinculoId" params={{ vinculoId: x.vinculoId }} className="eq-acao">Ficha para o contador</Link></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="eq-nota">O convite para o login sai da ficha de cada pessoa («Abrir ficha › Acesso ao M4»). Os acessos já concedidos ficam em <Link to="/configuracoes">Configurações › Pessoas e acessos</Link>.</p>
        </>
      ) : null}
    </MolduraEquipe>
  );
}
