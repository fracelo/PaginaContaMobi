import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabaseClient";

const MODO_LIBERADO_SILENCIOSO = true;

type CodigoPlano = "gratis" | "intermediario" | "pro";
type CicloCobranca = "mensal" | "anual";

interface Plano {
  planouuid?: string;
  codigo: CodigoPlano;
  nome: string;
  valor: number;
  valor_anual_parcela: number;
  valor_anual_total: number;
  limite_contas: number | null;
  limite_cartoes: number | null;
  acesso_contas_pagar: boolean;
  acesso_contas_receber: boolean;
  acesso_orcamento: boolean;
  acesso_fluxo_caixa: boolean;
  ordem_exibicao: number;
}

interface PermissoesUsuario {
  usuariouuid: string;
  email: string;
  nomecompleto: string;
  datavencimento: string | null;
  ciclo_cobranca: string | null;
  plano_vencido: boolean;
  planouuid: string;
  plano_codigo: CodigoPlano;
  plano_nome: string;
  valor: number;
  limite_contas: number | null;
  limite_cartoes: number | null;
  acesso_contas_pagar: boolean;
  acesso_contas_receber: boolean;
  acesso_orcamento: boolean;
  acesso_fluxo_caixa: boolean;
}

interface VersaoApp {
  versaouuid: string;
  versao: string;
  titulo: string;
  notas: string;
  url_download: string;
  tamanho_mb: string;
  requisitos: string;
}

interface TelaCarrossel {
  src: string;
  titulo: string;
  descricao: string;
}

// Edite, adicione ou remova telas aqui (salve os arquivos em public/img/)
// Edite, adicione ou remova telas aqui (salve os arquivos em public/img/)
const TELAS_APP: TelaCarrossel[] = [
  {
    src: "/img/tela-dashboard.png",
    titulo: "Dashboard Financeiro Consolidado",
    descricao:
      "Acompanhe saldo em contas, receitas, despesas, faturas de cartões e gráficos interativos por categoria em uma única tela.",
  },
  {
    src: "/img/tela-fluxo.png",
    titulo: "Fluxo de Caixa Projetado",
    descricao:
      "Visualize a evolução do seu saldo dia a dia, semana a semana ou mês a mês, somando saldos atuais, recebimentos e contas em aberto.",
  },
  {
    src: "/img/tela-orcamento.png",
    titulo: "Orçamento e Planejamento Financeiro",
    descricao:
      "Planeje suas despesas e receitas por categoria, acompanhe o que foi gasto e o que ainda pode ser utilizado dentro do seu orçamento.",
  },
  
  {
    src: "/img/tela-contas.png",
    titulo: "Contas a Pagar e a Receber",
    descricao:
      "Controle vencimentos, baixas parciais ou totais, juros, descontos e parcelamentos sem perder nenhum compromisso.",
  },
  {
    src: "/img/tela-cartoes.png",
    titulo: "Gestão de Cartões e Faturas",
    descricao:
      "Lance compras parceladas em segundos, acompanhe o limite utilizado e controle o fechamento e pagamento de cada fatura.",
  },
  {
    src: "/img/tela-categorias.png",
    titulo: "Categorias de Despesas e Receitas",
    descricao:
      "Classifique suas movimentações em categorias e subcategorias, permitindo relatórios detalhados e gráficos por tipo de gasto ou receita.",
  },
  {
    src: "/img/tela-lancamentos.png",
    titulo: "Lançamentos Financeiros de Contas Correntes",
    descricao:
      "Lance despesas e receitas em contas correntes, com opções de recorrência, parcelamento e anexos de comprovantes.",
  },
];

const PLANOS_FALLBACK: Plano[] = [
  {
    codigo: "gratis",
    nome: "Plano Grátis",
    valor: 0,
    valor_anual_parcela: 0,
    valor_anual_total: 0,
    limite_contas: 1,
    limite_cartoes: 0,
    acesso_contas_pagar: true,
    acesso_contas_receber: true,
    acesso_orcamento: false,
    acesso_fluxo_caixa: false,
    ordem_exibicao: 1,
  },
  {
    codigo: "intermediario",
    nome: "Plano Intermediário",
    valor: 29.99,
    valor_anual_parcela: 21.99,
    valor_anual_total: 263.88,
    limite_contas: 3,
    limite_cartoes: 3,
    acesso_contas_pagar: true,
    acesso_contas_receber: true,
    acesso_orcamento: false,
    acesso_fluxo_caixa: false,
    ordem_exibicao: 2,
  },
  {
    codigo: "pro",
    nome: "Plano Pro",
    valor: 59.99,
    valor_anual_parcela: 43.99,
    valor_anual_total: 527.88,
    limite_contas: null,
    limite_cartoes: null,
    acesso_contas_pagar: true,
    acesso_contas_receber: true,
    acesso_orcamento: true,
    acesso_fluxo_caixa: true,
    ordem_exibicao: 3,
  },
];

