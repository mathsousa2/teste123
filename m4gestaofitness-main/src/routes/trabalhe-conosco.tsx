import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FileUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import {
  AREAS,
  EMAIL_CONTATO,
  enviarCandidatura,
  listarUnidadesAbertas,
  prepararEnvioCurriculo,
} from "@/lib/m4/candidaturas.functions";
import { alternarArea, nomeDo, SEP, type NoArea } from "@/lib/m4/areas";
import { EscolhaUnidades } from "@/components/landing/EscolhaUnidades";
import "@/components/landing/landing.css";
import "@/components/landing/trabalhe.css";

/**
 * «Trabalhe conosco» — o formulário de currículo do site (público, sem login).
 * Desenho aprovado pelo Gustavo no mockup de 11/11/2026: duas portas (uma
 * academia × equipe M4), unidade (só academia), área com «Outros», dados,
 * PDF e consentimento LGPD. Servidor: src/lib/m4/candidaturas.functions.ts.
 */
export const Route = createFileRoute("/trabalhe-conosco")({
  ssr: false,
  // «Trabalhe aqui» de Nossas academias chega com ?unidade=<id de public.units>
  validateSearch: (s: Record<string, unknown>): { unidade?: string } =>
    typeof s.unidade === "string" && /^[a-z0-9_-]{1,20}$/.test(s.unidade)
      ? { unidade: s.unidade }
      : {},
  head: () => ({
    meta: [
      { title: "Trabalhe conosco — M4 Gestão Fitness" },
      {
        name: "description",
        content: "Envie seu currículo para uma das academias do grupo ou para a equipe M4.",
      },
      { property: "og:title", content: "Trabalhe conosco — M4 Gestão Fitness" },
      {
        property: "og:description",
        content: "Envie seu currículo para uma das academias do grupo ou para a equipe M4.",
      },
    ],
  }),
  component: TrabalheConosco,
});

type Porta = "academia" | "m4" | "prestador" | null;

/** Chips de área em árvore: marcar um item com filhos abre a pergunta seguinte. */
function ChipsArea({
  nos,
  prefixo,
  marcadas,
  alternar,
}: {
  nos: readonly NoArea[];
  prefixo: string;
  marcadas: string[];
  alternar: (caminho: string) => void;
}) {
  const abertos = nos.filter(
    (n): n is Exclude<NoArea, string> =>
      typeof n !== "string" && marcadas.includes(prefixo + n.nome),
  );
  return (
    <>
      <div className="cv-chips">
        {nos.map((n) => {
          const c = prefixo + nomeDo(n);
          return (
            <button
              key={c}
              type="button"
              className="cv-chip"
              aria-pressed={marcadas.includes(c)}
              aria-expanded={typeof n === "string" ? undefined : marcadas.includes(c)}
              onClick={() => alternar(c)}
            >
              {nomeDo(n)}
            </button>
          );
        })}
      </div>
      {abertos.map((n) => (
        <div key={n.nome} className="cv-sub">
          <p className="cv-sub-pergunta">{n.pergunta}</p>
          <ChipsArea
            nos={n.filhos}
            prefixo={prefixo + n.nome + SEP}
            marcadas={marcadas}
            alternar={alternar}
          />
        </div>
      ))}
    </>
  );
}
const MAX_BYTES = 5 * 1024 * 1024;

