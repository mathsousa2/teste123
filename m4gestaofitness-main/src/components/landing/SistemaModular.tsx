import type { CSSProperties } from "react";
import { MODULES, type ModuleDef } from "@/lib/modules/registry";
import "./sistema.css";

// «Um sistema modular e interconectado» — proposta aprovada pelo Gustavo em
// 07/12/2026 (mockup no canvas de design). Os setores encaixam por cima na
// placa da M4; as IAs, uma por setor, encaixam por baixo na placa de Antares:
// os módulos formam a M4, as IAs formam Antares.
// Setor, símbolo, IA e cor de cada módulo vêm do registry (submarca) — não
// duplicar aqui. A home mostra só o SETOR, nunca o nome do produto (11/11).

type Peca = {
  chave: string;
  setor: string;
  simbolo: string;
  cor: string;
  ia: string;
  iaSimbolo: string;
  iaCor: string;
};

function area(m: ModuleDef) {
  const s = m.subtitle.toLocaleLowerCase("pt-BR");
  return s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1);
}

function doModulo(m: ModuleDef): Peca {
  return {
    chave: m.key,
    setor: area(m),
    simbolo: m.submarca.simbolo,
    cor: m.submarca.corSimbolo,
    ia: m.submarca.ia,
    iaSimbolo: m.submarca.iaSimbolo,
    iaCor: m.submarca.iaCor,
  };
}

// Setor que a home apresenta e que AINDA NÃO é módulo no registry. Símbolo, IA
// e cores são os do kit de marca (Alcance / Sagita) — nada inventado. Quando
// virar módulo, sai daqui e entra pelo registry.
const SETOR_SEM_MODULO: Peca = {
  chave: "alcance",
  setor: "Comercial e Marketing",
  simbolo: "/marca/modulos/alcance.svg",
  cor: "#79AA2B",
  ia: "Sagita",
  iaSimbolo: "/marca/ias/sagita.svg",
  iaCor: "#59831F",
};

const IDEIAS = [
  {
    titulo: "Cada setor no seu módulo",
    texto:
      "Quem cuida do financeiro, da manutenção ou das pessoas trabalha com o que é do seu setor.",
  },
  {
    titulo: "Tudo conectado",
    texto: "A informação é lançada uma vez e segue para onde precisa, sem planilha paralela.",
  },
  {
    titulo: "Cresce por encaixe",
    texto: "Setor novo entra como módulo novo, sem refazer o que já funciona.",
  },
];

// Estrela de Antares e a forma «ícone» que marca cada ideia: vetores do kit.
const ESTRELA_VIEWBOX = "197.96 161.9 667.43 601.14";
const ESTRELA =
  "M863.37,745.84c-1.79,1.28-6.3-.24-8.66-.77-57.48-13.19-162.51-67.39-215.48-63.19-42.94,3.4-62.81,35.69-86.9,64.91-4.09,4.97-8.29,9.84-12.75,14.45-1.44.75-2.87,1.35-4.29,1.79-8.35-.55-17.3-8.64-25.33-17.95-8.73-10.12-16.38-21.68-21.02-26.7-29.61-31.85-55.89-44.75-100.6-34.26-57.62,13.55-124.54,51.25-181.16,62.1-9.9,1.9-10.59-3.89-7.78-12.35l142.57-124.82c22.48-21.59,32.16-50.72,28.71-81.82-2.28-20.62-26.83-61.44-25.84-77.04.09-1.44.46-2.92,1.08-4.4.04-.11.07-.22.11-.31,1.41-3.32,3.96-6.56,6.96-9.08,1.55-1.06,3.32-1.94,5.3-2.63,2.12-.73,4.4-1.37,6.78-1.92h.02c16.71-3.89,39.18-4.22,55.63-8.57,32.89-8.73,57.82-32.84,66.59-66.01l37.28-190.33c2.12-5.15,8.04-6.54,12.29-3.32,17.59,61.04,22.9,128.29,39.58,189.18,9.95,36.36,32.11,60.51,69.15,70.08,17.06,4.4,52.38,4.97,65.84,11.51,12.8,6.23,11.2,25.48.22,33.55-5.3,16.38-14.43,35.8-17.13,46.08-10.74,40.97.49,73.13,32,100.56l136.1,118.08c4.24,1.86,2.85,11.65.71,13.17Z";
const FORMA_ICONE_VIEWBOX = "262.79 152.42 554.42 775.16";
const FORMA_ICONE =
  "M817.21,296.29v583.33c0,26.49-21.47,47.96-47.96,47.96h-362.58c-26.49,0-47.96-21.47-47.96-47.96h0c0-26.49-21.47-47.96-47.96-47.96h0c-26.49,0-47.96-21.47-47.96-47.96V200.38c0-26.49,21.47-47.96,47.96-47.96h362.58c26.49,0,47.96,21.47,47.96,47.96h0c0,26.49,21.47,47.96,47.96,47.96h0c26.49,0,47.96,21.47,47.96,47.96Z";

