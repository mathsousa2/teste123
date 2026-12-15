import { createFileRoute, Link } from "@tanstack/react-router";
import { SimboloM4 } from "@/components/marca/MarcaM4";
import { EMAIL_CONTATO } from "@/lib/m4/candidaturas.functions";
import "@/components/landing/landing.css";
import "@/components/landing/trabalhe.css";

/**
 * Política de privacidade do site e do Matheus IV (público, sem login).
 * A Meta exige este link para publicar o app do WhatsApp; #exclusao serve
 * também de «instruções de exclusão de dados». Texto revisado pelo Gustavo
 * antes de ir ao ar — mudar só com ele.
 */
export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de privacidade — M4 Gestão Fitness" },
      { name: "description", content: "Como a M4 Gestão Fitness trata dados pessoais no site, no WhatsApp e no app." },
    ],
  }),
  component: Privacidade,
});

const ATUALIZADA_EM = "4 de dezembro de 2026";

function Privacidade() {
  return (
    <div className="m4l m4-marca" style={{ minHeight: "100vh" }}>
      <div className="cv-topo">
        <Link to="/">
          <SimboloM4 m="var(--marinho)" quatro="var(--verde)" titulo="" />
          M4 Gestão Fitness
        </Link>
        <Link to="/" className="m4l-botao m4l-botao--fino">
          Voltar
        </Link>
      </div>
      <main className="cv">
        <h1>Política de privacidade</h1>
        <p>Atualizada em {ATUALIZADA_EM}.</p>

        <section className="cv-passo">
          <h2>Quem somos</h2>
          <p>
            A M4 Gestão Fitness (CNPJ 69.806.065/0001-25) administra academias e as ferramentas internas que as apoiam. Esta
            política explica quais dados pessoais tratamos no site, no WhatsApp e no app do Matheus IV,
            para quê, e como você pode pedir acesso, correção ou exclusão, conforme a Lei Geral de
            Proteção de Dados (Lei 13.709/2018). Contato: <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>.
          </p>
        </section>

        <section className="cv-passo">
          <h2>Matheus IV (assessor no WhatsApp e no app)</h2>
          <p>
            O Matheus IV atende apenas pessoas da equipe M4 cadastradas previamente. Mensagens de
            números fora dessa lista não são respondidas.
          </p>
          <p>Para funcionar, ele trata:</p>
          <ul>
            <li>o número de celular e o nome da pessoa cadastrada;</li>
            <li>as mensagens de texto e áudio enviadas a ele, e as respostas;</li>
            <li>
              compromissos, lembretes, pendências, recados e contatos que a pessoa pede para
              registrar;
            </li>
            <li>
              quando a pessoa conecta a própria conta Google: os eventos da agenda, só para consultar
              e marcar compromissos a pedido dela.
            </li>
          </ul>
          <p>
            Esses dados são usados apenas para executar o que a pessoa pede. Não são vendidos, não são
            usados para publicidade e não são compartilhados com outras empresas além dos serviços
            abaixo, que operam o sistema em nosso nome.
          </p>
        </section>

        <section className="cv-passo">
          <h2>Serviços que usamos</h2>
          <ul>
            <li>Meta (WhatsApp Business) — envio e recebimento das mensagens;</li>
            <li>Anthropic (Claude) — inteligência artificial que interpreta as mensagens;</li>
            <li>Google — transcrição de mensagens de áudio (Gemini) e agenda, esta somente para quem conecta a própria conta;</li>
            <li>Supabase e Vercel — banco de dados e hospedagem do sistema.</li>
          </ul>
        </section>

        <section className="cv-passo">
          <h2>Site</h2>
          <p>
            No «Trabalhe conosco», guardamos o currículo e os dados enviados por até 12 meses, com o
            seu consentimento, apenas para processos seletivos e contratação de serviços.
          </p>
        </section>

        <section className="cv-passo" id="exclusao">
          <h2>Seus direitos e exclusão de dados</h2>
          <p>
            Você pode pedir a qualquer momento acesso, correção ou exclusão dos seus dados, ou
            desconectar sua conta Google. Escreva para{" "}
            <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a> com o assunto «Exclusão de dados»
            e o número de celular ou e-mail usado. Respondemos em até 15 dias. A conta Google também
            pode ser desconectada no próprio app do Matheus IV, em Configurações › Conectores.
          </p>
        </section>
      </main>
    </div>
  );
}
