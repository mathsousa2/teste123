/** «Ficha para o contador» (D-86): página para imprimir ou salvar em PDF; o menu some na impressão. */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { fichaParaContador } from "@/lib/equipe/ficha.functions";
import { faltandoNaFicha, montarFicha } from "@/lib/equipe/ficha";
import "./equipe.css";

export function FichaContador({ vinculoId }: { vinculoId: string }) {
  const ler = useServerFn(fichaParaContador);
  const q = useQuery({ queryKey: ["equipe", "ficha", vinculoId], queryFn: () => ler({ data: { vinculoId } }) });
  if (q.isLoading) return <div className="fc-pagina"><p>Carregando a ficha…</p></div>;
  if (q.error || !q.data) return <div className="fc-pagina"><p className="eq-aviso">{q.error instanceof Error ? q.error.message : "Não consegui abrir a ficha."}</p></div>;
  const secoes = montarFicha(q.data);
  const faltam = faltandoNaFicha(secoes);
  return (
    <div className="fc-pagina">
      <div className="fc-barra fc-nao-imprime">
        <Link to="/equipe" className="eq-acao">← Colaboradores</Link>
        <button type="button" className="eq-botao" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
      </div>
      <header className="fc-cab">
        <div>
          <p className="fc-sobre">M4 Equipe · ficha para o contador · admissão no eSocial</p>
          <h1>{q.data.nome ?? "Colaborador"}</h1>
        </div>
        <p className="fc-data">Gerada em {new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
      </header>
      {faltam.length ? <p className="eq-aviso fc-falta">Falta para o eSocial: {faltam.join(", ")}.</p> : null}
      {secoes.map((s) => (
        <section key={s.titulo} className="fc-secao">
          <h2>{s.titulo}</h2>
          <dl>{s.linhas.map(([r, x], i) => <div key={r + i}><dt>{r}</dt><dd>{x}</dd></div>)}</dl>
        </section>
      ))}
      <p className="fc-rodape">A matrícula acima é o código da folha e a matrícula do eSocial (um número por pessoa em cada empresa). Use este mesmo número no envio.</p>
    </div>
  );
}
