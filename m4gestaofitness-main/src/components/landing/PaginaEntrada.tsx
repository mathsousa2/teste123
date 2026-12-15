import { Link } from "@tanstack/react-router";
import { useRef, type CSSProperties } from "react";
import { M_PATH, PontosM4, QUATRO_PATH } from "@/components/marca/MarcaM4";
import { FaleComM4 } from "./FaleComM4";
import { NossasAcademias } from "./NossasAcademias";
import { SistemaModular } from "./SistemaModular";
import { useAbertura } from "./useAbertura";
import { useAnimacaoAoRolar } from "./useAnimacaoAoRolar";
import "./landing.css";

// Página principal: APRESENTA a M4. Não é porta de módulo — a única entrada é
// o «Entrar» do topo, que leva ao login do M4 (/auth). Pedido do Gustavo, 11/11.
// Abertura e «Sistema modular»: proposta aprovada por ele em 07/12/2026 (kit
// final da marca); saíram a fita e o aviso «site em desenvolvimento».
// Textos: apresentação de branding — perguntar antes de mudar.

// Canal oficial que o Gustavo mostrou em 11/11 (perfil @m4gestaofitness).
const INSTAGRAM = "https://www.instagram.com/m4gestaofitness/";
// Grupo do Google Workspace criado em 11/11 (dono: gustavo@; aceita e-mail de fora).
const EMAIL_CONTATO = "contato@m4gestaofitness.com.br";

// «Fale com a M4»: os assuntos estão em FaleComM4.tsx (3 cartões, 11/11).

const FRASE_FECHO = "Todos os setores numa base só. Dados cruzados viram decisão.";

/** Atraso da entrada ao abrir, em segundos — lido pelo CSS como --d. */
function atraso(s: number): CSSProperties {
  return { ["--d" as string]: `${s}s` };
}

