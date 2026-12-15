import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import "./fale.css";

/**
 * Os assuntos do «Fale com a M4» (mockup aprovado em 11/11/2026): cartão
 * compacto que estica com animação ao passar o mouse (ou ao tocar, no celular)
 * e mostra os detalhes. Prestador de serviço é uma porta do «Trabalhe
 * conosco»; fornecedor é «Seja um fornecedor», à parte.
 */
type Assunto = {
  id: string;
  titulo: string;
  resumo: string;
  portas?: { nome: string; texto: string }[];
  extra?: string;
  botao: { rotulo: string; para: "/trabalhe-conosco" } | { rotulo: string; href: string };
};

export function FaleComM4({ email }: { email: string }) {
  const [aberto, setAberto] = useState<string | null>(null);
  const assuntos: Assunto[] = [
    {
      id: "trabalhe-conosco",
      titulo: "Trabalhe conosco",
      resumo: "Vagas nas academias, na equipe M4 ou como prestador de serviço.",
      portas: [
        { nome: "Numa das nossas academias", texto: "vaga de uma unidade específica." },
        { nome: "Na equipe M4", texto: "atende todas as unidades ou mais de uma." },
        {
          nome: "Prestador de serviço",
          texto: "manutenção, obras, marketing e serviços técnicos para as unidades.",
        },
      ],
      botao: { rotulo: "Quero fazer parte", para: "/trabalhe-conosco" },
    },
    {
      id: "fornecedor",
      titulo: "Seja um fornecedor",
      resumo: "Equipamentos, materiais e insumos para as academias.",
      extra:
        "Apresente sua empresa: o que você fornece, para quais unidades e quem é o contato comercial. O canal próprio está sendo montado; por enquanto, escreva para o e-mail abaixo.",
      botao: { rotulo: "Escrever para a M4", href: `mailto:${email}?subject=Fornecedor` },
    },
    {
      id: "outros-assuntos",
      titulo: "Outros assuntos",
      resumo: "Parcerias, imprensa ou qualquer outra conversa com a M4.",
      extra: "Fale direto com a gente pelo e-mail ou pelo Instagram @m4gestaofitness.",
      botao: { rotulo: "Escrever para a M4", href: `mailto:${email}` },
    },
  ];

  return (
    <ul className="fm-lista">
      {assuntos.map((c) => {
        const estaAberto = aberto === c.id;
        return (
          <li key={c.id} id={c.id} className={`fm-card${estaAberto ? " aberto" : ""}`}>
            <button
              type="button"
              aria-expanded={estaAberto}
              aria-controls={`${c.id}-detalhe`}
              onClick={() => setAberto(estaAberto ? null : c.id)}
            >
              <h3>{c.titulo}</h3>
              <p className="fm-resumo">{c.resumo}</p>
              <span className="fm-mais">
                Ver detalhes <ChevronDown size={16} aria-hidden="true" />
              </span>
            </button>
            <div className="fm-gaveta" id={`${c.id}-detalhe`}>
              <div>
                <div className="fm-gaveta-miolo">
                  {c.portas && (
                    <dl className="fm-portas">
                      {c.portas.map((pt) => (
                        <div key={pt.nome}>
                          <dt>{pt.nome}</dt>
                          <dd>{pt.texto}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {c.extra && <p className="fm-extra">{c.extra}</p>}
                  {"para" in c.botao ? (
                    <Link to={c.botao.para} className="m4l-botao">
                      {c.botao.rotulo}
                    </Link>
                  ) : (
                    <a href={c.botao.href} className="m4l-botao">
                      {c.botao.rotulo}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
