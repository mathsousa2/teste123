/**
 * M4 Equipe › ficha do colaborador (D-97): o contrato de trabalho no Acordo conferido com a ficha, e o
 * salário e a jornada com histórico. A diferença sai em âmbar (pede decisão), como nos Apontamentos (Figma
 * 110:14167); «ainda não lido» é espera, sem cor. Nada se sobrescreve: alteração é linha nova; a correção
 * do valor da admissão guarda o valor anterior.
 */
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import type { Colaborador, ContratoTrabalho } from "@/lib/equipe/colaborador.functions";
import { registrarJornada, registrarRemuneracao } from "@/lib/equipe/trabalho.functions";
import { etapasDoContrato, horasDaCarga, MOTIVOS_ALTERACAO, nomeDoMotivo, reais, resumoDoContrato, ROTULO_ESTADO, valorParaTela, type MotivoAlteracao } from "@/lib/equipe/trabalho";
import { ESCALAS } from "@/lib/equipe/admissao";
import "./trabalho.css";

const dataBr = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : null);
const numero = (s: string) => {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : NaN;
};

const ONDE_CORRIGIR: Record<string, string> = {
  salario: "Se a ficha está errada, use «Corrigir o salário da admissão» em Salário e jornada, logo abaixo.",
  valor_bolsa: "Se a ficha está errada, use «Corrigir o salário da admissão» em Salário e jornada, logo abaixo.",
  carga_horaria_semanal: "Se a ficha está errada, use «Corrigir a jornada da admissão» em Salário e jornada, logo abaixo.",
  pis: "Se a ficha está errada, corrija o PIS em Documentos e salve.",
  pessoa_nome: "Se o nome da ficha está errado, ele se corrige no cadastro da pessoa (fale com quem administra o cliente).",
};