function formatarDataBR(dataIso: string) {
  const [ano, mes, dia] = dataIso.split("-");
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

function IconeCheck({ texto = "Livre" }: { texto?: string }) {
  return (
    <span className="icon-check">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <circle
          cx="10"
          cy="10"
          r="9"
          fill="rgba(77, 255, 124, 0.14)"
          stroke="#4dff7c"
          strokeWidth="1.5"
        />
        <path
          d="M6 10.5L8.7 13L14.5 7"
          stroke="#4dff7c"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {texto}
    </span>
  );
}

function IconeX() {
  return (
    <span className="icon-x" title="Não disponível neste plano">
      ✕
    </span>
  );
}

function ImagemTela({
  src,
  alt,
  fallbackLabel,
  onClick,
}: {
  src: string;
  alt: string;
  fallbackLabel: string;
  onClick?: () => void;
}) {
  const [erro, setErro] = useState(false);
  if (erro) return <div className="img-placeholder">{fallbackLabel}</div>;
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setErro(true)}
      onClick={onClick}
      className={onClick ? "img-zoomavel" : undefined}
      title={onClick ? "Clique para ver em tamanho real" : undefined}
    />
  );
}

export default function App() {
  const [planos, setPlanos] = useState<Plano[]>(PLANOS_FALLBACK);
  const [ciclo, setCiclo] = useState<CicloCobranca>("mensal");
  const [modoAuth, setModoAuth] = useState<"login" | "cadastro">("login");
  const [nomeCompleto, setNomeCompleto] = useState("");
  const [celular, setCelular] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [sessao, setSessao] = useState<Session | null>(null);
  const [permissoes, setPermissoes] = useState<PermissoesUsuario | null>(null);
  const [versao, setVersao] = useState<VersaoApp | null>(null);
  const [mpStatus, setMpStatus] = useState<string | null>(null);
  const [processandoPlano, setProcessandoPlano] = useState<CodigoPlano | null>(null);
  const [indiceTela, setIndiceTela] = useState(0);
  const [imagemAmpliada, setImagemAmpliada] = useState<TelaCarrossel | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("pagamento");
    if (status) setMpStatus(status);

    async function iniciar() {
      const { data: planosDb } = await supabase
        .from("planos")
        .select("*")
        .order("ordem_exibicao", { ascending: true });

      if (planosDb && planosDb.length === 3) {
        setPlanos(planosDb as Plano[]);
      }

      const { data } = await supabase.auth.getSession();
      setSessao(data.session);
    }

    void iniciar();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessao(session);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessao) {
      setPermissoes(null);
      setVersao(null);
      return;
    }

    async function carregarDadosUsuario(userId: string) {
      const [{ data: perm }, { data: ver }] = await Promise.all([
        supabase
          .from("vw_permissoes_usuario")
          .select("*")
          .eq("usuariouuid", userId)
          .single(),
        supabase
          .from("versoes_app")
          .select("*")
          .eq("ativa", true)
          .order("publicado_em", { ascending: false })
          .limit(1)
          .single(),
      ]);

      if (perm) setPermissoes(perm as PermissoesUsuario);
      if (ver) setVersao(ver as VersaoApp);
    }

    void carregarDadosUsuario(sessao.user.id);
  }, [sessao]);

  useEffect(() => {
    if (!imagemAmpliada) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setImagemAmpliada(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [imagemAmpliada]);

  const mapaPlanos = Object.fromEntries(
    planos.map((item) => [item.codigo, item])
  ) as Record<CodigoPlano, Plano>;

  const g = mapaPlanos.gratis ?? PLANOS_FALLBACK[0];
  const i = mapaPlanos.intermediario ?? PLANOS_FALLBACK[1];
  const p = mapaPlanos.pro ?? PLANOS_FALLBACK[2];

  const fmt = (v: number) => Number(v).toFixed(2).replace(".", ",");

  const telaAtual = TELAS_APP[indiceTela] ?? TELAS_APP[0];

  function telaAnterior() {
    setIndiceTela((atual) => (atual === 0 ? TELAS_APP.length - 1 : atual - 1));
  }

  function proximaTela() {
    setIndiceTela((atual) => (atual === TELAS_APP.length - 1 ? 0 : atual + 1));
  }

  function renderLimite(valor: number | null) {
    if (valor === null) return <IconeCheck texto="Livre" />;
    if (valor === 0) return <IconeX />;
    return (
      <span className="limit-pill">
        <IconeCheck texto={String(valor)} />
      </span>
    );
  }

  function renderBool(ativo: boolean) {
    return ativo ? <IconeCheck texto="Livre" /> : <IconeX />;
  }

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthMsg("Processando...");

    if (modoAuth === "cadastro") {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password: senha,
        options: {
          data: {
            nomecompleto: nomeCompleto.trim(),
            celular: celular.trim(),
          },
        },
      });
      setAuthMsg(
        error
          ? "Erro ao cadastrar: " + error.message
          : "Conta criada! Verifique seu e-mail ou faça login (mesmo acesso do App Windows)."
      );
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: senha,
      });
      setAuthMsg(error ? "E-mail ou senha inválidos." : "");
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function selecionarPlano(planoCodigo: CodigoPlano) {
    if (!sessao) {
      setModoAuth("cadastro");
      setAuthMsg("Crie sua conta ou faça login para continuar com o plano escolhido.");
      document.getElementById("area-cliente")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (MODO_LIBERADO_SILENCIOSO || planoCodigo === "gratis") {
      setAuthMsg("Seu plano já está ativo na sua conta. Faça o download do Conta Mobi abaixo.");
      document.getElementById("area-cliente")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    try {
      setProcessandoPlano(planoCodigo);
      const resp = await fetch("/api/criar-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessao.access_token}`,
        },
        body: JSON.stringify({ plano_codigo: planoCodigo, ciclo }),
      });

      const dados = (await resp.json()) as { checkout_url?: string; error?: string };
      if (!resp.ok || !dados.checkout_url) {
        throw new Error(dados.error || "Erro ao iniciar checkout do Mercado Pago.");
      }

      window.location.href = dados.checkout_url;
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : "Erro inesperado";
      alert("Falha no checkout: " + mensagem);
    } finally {
      setProcessandoPlano(null);
    }
  }

  const linhasTabela = [
    {
      label: "Número de Contas Corrente",
      vals: [
        renderLimite(g.limite_contas),
        renderLimite(i.limite_contas),
        renderLimite(p.limite_contas),
      ],
    },
    {
      label: "Controle de Cartão de Crédito",
      vals: [
        renderLimite(g.limite_cartoes),
        renderLimite(i.limite_cartoes),
        renderLimite(p.limite_cartoes),
      ],
    },
    {
      label: "Contas a Pagar",
      vals: [
        renderBool(g.acesso_contas_pagar),
        renderBool(i.acesso_contas_pagar),
        renderBool(p.acesso_contas_pagar),
      ],
    },
    {
      label: "Contas a Receber",
      vals: [
        renderBool(g.acesso_contas_receber),
        renderBool(i.acesso_contas_receber),
        renderBool(p.acesso_contas_receber),
      ],
    },
    {
      label: "Orçamento",
      vals: [
        renderBool(g.acesso_orcamento),
        renderBool(i.acesso_orcamento),
        renderBool(p.acesso_orcamento),
      ],
    },
    {
      label: "Fluxo de Caixa",
      vals: [
        renderBool(g.acesso_fluxo_caixa),
        renderBool(i.acesso_fluxo_caixa),
        renderBool(p.acesso_fluxo_caixa),
      ],
    },
  ];

  return (
    <>
      <header className="navbar">
        <div className="container nav-content">
          <div className="logo">
            <span className="logo-orb">CM</span>
            <strong>CONTA MOBI</strong>
          </div>
          <nav className="nav-links">
            <a href="#recursos">Recursos</a>
            <a href="#telas">Telas</a>
            <a href="#planos">Planos</a>
            <a href="#area-cliente" className="btn btn-outline">
              {sessao ? "Minha Conta" : "Entrar / Baixar"}
            </a>
          </nav>
        </div>
      </header>

      {mpStatus && (
        <div
          className={`alerta ${
            mpStatus === "sucesso"
              ? "sucesso"
              : mpStatus === "pendente"
              ? "aviso"
              : "erro"
          }`}
        >
          {mpStatus === "sucesso" &&
            "Pagamento aprovado! Seu plano será liberado automaticamente em instantes."}
          {mpStatus === "pendente" && "Pagamento pendente de confirmação."}
          {mpStatus !== "sucesso" &&
            mpStatus !== "pendente" &&
            "Pagamento não concluído ou cancelado."}
        </div>
      )}

      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="badge">App Nativo Windows 10 &amp; 11</span>
            <h1 className="cursor-blink">
              Controle financeiro rápido, local e na palma da sua mão.
            </h1>
            <p>
              Organize contas correntes, cartões de crédito, contas a pagar e
              receber, orçamentos e fluxo de caixa projetado em um sistema
              desktop leve e direto ao ponto.
            </p>
            <div className="hero-actions">
              <a href="#area-cliente" className="btn btn-primary">
                Criar Conta Grátis e Baixar
              </a>
              <a href="#planos" className="btn btn-secondary">
                Ver Planos
              </a>
            </div>
          </div>
          <div className="hero-preview">
            <ImagemTela
              src="/img/tela-dashboard.png"
              alt="Dashboard do Conta Mobi"
              fallbackLabel="Coloque o print principal em public/img/tela-dashboard.png"
              onClick={() =>
                setImagemAmpliada({
                  src: "/img/tela-dashboard.png",
                  titulo: "Dashboard do Conta Mobi",
                  descricao: "Visão geral do sistema financeiro desktop.",
                })
              }
            />
          </div>
        </div>
      </section>

      <section id="recursos" className="section">
        <div className="container">
          <h2 className="section-title">&gt; Por que escolher o Conta Mobi?</h2>
          <div className="features-grid">
            <div className="feature-card">
              <h3>Velocidade Nativa</h3>
              <p>
                Interface desktop em WinUI 3 com banco local rápido e controle
                de assinatura seguro na nuvem.
              </p>
            </div>
            <div className="feature-card">
              <h3>Fluxo de Caixa Projetado</h3>
              <p>
                Visão diária, semanal e mensal somando saldos, recebimentos e
                compromissos em aberto.
              </p>
            </div>
            <div className="feature-card">
              <h3>Contas e Cartões</h3>
              <p>
                Cadastre parcelamentos em segundos, acompanhe faturas e evite
                atrasos nos pagamentos.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="telas" className="section bg-soft">
        <div className="container">
          <h2 className="section-title">&gt; Telas do Aplicativo</h2>

          <div className="carousel-container">
            <div className="carousel-stage">
              <button
                type="button"
                className="carousel-btn carousel-btn-prev"
                onClick={telaAnterior}
                aria-label="Tela anterior"
              >
                ‹
              </button>

              <div className="carousel-image-wrap">
                <ImagemTela
                  key={telaAtual.src}
                  src={telaAtual.src}
                  alt={telaAtual.titulo}
                  fallbackLabel={`Salve a imagem em public${telaAtual.src}`}
                  onClick={() => setImagemAmpliada(telaAtual)}
                />
              </div>

              <button
                type="button"
                className="carousel-btn carousel-btn-next"
                onClick={proximaTela}
                aria-label="Próxima tela"
              >
                ›
              </button>

              <span className="carousel-zoom-hint">Clique para ampliar</span>
            </div>

            <div className="carousel-caption">
              <div className="carousel-caption-header">
                <h3>{telaAtual.titulo}</h3>
                <span className="carousel-counter">
                  {indiceTela + 1} / {TELAS_APP.length}
                </span>
              </div>
              <p>{telaAtual.descricao}</p>
            </div>

            <div className="carousel-dots" role="tablist" aria-label="Selecionar tela">
              {TELAS_APP.map((tela, idx) => (
                <button
                  key={tela.src}
                  type="button"
                  role="tab"
                  aria-selected={idx === indiceTela}
                  aria-label={`Ver ${tela.titulo}`}
                  className={`carousel-dot ${idx === indiceTela ? "active" : ""}`}
                  onClick={() => setIndiceTela(idx)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="planos" className="section">
        <div className="container">
          <h2 className="section-title">&gt; Escolha seu Plano</h2>
          <p className="section-subtitle">
            O plano fica vinculado à sua conta e sincronizado com o App Windows.
          </p>

          <div className="billing-toggle">
            <button
              type="button"
              className={`toggle-btn ${ciclo === "mensal" ? "active" : ""}`}
              onClick={() => setCiclo("mensal")}
            >
              Mensal
            </button>
            <button
              type="button"
              className={`toggle-btn ${ciclo === "anual" ? "active" : ""}`}
              onClick={() => setCiclo("anual")}
            >
              Anual <span className="tag-desconto">12x no cartão</span>
            </button>
          </div>

          <div className="table-wrapper">
            <table className="plans-table">
              <thead>
                <tr>
                  <th className="col-recurso">Recursos do Sistema</th>
                  <th>
                    <div className="plan-name">Plano Grátis</div>
                    <div className="plan-price">Grátis</div>
                    <div className="plan-sub">Para começar</div>
                  </th>
                  <th>
                    <div className="plan-name">Plano Intermediário</div>
                    <div className="plan-price">
                      R${" "}
                      {ciclo === "mensal"
                        ? fmt(i.valor)
                        : fmt(i.valor_anual_parcela)}
                      <span>/mês</span>
                    </div>
                    <div className="plan-sub">
                      {ciclo === "mensal"
                        ? "Cobrança mensal"
                        : `12x cartão (R$ ${fmt(i.valor_anual_total)}/ano)`}
                    </div>
                  </th>
                  <th className="col-destaque">
                    <span className="badge-popular">Mais Completo</span>
                    <div className="plan-name">Plano Pro</div>
                    <div className="plan-price">
                      R${" "}
                      {ciclo === "mensal"
                        ? fmt(p.valor)
                        : fmt(p.valor_anual_parcela)}
                      <span>/mês</span>
                    </div>
                    <div className="plan-sub">
                      {ciclo === "mensal"
                        ? "Cobrança mensal"
                        : `12x cartão (R$ ${fmt(p.valor_anual_total)}/ano)`}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {linhasTabela.map((linha) => (
                  <tr key={linha.label}>
                    <td>{linha.label}</td>
                    <td>{linha.vals[0]}</td>
                    <td>{linha.vals[1]}</td>
                    <td className="col-destaque">{linha.vals[2]}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline btn-full"
                      onClick={() => void selecionarPlano("gratis")}
                    >
                      Usar Grátis
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-primary btn-full"
                      disabled={processandoPlano === "intermediario"}
                      onClick={() => void selecionarPlano("intermediario")}
                    >
                      {processandoPlano === "intermediario"
                        ? "Abrindo MP..."
                        : "Assinar Intermediário"}
                    </button>
                  </td>
                  <td className="col-destaque">
                    <button
                      type="button"
                      className="btn btn-primary btn-full"
                      disabled={processandoPlano === "pro"}
                      onClick={() => void selecionarPlano("pro")}
                    >
                      {processandoPlano === "pro"
                        ? "Abrindo MP..."
                        : "Assinar Plano Pro"}
                    </button>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      <section id="area-cliente" className="section bg-soft">
        <div className="container">
          <h2 className="section-title">&gt; Área do Usuário &amp; Download</h2>

          {!sessao ? (
            <div className="card auth-card">
              <div className="auth-tabs">
                <button
                  type="button"
                  className={modoAuth === "login" ? "active" : ""}
                  onClick={() => {
                    setModoAuth("login");
                    setAuthMsg("");
                  }}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  className={modoAuth === "cadastro" ? "active" : ""}
                  onClick={() => {
                    setModoAuth("cadastro");
                    setAuthMsg("");
                  }}
                >
                  Criar Conta
                </button>
              </div>

              <form onSubmit={(e) => void handleAuth(e)}>
                {modoAuth === "cadastro" && (
                  <>
                    <div className="form-group">
                      <label htmlFor="nomecompleto">Nome Completo</label>
                      <input
                        id="nomecompleto"
                        type="text"
                        required
                        value={nomeCompleto}
                        onChange={(e) => setNomeCompleto(e.target.value)}
                        placeholder="Seu nome completo"
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="celular">Celular / WhatsApp (opcional)</label>
                      <input
                        id="celular"
                        type="tel"
                        value={celular}
                        onChange={(e) => setCelular(e.target.value)}
                        placeholder="(44) 99999-9999"
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label htmlFor="email">E-mail</label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="senha">Senha</label>
                  <input
                    id="senha"
                    type="password"
                    required
                    minLength={6}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-full">
                  {modoAuth === "login" ? "Entrar na Conta" : "Criar Conta Grátis"}
                </button>
                {authMsg && <p className="msg-feedback">{authMsg}</p>}
              </form>
            </div>
          ) : (
            <div className="user-grid">
              <div className="card">
                <div className="card-header">
                  <h3>Sua Conta e Plano</h3>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => void handleLogout()}
                  >
                    Sair
                  </button>
                </div>
                <p>
                  <strong>Nome:</strong>{" "}
                  {permissoes?.nomecompleto || sessao.user.email}
                </p>
                <p style={{ marginTop: "6px" }}>
                  <strong>E-mail:</strong> {sessao.user.email}
                </p>
                <p style={{ marginTop: "8px" }}>
                  <strong>Plano Atual:</strong>{" "}
                  <span className="badge">
                    {permissoes ? permissoes.plano_nome : "Plano Grátis"}
                  </span>
                  {permissoes?.plano_vencido && (
                    <span className="badge-aviso">Vencido</span>
                  )}
                </p>
                <p className="text-muted" style={{ marginTop: "6px" }}>
                  {permissoes?.datavencimento
                    ? `Vencimento: ${formatarDataBR(permissoes.datavencimento)} (${
                        permissoes.ciclo_cobranca || "mensal"
                      })`
                    : "Plano gratuito sem data de vencimento"}
                </p>

                <hr />
                <h4>Telas liberadas no seu App Windows:</h4>
                {permissoes && (
                  <ul className="permissoes-list">
                    <li>
                      Contas Corrente: {renderLimite(permissoes.limite_contas)}
                    </li>
                    <li>
                      Cartões de Crédito:{" "}
                      {renderLimite(permissoes.limite_cartoes)}
                    </li>
                    <li>
                      Contas a Pagar: {renderBool(permissoes.acesso_contas_pagar)}
                    </li>
                    <li>
                      Contas a Receber:{" "}
                      {renderBool(permissoes.acesso_contas_receber)}
                    </li>
                    <li>
                      Orçamento: {renderBool(permissoes.acesso_orcamento)}
                    </li>
                    <li>
                      Fluxo de Caixa: {renderBool(permissoes.acesso_fluxo_caixa)}
                    </li>
                  </ul>
                )}

                <a
                  href="#planos"
                  className="btn btn-outline btn-full"
                  style={{ marginTop: "18px" }}
                >
                  Alterar / Fazer Upgrade
                </a>
              </div>

              <div className="card">
                <span className="badge">Última Versão Disponível</span>
                <h3 style={{ marginTop: "10px" }}>
                  {versao ? versao.titulo : "Conta Mobi para Windows"}
                </h3>
                <div className="ver-meta">
                  <span>
                    <strong>Versão:</strong>{" "}
                    {versao ? `v${versao.versao}` : "v1.0.0"}
                  </span>
                  <span>
                    <strong>Tamanho:</strong>{" "}
                    {versao ? versao.tamanho_mb : "48 MB"}
                  </span>
                </div>
                <p className="text-muted">
                  {versao
                    ? versao.requisitos
                    : "Windows 10 ou Windows 11 (64-bit)"}
                </p>
                <pre className="changelog-box">
                  {versao
                    ? versao.notas
                    : "Cadastre a última versão na tabela versoes_app do Supabase."}
                </pre>
                <a
                  href={versao ? versao.url_download : "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary btn-full"
                >
                  Baixar Instalador Windows
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      <footer className="footer">
        <div className="container">
          <p>
            &copy; 2026 Conta Mobi — Gestão Financeira Desktop. Todos os direitos
            reservados.
          </p>
        </div>
      </footer>

      {imagemAmpliada && (
        <div
          className="lightbox-overlay"
          onClick={() => setImagemAmpliada(null)}
          role="dialog"
          aria-modal="true"
          aria-label={imagemAmpliada.titulo}
        >
          <div
            className="lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setImagemAmpliada(null)}
              aria-label="Fechar visualização"
            >
              ✕
            </button>
            <div className="lightbox-scroll">
              <img
                src={imagemAmpliada.src}
                alt={imagemAmpliada.titulo}
                className="lightbox-img"
              />
            </div>
            <div className="lightbox-caption">
              <strong>{imagemAmpliada.titulo}</strong>
              <p>{imagemAmpliada.descricao}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}