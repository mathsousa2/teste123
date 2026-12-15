import { Check, Clock, MapPin } from "lucide-react";
import { MARCAS, linkMapa } from "@/lib/m4/academias";

/**
 * «Em qual unidade?» do Trabalhe conosco (12/11/2026, opção B do mockup
 * tela-teste-unidades-cv): cada unidade é uma linha de marcar com foto,
 * endereço e horário — quem se candidata escolhe por onde fica e quando abre.
 * A lista vem do banco (public.units); a ficha, de academias.ts pelo mesmo id.
 * Unidade sem ficha aparece só com o nome. Estilos em trabalhe.css (.cv-unid).
 */
export function EscolhaUnidades({
  unidades,
  marcadas,
  alterna,
}: {
  unidades: { id: string; nome: string }[];
  marcadas: string[];
  alterna: (id: string) => void;
}) {
  return (
    <ul className="cv-unids">
      {unidades.map((u) => {
        const marca = MARCAS.find((m) => m.unidades.some((x) => x.id === u.id));
        const f = marca?.unidades.find((x) => x.id === u.id);
        const marcada = marcadas.includes(u.id);
        return (
          <li key={u.id} className={`cv-unid${f ? "" : " cv-unid--sem-ficha"}`}>
            <button type="button" aria-pressed={marcada} onClick={() => alterna(u.id)}>
              {f && <img src={f.foto} alt="" loading="lazy" />}
              <span className="cv-unid-texto">
                <strong>
                  {u.nome}
                  {f?.vinteQuatroHoras && <span className="cv-unid-24">24H</span>}
                </strong>
                {f && (
                  <span className="cv-unid-info">
                    <span>
                      <MapPin size={14} aria-hidden="true" />
                      {f.rua} · {f.bairro.split(" · ")[0]}
                    </span>
                    <span>
                      <Clock size={14} aria-hidden="true" />
                      {f.vinteQuatroHoras ? "Aberta 24 horas, todos os dias" : f.horario}
                    </span>
                  </span>
                )}
              </span>
              <span className="cv-unid-caixa" aria-hidden="true">
                {marcada && <Check size={16} />}
              </span>
            </button>
            {/* fora do botão (link dentro de botão não é permitido); fica
                visualmente sob o texto */}
            {f && marca && (
              <a
                className="cv-unid-mapa"
                href={linkMapa(marca, f)}
                target="_blank"
                rel="noreferrer"
              >
                Como chegar
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