export function CartaoContrato({ d }: { d: Colaborador }) {
  const c: ContratoTrabalho | null = d.contrato;
  if (!c) {
    return (
      <section className="eq-cartao eq-form tr-cartao">
        <h2>Contrato de trabalho</h2>
        <p className="eq-nota">Este vínculo não abre contrato de trabalho no Acordo (PJ, autônomo, sócio), ou a unidade ainda não tem código no Acordo.</p>
      </section>
    );
  }
  const resumo = resumoDoContrato(c);
  const etapas = etapasDoContrato(c);
  const lidas = c.linhas.filter((l) => l.estado !== "nao_lido");
  const diverge = c.linhas.filter((l) => l.estado === "diverge");
  return (
    <section className="eq-cartao eq-form tr-cartao" aria-labelledby="tr-contrato">
      <div className="tr-cab">
        <h2 id="tr-contrato">Contrato de trabalho</h2>
        <span className={`tr-selo tr-selo--${resumo.tom}`}>{resumo.texto}</span>
      </div>
      <ol className="tr-etapas" aria-label="Andamento do contrato">
        {etapas.map((e) => (
          <li key={e.nome} className={`tr-etapa tr-etapa--${e.estado}`} aria-current={e.estado === "agora" ? "step" : undefined}>
            <span className="tr-barra" aria-hidden="true" />
            <span>{e.nome}</span>
            {e.quando ? <small>{dataBr(e.quando)}</small> : null}
          </li>
        ))}
      </ol>

      {lidas.length ? (
        <div className="tr-tabela" role="table" aria-label="O contrato e a ficha, campo a campo">
          <div className="tr-linha tr-linha--cab" role="row">
            <span role="columnheader">Campo</span><span role="columnheader">O contrato diz</span><span role="columnheader">A ficha diz</span><span role="columnheader">Resultado</span>
          </div>
          {c.linhas.map((l) => (
            <div key={l.campo} className={`tr-linha tr-linha--${l.estado}`} role="row">
              <span role="cell" className="tr-campo">{l.rotulo}</span>
              <span role="cell" data-rotulo="Contrato">{valorParaTela(l, l.lido, "lido") ?? <i>{l.estado === "nao_lido" ? "ainda não lido" : "não está no contrato"}</i>}</span>
              <span role="cell" data-rotulo="Ficha">{valorParaTela(l, l.esperado, "esperado") ?? <i>não preenchido</i>}</span>
              <span role="cell" className="tr-estado">{ROTULO_ESTADO[l.estado]}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="eq-nota">
          {c.documentos ? "O contrato assinado está anexado e aguarda a leitura; a comparação com esta ficha aparece aqui quando ela terminar."
            : "Quando o contrato assinado for anexado no Acordo, o M4 lê o PDF e compara com esta ficha, campo a campo."}
        </p>
      )}

      {diverge.map((l) => (
        <div key={l.campo} className="tr-aviso" role="status">
          <b>{l.rotulo}: o contrato diz {valorParaTela(l, l.lido, "lido")} e a ficha diz {valorParaTela(l, l.esperado, "esperado")}.</b>
          <p>{ONDE_CORRIGIR[l.campo] ?? "Se a ficha está errada, corrija-a — o aviso some sozinho."} Se o contrato está errado, anexe um aditivo no Acordo. Este ponto também está na aba Apontamentos do Acordo.</p>
        </div>
      ))}

      <div className="tr-acoes">
        <Link to="/acordo/contratos/$contratoId" params={{ contratoId: c.id }} className="eq-botao eq-botao--leve">
          {c.documentos ? "Abrir no Acordo" : "Anexar o contrato assinado no Acordo"}
        </Link>
      </div>
    </section>
  );
}

type Modo = "nada" | "salario" | "jornada";

export function BlocoSalarioJornada({ d }: { d: Colaborador }) {
  const qc = useQueryClient();
  const ed = d.podeEditar && d.situacao !== "desligado";
  const porHora = d.remuneracoes.length ? d.remuneracoes[d.remuneracoes.length - 1].valorHora != null && d.remuneracoes[d.remuneracoes.length - 1].salario == null : false;
  const [modo, setModo] = useState<Modo>("nada");
  const [corrigir, setCorrigir] = useState(false);
  const [f, setF] = useState({ desde: "", valor: "", motivo: "" as MotivoAlteracao | "", obs: "", escala: "", carga: "", intervalo: "" });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const abrir = (m: Modo, corr: boolean) => { setModo(m); setCorrigir(corr); setF({ desde: "", valor: "", motivo: "", obs: "", escala: "", carga: "", intervalo: "" }); };

  const sal = useServerFn(registrarRemuneracao);
  const jor = useServerFn(registrarJornada);
  const m = useMutation({
    mutationFn: async () => {
      if (modo === "salario") {
        const v = numero(f.valor);
        if (v == null || Number.isNaN(v)) throw new Error("Informe o valor em reais.");
        return sal({ data: {
          vinculoId: d.vinculoId, corrigirAdmissao: corrigir, desde: corrigir ? null : f.desde || null,
          salario: porHora ? null : v, valorHora: porHora ? v : null,
          motivo: corrigir ? null : (f.motivo || null) as MotivoAlteracao | null, observacao: f.obs.trim() || null,
        } });
      }
      const horas = numero(f.carga);
      const intervalo = numero(f.intervalo);
      if (Number.isNaN(horas) || Number.isNaN(intervalo)) throw new Error("Carga e intervalo são números.");
      return jor({ data: {
        vinculoId: d.vinculoId, corrigirAdmissao: corrigir, desde: corrigir ? null : f.desde || null,
        cargaSemanalMin: horas == null ? null : Math.round(horas * 60), escala: (f.escala || null) as "5x2" | null,
        intervaloMin: intervalo == null ? null : Math.round(intervalo),
      } });
    },
    onSuccess: () => {
      toast.success(modo === "salario" ? "Salário registrado." : "Jornada registrada.");
      setModo("nada");
      void qc.invalidateQueries({ queryKey: ["equipe"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="eq-cartao eq-form tr-cartao" aria-labelledby="tr-salario">
      <h2 id="tr-salario">Salário e jornada</h2>

      <div className="tr-hist" role="table" aria-label="Histórico de salário">
        <div className="tr-hist-linha tr-linha--cab" role="row"><span role="columnheader">Desde</span><span role="columnheader">Salário</span><span role="columnheader">Motivo</span></div>
        {d.remuneracoes.length ? d.remuneracoes.map((r) => (
          <div key={r.id} className="tr-hist-linha" role="row">
            <span role="cell" className="tr-num">{dataBr(r.desde)}</span>
            <span role="cell" className="tr-num">{r.salario != null ? `${reais(r.salario)} por mês` : `${reais(r.valorHora)} por hora`}</span>
            <span role="cell">{nomeDoMotivo(r.motivo)}{r.observacao ? <small>{r.observacao}</small> : null}</span>
          </div>
        )) : <p className="eq-nota">Nenhum salário registrado ainda.</p>}
      </div>

      <div className="tr-hist" role="table" aria-label="Histórico de jornada">
        <div className="tr-hist-linha tr-linha--cab" role="row"><span role="columnheader">Desde</span><span role="columnheader">Jornada</span><span role="columnheader">Intervalo</span></div>
        {d.jornadas.length ? d.jornadas.map((j) => (
          <div key={j.id} className="tr-hist-linha" role="row">
            <span role="cell" className="tr-num">{dataBr(j.desde)}</span>
            <span role="cell">{[ESCALAS.find((e) => e.valor === j.escala)?.nome, horasDaCarga(j.cargaSemanalMin)].filter(Boolean).join(" · ") || "não informada"}</span>
            <span role="cell" className="tr-num">{j.intervaloMin != null ? `${j.intervaloMin} min` : "não informado"}</span>
          </div>
        )) : <p className="eq-nota">Nenhuma jornada registrada ainda.</p>}
      </div>

      {ed && modo === "nada" ? (
        <div className="tr-acoes">
          <button type="button" className="eq-botao eq-botao--leve" onClick={() => abrir("salario", false)}>Alterar o salário</button>
          <button type="button" className="eq-botao eq-botao--leve" onClick={() => abrir("jornada", false)}>Alterar a jornada</button>
          <button type="button" className="eq-acao" onClick={() => abrir("salario", true)}>Corrigir o salário da admissão</button>
          <button type="button" className="eq-acao" onClick={() => abrir("jornada", true)}>Corrigir a jornada da admissão</button>
        </div>
      ) : null}

      {ed && modo !== "nada" ? (
        <form className="tr-form" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <h3>{corrigir ? (modo === "salario" ? "Corrigir o salário da admissão" : "Corrigir a jornada da admissão") : (modo === "salario" ? "Alterar o salário" : "Alterar a jornada")}</h3>
          <p className="eq-nota">{corrigir
            ? "Para quando a ficha foi preenchida errada. O valor anterior fica guardado na observação, com a data e quem corrigiu."
            : "Entra como uma linha nova, a partir da data que você informar. A anterior continua no histórico."}</p>
          <div className="eq-grade">
            {!corrigir ? <label className="eq-campo">A partir de<input type="date" required value={f.desde} onChange={(e) => set("desde", e.target.value)} /></label> : null}
            {modo === "salario" ? (
              <>
                <label className="eq-campo">{porHora ? "Valor da hora (R$)" : "Salário do mês (R$)"}<input inputMode="decimal" required value={f.valor} onChange={(e) => set("valor", e.target.value)} placeholder="0,00" /></label>
                {!corrigir ? (
                  <label className="eq-campo">Motivo
                    <select required value={f.motivo} onChange={(e) => set("motivo", e.target.value)}>
                      <option value="">Escolha…</option>
                      {MOTIVOS_ALTERACAO.map((x) => <option key={x.valor} value={x.valor}>{x.nome}</option>)}
                    </select>
                  </label>
                ) : null}
                <label className="eq-campo">Observação (opcional)<input value={f.obs} onChange={(e) => set("obs", e.target.value)} maxLength={500} /></label>
              </>
            ) : (
              <>
                <label className="eq-campo">Escala
                  <select value={f.escala} onChange={(e) => set("escala", e.target.value)}>
                    <option value="">Escolha…</option>
                    {ESCALAS.map((x) => <option key={x.valor} value={x.valor}>{x.nome}</option>)}
                  </select>
                </label>
                <label className="eq-campo">Horas por semana<input inputMode="decimal" value={f.carga} onChange={(e) => set("carga", e.target.value)} placeholder="44" /></label>
                <label className="eq-campo">Intervalo (minutos)<input inputMode="numeric" value={f.intervalo} onChange={(e) => set("intervalo", e.target.value)} placeholder="60" /></label>
              </>
            )}
          </div>
          <div className="tr-acoes">
            <button type="submit" className="eq-botao eq-botao--leve" disabled={m.isPending}>{m.isPending ? "Registrando…" : "Registrar"}</button>
            <button type="button" className="eq-acao" onClick={() => setModo("nada")}>Cancelar</button>
          </div>
        </form>
      ) : null}
      {!ed ? <p className="eq-nota">Alterar salário e jornada é de quem admite nesta unidade ou administra o cliente.</p> : null}
    </section>
  );
}