export function PaginaEntrada() {
  const ano = new Date().getFullYear();
  const raiz = useRef<HTMLDivElement>(null);
  useAbertura(raiz);
  useAnimacaoAoRolar(raiz);

  return (
    <div className="m4l m4-marca" ref={raiz}>
      {/* Abertura. Quando a tela de carregamento sai (useAbertura → .abriu),
          a cena toca em CSS (landing.css): o bloco névoa entra pela direita,
          título e lema sobem linha a linha, o M sobe e o 4 desce pela própria
          diagonal. */}
      <header className="m4l-topo">
        <div className="m4l-barra" data-a="surge" style={atraso(0.3)}>
          <Link to="/" className="m4l-assinatura" aria-label="M4 Gestão Fitness, início">
            <img src="/marca/m4-gestao-fitness-marinho.svg" alt="" width={230} height={30} />
          </Link>
          <nav className="m4l-nav" aria-label="Principal">
            <span className="m4l-nav-links">
              <a href="#sistema">O sistema</a>
              <a href="#nossas-academias">Nossas academias</a>
              <a href="#contato">Contato</a>
            </span>
            <Link to="/auth" className="m4l-botao">
              Entrar
            </Link>
          </nav>
        </div>

        <div className="m4l-abre">
          {/* título e lema são um bloco só, centrados no mesmo eixo; cada linha
              sobe de dentro da própria janela (.m4l-linha) */}
          <div className="m4l-titulo">
            <h1>
              <span className="m4l-linha">
                <span data-a="linha" style={atraso(0.15)}>
                  Gestão que
                </span>
              </span>{" "}
              <span className="m4l-linha">
                <span data-a="linha" style={atraso(0.25)}>
                  aprende.
                </span>
              </span>
            </h1>
            <p className="m4l-lema">
              <span className="m4l-linha">
                <span data-a="linha" style={atraso(0.4)}>
                  Inovação na gestão,
                </span>
              </span>{" "}
              <span className="m4l-linha">
                <span data-a="linha" style={atraso(0.48)}>
                  solução para o fitness.
                </span>
              </span>
            </p>
          </div>
          <p className="m4l-texto" data-a="sobe" style={atraso(0.65)}>
            A M4 nasce de anos operando academias por dentro. O que essa experiência ensinou já
            virou processo, e o processo virou sistema: gestão feita por quem conhece o fitness na
            prática.
          </p>
          <div className="m4l-acoes" data-a="sobe" style={atraso(0.75)}>
            <a href="#nossas-academias" className="m4l-botao">
              Nossas academias
            </a>
            <a href="#contato" className="m4l-botao m4l-botao--fino">
              Fale com a M4
            </a>
          </div>
        </div>

        <div className="m4l-palco" data-a="cortina">
          {/* O símbolo inteiro, centrado no bloco: mesma geometria de MarcaM4
              (136,5 × 114,1), ampliada 3,565× numa caixa 660 × 900. */}
          <svg
            viewBox="0 0 660 900"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Símbolo da M4"
          >
            <g transform="translate(86.7 246.6) scale(3.565) translate(-135.2 -75.5)">
              <path className="m4l-m" data-a="m" style={atraso(0.45)} d={M_PATH} />
              <path className="m4l-quatro" data-a="quatro" style={atraso(0.7)} d={QUATRO_PATH} />
            </g>
          </svg>
        </div>
      </header>

      <main>
        <SistemaModular />

        <section
          className="m4l-secao m4l-academias"
          id="nossas-academias"
          aria-labelledby="m4l-academias"
        >
          <div className="m4l-miolo">
            <div className="m4l-cabeca">
              <h2 id="m4l-academias">Nossas academias</h2>
              <p>
                As unidades que a M4 opera hoje. Gestão M4 por trás, a marca que você conhece na
                frente.
              </p>
            </div>
            <NossasAcademias />
          </div>
        </section>

        <section className="m4l-secao m4l-contato" id="contato" aria-labelledby="m4l-contato">
          <div className="m4l-miolo">
            <div className="m4l-cabeca">
              <h2 id="m4l-contato">Fale com a M4</h2>
              <p>
                Para trabalhar com a gente, fornecer para as academias ou qualquer outra conversa.
                Abra o assunto para ver os detalhes.
              </p>
            </div>
            <FaleComM4 email={EMAIL_CONTATO} />
            <p className="m4l-canais">
              <span>
                E-mail: <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>
              </span>
              <span>
                Instagram:{" "}
                <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
                  @m4gestaofitness
                </a>
              </span>
            </p>
          </div>
        </section>

        <section className="m4l-fecho" aria-labelledby="m4l-fecho">
          <div className="m4l-miolo">
            {/* Fecho = o valor central: dados de todos os setores numa base só,
                cruzados (Gustavo, 11/11). */}
            <div>
              <h2 id="m4l-fecho">
                {/* uma palavra por <span>: a animação ao rolar as revela em sequência */}
                {FRASE_FECHO.split(" ").map((p, i, todas) => (
                  <span key={i}>
                    <span className="m4l-palavra">{p}</span>
                    {i < todas.length - 1 ? " " : null}
                  </span>
                ))}
              </h2>
              <p className="m4l-fecho-apoio">
                Mais métricas, projeções mais firmes e segurança para continuar crescendo.
              </p>
            </div>
            <PontosM4 className="m4l-pontos" />
          </div>
        </section>
      </main>

      <footer className="m4l-rodape">
        <div className="m4l-miolo">
          {/* CNPJ do comprovante da Receita (11/11). Só razão social e número:
              o endereço do cartão é residencial e o e-mail/telefone são pessoais. */}
          <span>
            © {ano} M4 Gestão Fitness Ltda. ·{" "}
            <span className="m4l-inteiro">CNPJ 69.806.065/0001-25</span>
          </span>
          <span>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>{" "}
            · Gestão que aprende.
          </span>
        </div>
      </footer>
    </div>
  );
}
