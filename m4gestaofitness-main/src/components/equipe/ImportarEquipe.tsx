/**
 * M4 Equipe › Importar planilha (D-92): a relação de empregados da contabilidade (CSV) vira «quem já trabalha» em
 * lote. O arquivo é lido no navegador; a prévia mostra cada linha (unidade, cargo, matrícula, salário) e o motivo
 * das que ficam de fora; só depois de «Importar» cada linha vai ao M4. O que a planilha não traz vira pendência.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { importarColaboradores, opcoesImportacao, type LinhaImportacao, type ResultadoLinha } from "@/lib/equipe/importacao.functions";
import { casarCargo, casarUnidade, interpretarLinha, lerCsv, mapearColunas, COLUNAS, type LinhaLida } from "@/lib/equipe/importacao";
import { nomeDoDocumento, TIPOS_VINCULO } from "@/lib/equipe/admissao";
import { MolduraEquipe } from "./MolduraEquipe";

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const mascaraCpf = (c: string) => `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**`;

type Previa = LinhaLida & { unidade: { id: string; nome: string } | null; cargoOk: { id: string; nome: string } | null; motivo: string | null };

export function ImportarEquipe() {
  const qc = useQueryClient();
  const [empresaPedida, setEmpresaPedida] = useState<string | null>(null);
  const ler = useServerFn(opcoesImportacao);
  const q = useQuery({ queryKey: ["equipe", "importacao", empresaPedida], queryFn: () => ler({ data: { empresaId: empresaPedida } }) });
  const d = q.data;
  const [arquivo, setArquivo] = useState<{ nome: string; linhas: string[][] } | null>(null);
  const [resultado, setResultado] = useState<ResultadoLinha[] | null>(null);

  const leitura = useMemo(() => {
    if (!arquivo || !d) return null;
    const [cab, ...corpo] = arquivo.linhas;
    const { indice, faltam } = mapearColunas(cab ?? []);
    if (faltam.length) return { faltam, previa: [] as Previa[] };
    const previa: Previa[] = corpo.map((r, i) => {
      const l = interpretarLinha(i + 2, r, indice);
      const unidade = casarUnidade(l.cnpj, d.unidades);
      const cargoOk = casarCargo(l.cargo, d.cargos);
      const motivo = l.fora
        ?? (!unidade ? "Empresa (CNPJ) sem unidade que você possa cadastrar" : null)
        ?? (!cargoOk ? `Cargo «${l.cargo}» não existe neste cliente (crie em Cargos)` : null)
        ?? (!l.tipoVinculo ? "Tipo de vínculo não reconhecido" : null);
      return { ...l, unidade, cargoOk, motivo };
    });
    return { faltam: [] as string[], previa };
  }, [arquivo, d]);
  const entram = leitura?.previa.filter((p) => !p.motivo) ?? [];
  const foraDe = leitura?.previa.filter((p) => p.motivo) ?? [];

  const importar = useServerFn(importarColaboradores);
  const m = useMutation({
    mutationFn: () => {
      const linhas: LinhaImportacao[] = entram.map((p) => ({
        linha: p.linha, unidade_id: p.unidade!.id, cargo_trabalho_id: p.cargoOk!.id, tipo_vinculo: p.tipoVinculo!,
        desde: p.desde!, matricula: p.matricula!, cpf: p.cpf, nome: p.nome, salario: p.salario, valor_hora: p.valorHora,
        carga_semanal_min: p.cargaSemanalMin,
      }));
      return importar({ data: { linhas } });
    },
    onSuccess: (r) => {
      setResultado(r);
      const ok = r.filter((x) => x.ok).length;
      toast.success(`${ok} de ${r.length} cadastrados.`);
      qc.invalidateQueries({ queryKey: ["equipe"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const nomeDe = (linha: number) => leitura?.previa.find((p) => p.linha === linha)?.nome ?? `linha ${linha}`;

  return (
    <MolduraEquipe aba="importar" clientes={d?.clientes} empresaId={d?.empresaId} onCliente={(id) => { setEmpresaPedida(id); setResultado(null); }}>
      <div className="eq-cab">
        <div>
          <span className="eq-olho">{d?.clientes.find((c) => c.id === d.empresaId)?.nome ?? "M4 Equipe"}</span>
          <h1>Importar planilha</h1>
          <p>A relação de empregados da contabilidade (CSV) entra como «colaborador já registrado», com a matrícula da folha. O que a planilha não traz (RG, PIS, endereço, conta, raça/cor, ASO) fica como pendência na ficha de cada pessoa.</p>
        </div>
      </div>
      <div className="eq-blocos">
        <section className="eq-cartao eq-form">
          <h2>1. Escolha o arquivo</h2>
          <label className="eq-anexo-botao">{arquivo ? `📎 ${arquivo.nome} — trocar` : "Escolher CSV"}
            <input type="file" accept=".csv,text/csv" onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              if (f.size > 2 * 1024 * 1024) return void toast.error("O arquivo passa de 2 MB.");
              setResultado(null);
              setArquivo({ nome: f.name, linhas: lerCsv(await f.text()) });
            }} />
          </label>
          <p className="eq-nota">Colunas usadas: {Object.keys(COLUNAS).join(", ")}. O arquivo é lido no seu navegador; nada é gravado antes de «Importar».</p>
          {leitura?.faltam.length ? <p>Faltam colunas no arquivo: <b>{leitura.faltam.join(", ")}</b>.</p> : null}
        </section>

        {leitura && !leitura.faltam.length ? (
          <section className="eq-cartao eq-form">
            <h2>2. Confira: {entram.length} entram, {foraDe.length} ficam de fora</h2>
            <div className="eq-tabela eq-tabela-rola">
              <table>
                <thead><tr><th>Linha</th><th>Nome</th><th>CPF</th><th>Unidade</th><th>Matrícula</th><th>Cargo</th><th>Vínculo</th><th>Admissão</th><th>Salário</th><th>Situação</th></tr></thead>
                <tbody>
                  {leitura.previa.map((p) => {
                    const r = resultado?.find((x) => x.linha === p.linha);
                    return (
                      <tr key={p.linha} className={p.motivo ? "eq-linha-fora" : undefined}>
                        <td>{p.linha}</td><td>{p.nome}</td><td>{p.cpf.length === 11 ? mascaraCpf(p.cpf) : "—"}</td>
                        <td>{p.unidade?.nome ?? "—"}</td><td>{p.matricula ?? "—"}</td><td>{p.cargoOk?.nome ?? p.cargo}</td>
                        <td>{TIPOS_VINCULO.find((t) => t.valor === p.tipoVinculo)?.nome ?? "—"}</td><td>{dataBr(p.desde)}</td>
                        <td>{p.salario !== null ? `${reais(p.salario)}/mês` : p.valorHora !== null ? `${reais(p.valorHora)}/hora` : "—"}</td>
                        <td>{r ? (r.ok ? `✓ ${r.situacao === "ativo" ? "ativo" : `falta ${(r.faltam ?? []).length} item(ns)`}` : `✗ ${r.erro}`) : p.motivo ? `Fica de fora: ${p.motivo}` : "Entra"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!resultado ? (
              <div className="eq-fim">
                <button type="button" className="eq-botao" disabled={!entram.length || m.isPending} onClick={() => m.mutate()}>
                  {m.isPending ? "Importando…" : `Importar ${entram.length} pessoa(s)`}
                </button>
              </div>
            ) : (
              <>
                <p><b>{resultado.filter((x) => x.ok).length}</b> cadastrados; <b>{resultado.filter((x) => !x.ok).length}</b> recusados.
                  {resultado.some((x) => !x.ok) ? " Os recusados mostram o motivo na tabela; «já tem um vínculo aberto nesta empresa» quer dizer que a pessoa já estava cadastrada." : null}</p>
                {resultado.filter((x) => x.ok && (x.faltam ?? []).length).length ? (
                  <p className="eq-nota">Pendências mais comuns: {[...new Set(resultado.flatMap((x) => x.faltam ?? []))].map(nomeDoDocumento).join(", ")}. Complete pela ficha de cada pessoa em <Link to="/equipe">Colaboradores</Link>.</p>
                ) : null}
                {resultado.filter((x) => !x.ok).map((x) => <p key={x.linha} className="eq-nota">{nomeDe(x.linha)}: {x.erro}</p>)}
              </>
            )}
          </section>
        ) : null}
      </div>
    </MolduraEquipe>
  );
}