function TrabalheConosco() {
  const buscarUnidades = useServerFn(listarUnidadesAbertas);
  const preparar = useServerFn(prepararEnvioCurriculo);
  const enviar = useServerFn(enviarCandidatura);
  const { data: unidadesAbertas, isLoading } = useQuery({
    queryKey: ["candidaturas", "unidades"],
    queryFn: () => buscarUnidades(),
    staleTime: 10 * 60_000,
  });

  const { unidade: unidadeDoLink } = Route.useSearch();
  const [porta, setPorta] = useState<Porta>(unidadeDoLink ? "academia" : null);
  const [unidades, setUnidades] = useState<string[]>(unidadeDoLink ? [unidadeDoLink] : []);
  const [areas, setAreas] = useState<string[]>([]);
  const [areaOutros, setAreaOutros] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [instagram, setInstagram] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [consentimento, setConsentimento] = useState(false);
  const [isca, setIsca] = useState("");
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  const alterna = (lista: string[], set: (v: string[]) => void, v: string) =>
    set(lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  const escolher = (p: Exclude<Porta, null>) => {
    setPorta(p);
    setAreas([]);
    setAreaOutros("");
    if (p === "m4") setUnidades([]);
  };

  const pronto =
    porta !== null &&
    (porta !== "academia" || unidades.some((id) => unidadesAbertas?.some((u) => u.id === id)));
  const prest = porta === "prestador";

  const escolherArquivo = (f: File | null) => {
    setErro(null);
    if (!f) return setArquivo(null);
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf"))
      return setErro("O currículo precisa ser um arquivo PDF.");
    if (f.size > MAX_BYTES) return setErro("O PDF precisa ter até 5 MB.");
    setArquivo(f);
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!porta) return;
    setErro(null);
    if (!prest && !arquivo) return setErro("Anexe seu currículo em PDF.");
    if (!consentimento) return setErro("Autorize a guarda dos dados para enviar.");
    setEnviando(true);
    try {
      let curriculoPath: string | undefined;
      if (arquivo) {
        const prep = await preparar();
        if (!prep.ok) return setErro(prep.erro);
        const up = await supabase.storage
          .from("candidaturas")
          .uploadToSignedUrl(prep.path, prep.token, arquivo, { contentType: "application/pdf" });
        if (up.error) return setErro("Não conseguimos enviar o PDF. Tente de novo.");
        curriculoPath = prep.path;
      }
      const res = await enviar({
        data: {
          porta,
          // só as que existem na lista carregada (o ?unidade= do link pode ser velho)
          unidades:
            porta === "m4"
              ? []
              : unidades.filter((id) => unidadesAbertas?.some((u) => u.id === id)),
          empresa,
          areas,
          areaOutros,
          nome,
          email,
          whatsapp,
          linkedin,
          mensagem,
          curriculoPath,
          curriculoNome: arquivo?.name,
          siteUrl: prest ? siteUrl : "",
          instagram: prest ? instagram : "",
          consentimento: true,
          site: isca,
        },
      });
      if (!res.ok) return setErro(res.erro);
      setEnviado(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      // o validador do servidor devolve a mensagem do primeiro campo errado
      const msg = String((err as Error)?.message ?? "");
      const m = msg.match(/"message":\s*"([^"]+)"/);
      setErro(m?.[1] ?? "Não conseguimos enviar agora. Confira os campos e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="m4l m4-marca" style={{ minHeight: "100vh" }}>
      <div className="cv-topo">
        <Link to="/">
          <SimboloM4 m="var(--marinho)" quatro="var(--verde)" titulo="" />
          M4 Gestão Fitness
        </Link>
        <Link to="/" hash="contato" className="m4l-botao m4l-botao--fino">
          Voltar
        </Link>
      </div>
      <main className="cv">
        <h1>Trabalhe conosco</h1>
        {enviado ? (
          <section className="cv-ok" aria-live="polite">
            <h2>{prest ? "Apresentação enviada" : "Currículo enviado"}. Obrigado!</h2>
            <p>
              Mandamos uma confirmação para {email}. Fica guardado por até 12 meses, e entramos em
              contato {prest ? "quando surgir um serviço" : "quando abrir uma vaga"} que combine.
            </p>
            <Link to="/" className="m4l-botao">
              Voltar para o início
            </Link>
          </section>
        ) : (
          <>
            <p>
              Mande seu currículo para uma das nossas academias ou para a equipe M4, ou apresente
              seu serviço para as unidades. Fica guardado e volta para você quando surgir algo que
              combine.
            </p>
            <form onSubmit={onSubmit} noValidate>
              <section className="cv-passo" aria-labelledby="p1">
                <h2 id="p1">Onde você quer trabalhar?</h2>
                <div className="cv-portas" role="radiogroup" aria-labelledby="p1">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={porta === "academia"}
                    className="cv-porta"
                    onClick={() => escolher("academia")}
                  >
                    <strong>Numa das nossas academias</strong>
                    <span>Vaga de uma unidade específica.</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={porta === "m4"}
                    className="cv-porta"
                    onClick={() => escolher("m4")}
                  >
                    <strong>Na equipe M4</strong>
                    <span>Atende todas as unidades ou mais de uma.</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={porta === "prestador"}
                    className="cv-porta"
                    onClick={() => escolher("prestador")}
                  >
                    <strong>Prestador de serviço</strong>
                    <span>Manutenção, obras, marketing e serviços técnicos para as unidades.</span>
                  </button>
                </div>
              </section>

              {(porta === "academia" || prest) && (
                <section className="cv-passo" aria-labelledby="p2">
                  <h2 id="p2">
                    {prest ? "Quais unidades você atende?" : "Em qual unidade?"}{" "}
                    <span>
                      {prest ? "opcional · pode marcar mais de uma" : "pode marcar mais de uma"}
                    </span>
                  </h2>
                  {isLoading ? (
                    <p className="cv-nota">Carregando as unidades…</p>
                  ) : unidadesAbertas == null ? (
                    <p className="cv-nota">
                      Não conseguimos carregar as unidades agora. Recarregue a página ou escreva
                      para {EMAIL_CONTATO}.
                    </p>
                  ) : (
                    <EscolhaUnidades
                      unidades={unidadesAbertas}
                      marcadas={unidades}
                      alterna={(id) => alterna(unidades, setUnidades, id)}
                    />
                  )}
                </section>
              )}

              {porta && (
                <section className="cv-passo" aria-labelledby="p3">
                  <h2 id="p3">
                    {prest ? "Que serviço você presta?" : "Em que área?"} <span>opcional</span>
                  </h2>
                  <ChipsArea
                    nos={AREAS[porta]}
                    prefixo=""
                    marcadas={areas}
                    alternar={(c) => setAreas((atual) => alternarArea(atual, c))}
                  />
                  {areas.includes("Outros") && (
                    <div className="cv-campos" style={{ marginTop: "1rem" }}>
                      <label className="cheio">
                        {prest ? "Qual serviço?" : "Qual área?"}
                        <input
                          type="text"
                          maxLength={200}
                          value={areaOutros}
                          onChange={(e) => setAreaOutros(e.target.value)}
                          placeholder={
                            prest
                              ? "Descreva o serviço que você presta"
                              : "Descreva a área ou a função que você procura"
                          }
                        />
                      </label>
                    </div>
                  )}
                </section>
              )}

              {pronto && (
                <section className="cv-passo" aria-labelledby="p4">
                  <h2 id="p4">Seus dados</h2>
                  <div className="cv-campos">
                    <label className="cheio">
                      Nome completo
                      <input
                        type="text"
                        autoComplete="name"
                        required
                        maxLength={160}
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                      />
                    </label>
                    <label>
                      E-mail
                      <input
                        type="email"
                        autoComplete="email"
                        required
                        maxLength={254}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    <label>
                      WhatsApp
                      <input
                        type="tel"
                        autoComplete="tel"
                        maxLength={40}
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="(11) 9…"
                      />
                    </label>
                    {prest && (
                      <label className="cheio">
                        Empresa <small>(opcional)</small>
                        <input
                          type="text"
                          autoComplete="organization"
                          maxLength={160}
                          value={empresa}
                          onChange={(e) => setEmpresa(e.target.value)}
                          placeholder="Nome da empresa, se tiver"
                        />
                      </label>
                    )}
                    {prest ? (
                      <>
                        <label>
                          Site <small>(opcional)</small>
                          <input
                            type="url"
                            maxLength={300}
                            value={siteUrl}
                            onChange={(e) => setSiteUrl(e.target.value)}
                            placeholder="suaempresa.com.br"
                          />
                        </label>
                        <label>
                          Instagram <small>(opcional)</small>
                          <input
                            type="text"
                            maxLength={100}
                            value={instagram}
                            onChange={(e) => setInstagram(e.target.value)}
                            placeholder="@suaempresa"
                          />
                        </label>
                      </>
                    ) : (
                      <label className="cheio">
                        LinkedIn <small>(opcional)</small>
                        <input
                          type="url"
                          maxLength={300}
                          value={linkedin}
                          onChange={(e) => setLinkedin(e.target.value)}
                          placeholder="linkedin.com/in/…"
                        />
                      </label>
                    )}
                    <label
                      className={`cv-arquivo${arrastando ? " cv-arquivo--sobre" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setArrastando(true);
                      }}
                      onDragLeave={() => setArrastando(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setArrastando(false);
                        escolherArquivo(e.dataTransfer.files?.[0] ?? null);
                      }}
                    >
                      <FileUp aria-hidden="true" style={{ width: 28, height: 28, flex: "none" }} />
                      <span>
                        <strong>
                          {arquivo ? arquivo.name : prest ? "Anexar portfólio" : "Anexar currículo"}
                        </strong>
                        <span>
                          {arquivo
                            ? `${(arquivo.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB — clique para trocar`
                            : `Clique para escolher ou arraste o PDF aqui · até 5 MB${prest ? " · opcional" : ""}`}
                        </span>
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => escolherArquivo(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <label className="cheio">
                      Quer contar algo? <small>(opcional)</small>
                      <textarea
                        maxLength={2000}
                        value={mensagem}
                        onChange={(e) => setMensagem(e.target.value)}
                        placeholder="Experiência, horários em que pode trabalhar…"
                      />
                    </label>
                    <label className="cv-isca" aria-hidden="true">
                      Site
                      <input
                        tabIndex={-1}
                        autoComplete="off"
                        value={isca}
                        onChange={(e) => setIsca(e.target.value)}
                      />
                    </label>
                  </div>
                  <label className="cv-lgpd">
                    <input
                      type="checkbox"
                      checked={consentimento}
                      onChange={(e) => setConsentimento(e.target.checked)}
                    />
                    Autorizo a M4 a guardar {prest ? "minha apresentação" : "meu currículo"} por até
                    12 meses para {prest ? "contratação de serviços" : "processos seletivos"}. Posso
                    pedir a exclusão a qualquer momento pelo {EMAIL_CONTATO}.
                  </label>
                  {erro && (
                    <p className="cv-erro" role="alert">
                      {erro}
                    </p>
                  )}
                  <button type="submit" className="m4l-botao" disabled={enviando}>
                    {enviando ? "Enviando…" : prest ? "Enviar apresentação" : "Enviar currículo"}
                  </button>
                </section>
              )}
            </form>
          </>
        )}
      </main>
    </div>
  );
}
