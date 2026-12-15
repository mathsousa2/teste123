import { Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { redesPublicasDasUnidades } from "@/lib/m4/unidades.functions";
import {
  BriefcaseBusiness,
  ChevronDown,
  Clock,
  ExternalLink,
  Eye,
  Instagram,
  MapPin,
  Navigation,
  X,
} from "lucide-react";
import "@fontsource/teko/600.css";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import {
  MARCAS,
  chaveMapas,
  linkMapa,
  linkWaze,
  urlFachada,
  urlMapaEmbutido,
  type Marca,
  type Unidade,
} from "@/lib/m4/academias";
import "./academias.css";

/**
 * «Nossas academias» — mockup C aprovado em 11/11/2026: página da M4 com UM
 * bloco por marca (o da Gaviões em preto + gavião vermelho, do manual de identidade de 12/11/2026) e a
 * assinatura «gestão M4» ao lado do logo. Dados e fontes: src/lib/m4/academias.ts.
 * «Como chegar» (23/11/2026, mockup 3 aprovado): abre embaixo do cartão o mapa do Google com o pino na
 * unidade, «Ver a fachada» (Street View navegável), Google Maps e Waze. O Google só é chamado quando a
 * pessoa toca em «Como chegar». Sem a chave do navegador, o botão volta a ser o link das rotas.
 */
export function NossasAcademias() {
  // celular (sem hover): tocar no cartão liga o efeito; tocar de novo desliga.
  // Toque em link (Como chegar, Instagram, Trabalhe aqui) segue o link.
  const [ativo, setAtivo] = useState<string | null>(null);
  // As redes vêm da ficha da unidade (Configurações › Unidades, 0307): mudou lá, muda aqui. Sem resposta, fica o
  // @ fixo de academias.ts.
  const lerRedes = useServerFn(redesPublicasDasUnidades);
  const redes = useQuery({ queryKey: ["site", "redes-das-unidades"], queryFn: () => lerRedes(), staleTime: 5 * 60_000 });
  const instagramDe = (u: { slug: string; instagram: string }) => redes.data?.[u.slug]?.instagram ?? u.instagram;
  const [chave] = useState(chaveMapas);
  // a unidade com o «Como chegar» aberto e se a fachada está à vista
  const [chegar, setChegar] = useState<string | null>(null);
  const [fachada, setFachada] = useState(false);
  const alternarChegar = (id: string) => {
    setFachada(false);
    setChegar((c) => (c === id ? null : id));
  };
  return (
    <div className="na">
      {MARCAS.map((marca) => (
        <div key={marca.id} style={{ ["--marca" as string]: marca.cor }}>
          <section className="na-marca" aria-label={marca.nome}>
            <div
              className="na-gaviao"
              aria-hidden="true"
              style={{
                WebkitMaskImage: `url(${marca.simbolo})`,
                maskImage: `url(${marca.simbolo})`,
              }}
            />
            <div className="na-par">
              <img src={marca.logo} alt={marca.nome} width={160} height={92} />
              <span className="na-divisa" aria-hidden="true" />
              <div className="na-gestao">
                <span>gestão</span>
                <div>
                  <SimboloM4 m="#F7F4F0" quatro="var(--verde)" titulo="" />
                  <strong>M4 Gestão Fitness</strong>
                </div>
              </div>
            </div>
            <p className="na-marca-txt">{marca.resumo}</p>
          </section>

          <ul className="na-grade">
            {marca.unidades.map((u) => (
              <Fragment key={u.id}>
                <li
                  className={`na-card${ativo === u.id ? " ativo" : ""}`}
                  onClick={(e) => {
                    if ((e.target as Element).closest("a, button")) return;
                    if (window.matchMedia("(hover: hover)").matches) return;
                    setAtivo((a) => (a === u.id ? null : u.id));
                  }}
                >
                  <div className="na-foto">
                    <img
                      src={u.foto}
                      alt={`Fachada da unidade ${u.nome}`}
                      loading="lazy"
                      width={800}
                      height={600}
                    />
                    {u.vinteQuatroHoras && <span className="na-24">24H</span>}
                    {u.fotoNota && <span className="na-nota">{u.fotoNota}</span>}
                    <h3 className="na-placa">{u.nome}</h3>
                  </div>
                  <div className="na-corpo">
                    <p className="na-end">
                      <MapPin size={18} aria-hidden="true" />
                      <span>
                        {u.rua}
                        <br />
                        {u.bairro} · <span className="na-cep">{u.cep}</span>
                      </span>
                    </p>
                    <p className="na-end">
                      <Clock size={18} aria-hidden="true" />
                      <span>{u.horario}</span>
                    </p>
                    <div className="na-acoes">
                      {chave ? (
                        <button
                          type="button"
                          className={`na-ir${chegar === u.id ? " aberto" : ""}`}
                          aria-expanded={chegar === u.id}
                          aria-controls={`chegar-${u.id}`}
                          onClick={() => alternarChegar(u.id)}
                        >
                          <Navigation size={16} aria-hidden="true" /> Como chegar
                          <ChevronDown size={16} aria-hidden="true" className="na-seta" />
                        </button>
                      ) : (
                        <a
                          className="na-ir"
                          href={linkMapa(marca, u)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Navigation size={16} aria-hidden="true" /> Como chegar
                        </a>
                      )}
                      <a
                        className="na-sec"
                        href={`https://www.instagram.com/${instagramDe(u)}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Instagram da unidade ${u.nome}`}
                      >
                        <Instagram size={16} aria-hidden="true" /> Instagram
                      </a>
                      <Link
                        className="na-sec"
                        to="/trabalhe-conosco"
                        search={{ unidade: u.id }}
                        aria-label={`Trabalhe na unidade ${u.nome}`}
                      >
                        <BriefcaseBusiness size={16} aria-hidden="true" /> Trabalhe aqui
                      </Link>
                    </div>
                  </div>
                </li>
                {chave && chegar === u.id && (
                  <ComoChegar
                    marca={marca}
                    u={u}
                    chave={chave}
                    fachada={fachada}
                    verFachada={setFachada}
                    fechar={() => setChegar(null)}
                  />
                )}
              </Fragment>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** O painel «Como chegar»: ocupa a linha inteira da grade logo abaixo dos cartões (no celular, logo
 *  abaixo do cartão da unidade). Mapa e fachada são do Google, ao vivo, com a atribuição deles. */
function ComoChegar({
  marca,
  u,
  chave,
  fachada,
  verFachada,
  fechar,
}: {
  marca: Marca;
  u: Unidade;
  chave: string;
  fachada: boolean;
  verFachada: (v: boolean) => void;
  fechar: () => void;
}) {
  const sv = urlFachada(u, chave);
  return (
    <li id={`chegar-${u.id}`} className={`na-chegar${fachada && sv ? " com-fachada" : ""}`}>
      <div className="na-chegar-topo">
        <div>
          <span className="na-chegar-rotulo">Como chegar</span>
          <h4>{u.perfilMaps.replace(" - ", " · ")}</h4>
          <p>
            {u.rua} · {u.bairro} · {u.cep}
          </p>
        </div>
        <div className="na-acoes">
          {sv && (
            <button
              type="button"
              className={fachada ? "na-ir" : "na-sec"}
              aria-pressed={fachada}
              onClick={() => verFachada(!fachada)}
            >
              <Eye size={16} aria-hidden="true" /> {fachada ? "Ver o mapa" : "Ver a fachada"}
            </button>
          )}
          <a className="na-sec" href={linkMapa(marca, u)} target="_blank" rel="noopener noreferrer">
            Abrir no Google Maps <ExternalLink size={14} aria-hidden="true" />
          </a>
          <a className="na-sec" href={linkWaze(u)} target="_blank" rel="noopener noreferrer">
            Abrir no Waze <ExternalLink size={14} aria-hidden="true" />
          </a>
          <button
            type="button"
            className="na-fechar"
            onClick={fechar}
            aria-label="Fechar o Como chegar"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="na-chegar-vistas">
        <iframe
          className="na-mapa"
          title={`Mapa da unidade ${u.nome}`}
          src={urlMapaEmbutido(u, chave)}
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {fachada && sv && (
          <div className="na-sv-caixa">
            <iframe
              className="na-sv"
              title={`Fachada da unidade ${u.nome} no Street View`}
              src={sv}
              loading="lazy"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            {u.fachada?.antesDaReforma && (
              <p className="na-sv-antiga" role="note">
                A foto do Google é de antes da reforma. A fachada de hoje é a da foto da unidade.
              </p>
            )}
          </div>
        )}
      </div>
      <p className="na-chegar-aviso">
        Mapa e fotos da rua são do Google e podem estar desatualizados: a fachada pode ser de antes
        da academia abrir. Na dúvida, vale o endereço.
      </p>
    </li>
  );
}