/** Atraso da entrada, em segundos — lido pelo CSS como --d (sistema.css). */
function atraso(s: number): CSSProperties {
  return { ["--d" as string]: `${s.toFixed(2)}s` };
}

/** Um ponto por peça: sai do encaixe dela (--i) e vai juntar-se no centro. */
function Juntas({ pecas, de }: { pecas: Peca[]; de: number }) {
  return (
    <>
      {pecas.map((p, i) => (
        <span
          key={p.chave}
          className="m4l-junta"
          data-a="junta"
          aria-hidden="true"
          style={{ ...atraso(de + i * 0.04), ["--i" as string]: i }}
        />
      ))}
    </>
  );
}

export function SistemaModular() {
  const pecas = [...Object.values(MODULES).map(doModulo), SETOR_SEM_MODULO];

  return (
    <section className="m4l-modulos" id="sistema" aria-labelledby="m4l-modulos">
      <div className="m4l-sistema">
        <div className="m4l-g m4l-par" data-g="intro">
          <h2 id="m4l-modulos" data-a="sobe">
            Um sistema modular e interconectado.
          </h2>
          <p data-a="sobe" style={atraso(0.12)}>
            Cada setor da academia, do financeiro ao marketing, ganha o seu módulo, e todos se
            conectam numa estrutura só. O que acontece num setor chega a quem precisa nos outros, e
            a gestão enxerga a operação inteira.
          </p>
        </div>

        {/* O quadro: setores → placa da M4 | placa de Antares ← IAs. A ordem
            das entradas (--d) é a da formação; quem liga é useAnimacaoAoRolar. */}
        <div
          className="m4l-g m4l-quadro"
          data-g="quadro"
          style={{ ["--n" as string]: pecas.length }}
        >
          <ul className="m4l-pecas" aria-label="Setores atendidos">
            {pecas.map((p, i) => (
              <li key={p.chave} data-a="encaixa" style={atraso(i * 0.07)}>
                <div className="m4l-peca">
                  <img src={p.simbolo} alt="" decoding="async" />
                  <span>{p.setor}</span>
                </div>
                <span className="m4l-pino" style={{ background: p.cor }} aria-hidden="true" />
              </li>
            ))}
          </ul>

          <div className="m4l-placa m4l-placa-m4">
            <span
              className="m4l-placa-fundo"
              data-a="enche"
              style={atraso(0.8)}
              aria-hidden="true"
            />
            <Juntas pecas={pecas} de={1.15} />
            <img
              className="m4l-placa-logo"
              data-a="forma"
              style={atraso(1.55)}
              src="/marca/m4-gestao-fitness-marinho.svg"
              alt="M4 Gestão Fitness"
              width={275}
              height={36}
              decoding="async"
            />
          </div>
          <div className="m4l-placa m4l-placa-antares">
            <span
              className="m4l-placa-fundo"
              data-a="enche-sobe"
              style={atraso(0.9)}
              aria-hidden="true"
            />
            <Juntas pecas={pecas} de={1.25} />
            <p className="m4l-antares">
              <svg
                data-a="estrela"
                style={atraso(1.7)}
                viewBox={ESTRELA_VIEWBOX}
                width={49}
                height={44}
                aria-hidden="true"
              >
                <path d={ESTRELA} />
              </svg>
              <span data-a="surge" style={atraso(1.85)}>
                Antares
              </span>
            </p>
          </div>

          <ul className="m4l-ias" aria-label="A IA de cada setor">
            {pecas.map((p, i) => (
              <li key={p.chave} data-a="encaixa-sobe" style={atraso(0.25 + i * 0.07)}>
                <span className="m4l-pino" style={{ background: p.iaCor }} aria-hidden="true" />
                <div className="m4l-ia">
                  <img src={p.iaSimbolo} alt="" width={52} height={52} decoding="async" />
                  <span>
                    <span className="sr-only">{p.setor}: </span>
                    <small>IA</small>
                    <b>{p.ia}</b>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="m4l-g m4l-par m4l-par-ia" data-g="ia">
          <h3 data-a="sobe">Uma IA em cada módulo.</h3>
          <p data-a="sobe" style={atraso(0.12)}>
            Toda a M4 tem inteligência artificial. Cada módulo tem a sua IA dedicada, com nome de
            constelação. Juntas, elas formam Antares: uma estrela, a maior e mais brilhante.
          </p>
        </div>

        <ul className="m4l-g m4l-ideias" data-g="ideias">
          {IDEIAS.map((ideia, i) => (
            <li key={ideia.titulo} data-a="sobe" style={atraso(i * 0.1)}>
              <h3>
                <svg viewBox={FORMA_ICONE_VIEWBOX} width={14} height={20} aria-hidden="true">
                  <path d={FORMA_ICONE} />
                </svg>
                {ideia.titulo}
              </h3>
              <p>{ideia.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
