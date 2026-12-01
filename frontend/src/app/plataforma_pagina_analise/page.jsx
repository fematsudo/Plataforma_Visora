"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import SidebarPlataforma from "@/components/SidebarPlataforma";
import FooterPlataforma from "@/components/FooterPlataforma";
import { buscarAnalisesFinanceiras } from "@/lib/api";
import "../../styles/plataforma_pagina_analise.css";
import {
  Wallet,
  TrendingUp,
  ChartNoAxesCombined,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  ChevronDown,
  ChevronRight,
  Sparkles,
  CalendarDays,
  CircleDollarSign,
  Landmark,
  ReceiptText,
  Activity,
  Clock3,
  ArrowRight,
  Eye,
  X,
  Target,
  CheckCircle2,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

function useRevelar(limite = 0.15) {
  const ref = useRef(null);
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisivel(true);
      return;
    }

    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisivel(true);
          observador.disconnect();
        }
      },
      { threshold: limite }
    );

    observador.observe(elemento);
    return () => observador.disconnect();
  }, [limite]);

  return [ref, visivel];
}

function useContador(alvo, ativo, duracao = 1400) {
  const [valor, setValor] = useState(0);
  const anterior = useRef(0);

  useEffect(() => {
    if (!ativo) return;

    const reduzir =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduzir) {
      setValor(alvo);
      anterior.current = alvo;
      return;
    }

    const de = anterior.current;
    let inicio = null;
    let quadro;

    const passo = (agora) => {
      if (inicio === null) inicio = agora;
      const progresso = Math.min((agora - inicio) / duracao, 1);
      const suave = 1 - Math.pow(1 - progresso, 3);
      const atual = de + (alvo - de) * suave;

      setValor(atual);
      anterior.current = atual;

      if (progresso < 1) quadro = requestAnimationFrame(passo);
    };

    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, ativo, duracao]);

  return valor;
}

/* ------------------------------------------------------------------ */
/* Componentes auxiliares                                              */
/* ------------------------------------------------------------------ */

function acompanharMouse(evento) {
  const alvo = evento.currentTarget;
  const caixa = alvo.getBoundingClientRect();
  alvo.style.setProperty("--mx", `${evento.clientX - caixa.left}px`);
  alvo.style.setProperty("--my", `${evento.clientY - caixa.top}px`);
}

function criarOndulacao(evento) {
  const botao = evento.currentTarget;
  const caixa = botao.getBoundingClientRect();
  const tamanho = Math.max(caixa.width, caixa.height);
  const onda = document.createElement("span");
  onda.className = "v-onda";
  onda.style.width = onda.style.height = `${tamanho}px`;
  onda.style.left = `${evento.clientX - caixa.left - tamanho / 2}px`;
  onda.style.top = `${evento.clientY - caixa.top - tamanho / 2}px`;
  botao.appendChild(onda);
  setTimeout(() => onda.remove(), 700);
}

function AtividadeRecente({ atividades = [] }) {
  const [filtro, setFiltro] = useState("todas");

  const filtros = [
    { id: "todas", rotulo: "Todas" },
    { id: "relatorio", rotulo: "Relatórios" },
    { id: "lancamento", rotulo: "Lançamentos" },
  ];

  const lista = atividades.filter((a) => filtro === "todas" || a.tipo === filtro);

  return (
    <article
      onMouseMove={acompanharMouse}
      className="v-spot v-card-brilho h-full min-w-0 rounded-2xl border border-[#DAD7CD]/80 bg-white/85 p-5 shadow-sm transition-shadow duration-300 hover:shadow-lg hover:shadow-[#344E41]/5 dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 sm:p-6"
    >
      <div className="mb-6 flex flex-col gap-4 @min-[520px]:flex-row @min-[520px]:items-start @min-[520px]:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-[#273B31] dark:text-[#E5EDE5]">
            Atividade recente
          </h2>
          <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
            O que a plataforma atualizou na sua empresa
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar atividades"
          className="flex w-full shrink-0 gap-1 rounded-xl bg-[#F2F4EF] p-1 dark:bg-[#233229] @min-[520px]:w-auto"
        >
          {filtros.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filtro === item.id}
              onClick={() => setFiltro(item.id)}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-300 @min-[520px]:flex-none ${
                filtro === item.id
                  ? "bg-white text-[#344E41] shadow-sm dark:bg-[#344E41] dark:text-[#E5EDE5]"
                  : "text-[#788579] hover:text-[#344E41] dark:text-[#B1BEB2] dark:hover:text-[#E5EDE5]"
              }`}
            >
              {item.rotulo}
            </button>
          ))}
        </div>
      </div>

      <ol key={filtro} className="relative space-y-5">
        <span className="absolute bottom-2 left-[19px] top-2 w-px bg-[#DAD7CD] dark:bg-[#344E41]" />

        {lista.length === 0 && (
          <li className="relative pl-14 text-sm text-[#788579] dark:text-[#B1BEB2]">
            Nenhuma atividade encontrada no período.
          </li>
        )}
        {lista.map((item, i) => {
          const IconeItem =
            item.tipo === "relatorio"
              ? FileText
              : item.titulo?.toLowerCase().includes("receita")
              ? ArrowUpRight
              : ArrowDownRight;
          return (
            <li
              key={`${item.id ?? i}-${item.titulo}`}
              className="v-troca relative flex items-start gap-4"
              style={{ animationDelay: `${i * 90}ms` }}
            >
              <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DAD7CD] bg-white text-[#588157] dark:border-[#344E41] dark:bg-[#1C2920] dark:text-[#A3B18A]">
                <IconeItem size={17} />
                {i === 0 && (
                  <span className="v-ping absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-[#588157]" />
                )}
              </span>

              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <p className="min-w-0 break-words text-sm font-semibold text-[#273B31] dark:text-[#E5EDE5]">
                    {item.titulo}
                  </p>
                  <span className="shrink-0 text-xs text-[#89958B] dark:text-[#91A093]">
                    {item.data
                      ? new Date(`${item.data}T12:00:00`).toLocaleDateString("pt-BR")
                      : "—"}
                  </span>
                </div>
                <p className="mt-0.5 break-words text-sm text-[#66756A] dark:text-[#B1BEB2]">
                  {item.detalhe}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

function Revelar({ children, atraso = 0, className = "", id }) {
  const [ref, visivel] = useRevelar();

  return (
    <div
      ref={ref}
      id={id}
      className={`transform-gpu transition-[opacity,transform] duration-700 ease-out ${className}`}
      style={{
        "--atraso": `${atraso}ms`,
        transitionDelay: `${atraso}ms`,
        opacity: visivel ? 1 : 0,
        transform: visivel ? "translateY(0)" : "translateY(24px)",
      }}
    >
      {typeof children === "function" ? children(visivel) : children}
    </div>
  );
}

function Sparkline({ valores, atraso }) {
  if (!valores?.length) return null;
  const maximo = Math.max(...valores);
  const minimo = Math.min(...valores);
  const faixa = maximo - minimo || 1;

  const pontos = valores.map((v, i) => {
    const x = valores.length === 1 ? 50 : (i / (valores.length - 1)) * 100;
    const y = 24 - ((v - minimo) / faixa) * 20;
    return [x, y];
  });

  const linha = pontos.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  const area = `${linha} L100 28 L0 28 Z`;

  return (
    <svg
      viewBox="0 0 100 28"
      preserveAspectRatio="none"
      className="mt-4 h-8 w-full"
      aria-hidden="true"
    >
      <path
        d={area}
        className="v-spark-area fill-[#588157]/10 dark:fill-[#A3B18A]/10"
        style={{ "--atraso": `${atraso}ms`, transitionDelay: `${atraso}ms` }}
      />
      <path
        d={linha}
        pathLength="1"
        fill="none"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="v-spark stroke-[#588157] dark:stroke-[#A3B18A]"
        style={{ "--atraso": `${atraso}ms`, transitionDelay: `${atraso}ms` }}
      />
    </svg>
  );
}

function CartaoIndicador({ item, indice, formatarMoeda }) {
  const [ref, visivel] = useRevelar();
  const Icone = item.icone;
  const atraso = indice * 110;

  const animado = useContador(item.numero, visivel);

  const texto =
    item.tipo === "moeda"
      ? formatarMoeda(animado)
      : item.numero === null
      ? "—"
      : `${animado.toFixed(1).replace(".", ",")}%`;

  return (
    <article
      ref={ref}
      onMouseMove={acompanharMouse}
      className="v-spot v-card-brilho group relative min-w-0 transform-gpu overflow-hidden rounded-2xl border border-[#DAD7CD]/80 bg-white/80 p-5 shadow-sm transition-[opacity,transform,box-shadow,border-color] duration-700 ease-out hover:border-[#A3B18A] hover:shadow-lg hover:shadow-[#344E41]/5 dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 dark:hover:border-[#588157]"
      style={{
        "--atraso": `${atraso}ms`,
        transitionDelay: `${atraso}ms`,
        opacity: visivel ? 1 : 0,
        transform: visivel ? "translateY(0)" : "translateY(24px)",
      }}
    >
      <div className="absolute bottom-0 left-0 h-1 w-full origin-left scale-x-0 bg-gradient-to-r from-[#344E41] via-[#588157] to-[#A3B18A] transition-transform duration-300 group-hover:scale-x-100" />

      <div className="mb-5 flex items-start justify-between gap-2">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8EDE4] text-[#344E41] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 dark:bg-[#293B2E] dark:text-[#A3B18A]">
          <Icone size={21} strokeWidth={1.8} />
        </div>

        <span
          className={`flex min-w-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
            item.positivo
              ? "bg-[#E6F0E4] text-[#3D7145] dark:bg-[#293F2D] dark:text-[#A3D19B]"
              : "bg-[#F5E9DF] text-[#A45B35] dark:bg-[#453126] dark:text-[#E6B18F]"
          }`}
        >
          {item.positivo ? (
            <ArrowUpRight
              size={14}
              className="shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          ) : (
            <ArrowDownRight
              size={14}
              className="shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
            />
          )}
          <span className="truncate">{item.variacao}</span>
        </span>
      </div>

      <p className="text-sm font-medium text-[#66756A] dark:text-[#B1BEB2]">{item.titulo}</p>

      <p className="mt-2 break-words text-xl font-semibold tabular-nums tracking-tight text-[#273B31] dark:text-[#E5EDE5] @min-[530px]:text-2xl @min-[1500px]:text-3xl">
        {texto}
      </p>

      <p className="mt-2 text-xs leading-5 text-[#89958B] dark:text-[#91A093]">
        {item.descricao}
      </p>

      <Sparkline valores={item.serie} atraso={atraso + 400} />
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Configuração e transformação dos dados reais                        */
/* ------------------------------------------------------------------ */
const OPCOES_PERIODOS = [
  "Últimos 30 dias",
  "Últimos 3 meses",
  "Últimos 6 meses",
  "Últimos 12 meses",
];
const coresCustos = ["#344E41", "#588157", "#7E9971", "#A3B18A", "#C8D5B9"];
const numero = (valor) => Number(valor) || 0;

const formatarEixo = (valor) =>
  Math.abs(valor) >= 1000 ? `${Math.round(valor / 1000)} mil` : String(Math.round(valor));

function obterToken() {
  if (typeof window === "undefined") return null;
  return (
    sessionStorage.getItem("visora-token") ||
    localStorage.getItem("visora-token") ||
    sessionStorage.getItem("token") ||
    localStorage.getItem("token")
  );
}

function percentualVariacao(valor, pontos = false) {
  if (valor === null || valor === undefined || !Number.isFinite(Number(valor)))
    return "Sem histórico para comparação";
  const n = Number(valor);
  return `${n > 0 ? "+" : ""}${n.toFixed(1).replace(".", ",")}${pontos ? " p.p." : "%"}`;
}

function criarInsights(analises) {
  if (!analises)
    return [
      {
        titulo: "Aguardando dados financeiros",
        texto: "Seus resultados financeiros aparecerão aqui assim que estiverem disponíveis.",
      },
    ];
  const r = analises.resumo || {};
  const custos = analises.dadosCustos || [];
  const principal = custos[0];
  const pendentes = analises.pendentes || {};
  return [
    {
      titulo:
        numero(r.receita) > 0
          ? "Receitas registradas no período"
          : "Nenhuma receita realizada no período",
      texto:
        numero(r.receita) > 0
          ? `Foram registrados R$ ${numero(r.receita).toLocaleString("pt-BR", {
              minimumFractionDigits: 2,
            })} em receitas realizadas.`
          : "Registre recebimentos para acompanhar os resultados financeiros.",
    },
    {
      titulo:
        numero(r.lucro) >= 0
          ? "Resultado do período não negativo"
          : "Atenção ao resultado do período",
      texto: `O resultado financeiro realizado foi de R$ ${numero(r.lucro).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
      })}.`,
    },
    {
      titulo: principal ? `Maior categoria: ${principal.nome}` : "Sem distribuição de despesas",
      texto: principal
        ? `Esta categoria representa ${numero(principal.percentual)
            .toFixed(1)
            .replace(".", ",")}% das despesas categorizadas no período.`
        : "Não há despesas realizadas categorizadas para este período.",
    },
    {
      titulo: "Compromissos financeiros do período",
      texto: `Há R$ ${numero(pendentes.receber).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} a receber e R$ ${numero(pendentes.pagar).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} a pagar, considerando os vencimentos do período selecionado.`,
    },
  ];
}

function criarRelatorios(analises, formatarMoeda) {
  const r = analises?.resumo || {};
  const v = analises?.variacao || {};
  const custos = analises?.dadosCustos || [];
  const patrimonio = analises?.patrimonio || {};
  const contas = analises?.contas || {};
  const pendentes = analises?.pendentes || {};
  const comparacao = analises?.comparacao || {};
  const atividades = analises?.atividades || [];
  const linha = (rotulo, valor, destaque = false) => ({ rotulo, valor, destaque });
  const valorTipo = (tipo) => numero(patrimonio[tipo]?.total);
  const ativos = valorTipo("ativo");
  const bens = valorTipo("patrimonio");
  const investimentos = valorTipo("investimento");
  const emprestimos = valorTipo("emprestimo");
  const totalBens = ativos + bens + investimentos;
  const lucro = numero(r.lucro);
  const margem =
    r.margem == null ? "Não calculável" : `${numero(r.margem).toFixed(1).replace(".", ",")}%`;
  const categorias = custos.length
    ? custos.map((c) =>
        linha(
          `${c.nome} (${numero(c.percentual).toFixed(1).replace(".", ",")}%)`,
          formatarMoeda(numero(c.valor))
        )
      )
    : [linha("Categorias com despesas", "Nenhuma no período")];

  return [
    {
      titulo: "Resumo de resultado",
      descricao: "Receitas e despesas realizadas (não é DRE contábil)",
      detalhe: "Resultado do período selecionado",
      atualizado: "Período selecionado",
      icone: FileText,
      linhas: [
        linha("Receitas realizadas", formatarMoeda(numero(r.receita))),
        linha("(-) Despesas realizadas", formatarMoeda(numero(r.despesa))),
        linha("(=) Resultado financeiro", formatarMoeda(lucro), true),
        linha("Margem do resultado", margem),
        linha("Receitas a receber no período", formatarMoeda(numero(pendentes.receber))),
        linha("Despesas a pagar no período", formatarMoeda(numero(pendentes.pagar))),
      ],
    },
    {
      titulo: "Posição patrimonial cadastrada",
      descricao: "Bens, investimentos e empréstimos (não é balanço contábil)",
      detalhe: "Registros patrimoniais da empresa",
      atualizado: "Período selecionado",
      icone: Landmark,
      linhas: [
        linha("Ativos cadastrados", formatarMoeda(ativos)),
        linha("Patrimônio cadastrado", formatarMoeda(bens)),
        linha("Investimentos cadastrados", formatarMoeda(investimentos)),
        linha("Total de bens e aplicações", formatarMoeda(totalBens), true),
        linha("Empréstimos registrados", formatarMoeda(emprestimos)),
      ],
    },
    {
      titulo: "Fluxo financeiro realizado",
      descricao: "Recebimentos e pagamentos registrados",
      detalhe: "Movimentações do período",
      atualizado: "Período selecionado",
      icone: Wallet,
      linhas: [
        linha("Entradas realizadas", formatarMoeda(numero(r.receita))),
        linha("Saídas realizadas", formatarMoeda(numero(r.despesa))),
        linha("Resultado do período", formatarMoeda(lucro), true),
        linha("Recebimentos pendentes", formatarMoeda(numero(pendentes.receber))),
        linha("Pagamentos pendentes", formatarMoeda(numero(pendentes.pagar))),
      ],
    },
    {
      titulo: "Resumo de registros",
      descricao: "Contas e lançamentos (não é balancete contábil)",
      detalhe: "Registros financeiros da empresa",
      atualizado: "Período selecionado",
      icone: ReceiptText,
      linhas: [
        linha("Contas bancárias cadastradas", String(numero(contas.quantidade))),
        linha("Soma dos saldos iniciais", formatarMoeda(numero(contas.saldoInicial))),
        linha("Atividades recentes retornadas", String(atividades.length)),
        linha("Categorias com saídas no período", String(custos.length), true),
        linha(
          "Lançamentos realizados no período",
          String(numero(comparacao.quantidadeLancamentosAtual))
        ),
        linha(
          "Lançamentos no período anterior",
          String(numero(comparacao.quantidadeLancamentosAnterior))
        ),
      ],
    },
    {
      titulo: "Demonstrativo de despesas",
      descricao: "Distribuição por categoria",
      detalhe: "Categorias de saídas realizadas",
      atualizado: "Período selecionado",
      icone: CircleDollarSign,
      linhas: [
        ...categorias,
        linha("Total de despesas realizadas", formatarMoeda(numero(r.despesa)), true),
      ],
    },
    {
      titulo: "Indicadores financeiros",
      descricao: "Métricas calculadas com dados realizados",
      detalhe: "Resultado e crescimento",
      atualizado: "Período selecionado",
      icone: Activity,
      linhas: [
        linha("Margem do período", margem, true),
        linha("Variação da receita", percentualVariacao(v.receita)),
        linha("Variação das despesas", percentualVariacao(v.despesa)),
        linha("Variação do resultado", percentualVariacao(v.lucro)),
        linha("Variação da margem", percentualVariacao(v.margem, true)),
        linha(
          "Histórico do período anterior",
          comparacao.possuiHistoricoAnterior
            ? "Com lançamentos registrados"
            : "Sem lançamentos registrados"
        ),
      ],
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function PlataformaPaginaAnalise() {
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarSincronizada, setSidebarSincronizada] = useState(false);
  const [animarMargemAoClicar, setAnimarMargemAoClicar] = useState(false);

  useEffect(() => {
    const ativarAnimacao = () => setAnimarMargemAoClicar(true);
    window.addEventListener("visora-sidebar-alterada", ativarAnimacao);
    return () => window.removeEventListener("visora-sidebar-alterada", ativarAnimacao);
  }, []);

  useEffect(() => {
    const sincronizarSidebar = () => {
      const atual = localStorage.getItem("visora-sidebar-collapsed");
      const antigo = localStorage.getItem("visora-sidebar-recolhida");
      const valor = atual !== null ? atual : antigo;
      setCollapsed(window.innerWidth < 768 ? true : valor !== null ? valor === "true" : false);
      setSidebarSincronizada(true);
    };

    sincronizarSidebar();
    window.addEventListener("storage", sincronizarSidebar);
    window.addEventListener("visora-sidebar-alterada", sincronizarSidebar);
    window.addEventListener("visora-sidebar-change", sincronizarSidebar);
    return () => {
      window.removeEventListener("storage", sincronizarSidebar);
      window.removeEventListener("visora-sidebar-alterada", sincronizarSidebar);
      window.removeEventListener("visora-sidebar-change", sincronizarSidebar);
    };
  }, []);

  const alterarSidebar = useCallback((valor) => {
    setCollapsed((anterior) => {
      const proximo = typeof valor === "function" ? valor(anterior) : valor;
      if (typeof window !== "undefined" && window.innerWidth >= 768) {
        localStorage.setItem("visora-sidebar-collapsed", String(proximo));
        localStorage.setItem("visora-sidebar-recolhida", String(proximo));
      }
      return proximo;
    });
  }, []);

  const [periodo, setPeriodo] = useState("Últimos 6 meses");
  const [relatorioAberto, setRelatorioAberto] = useState(null);
  const [custoAtivo, setCustoAtivo] = useState(null);
  const [insightAtual, setInsightAtual] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const botaoFecharRef = useRef(null);

  const [analises, setAnalises] = useState(null);
  const [erroAnalises, setErroAnalises] = useState("");

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      setCarregando(true);
      setErroAnalises("");
      setAnalises(null);
      try {
        const token = obterToken();
        if (!token) throw new Error("Sessão não encontrada. Faça login novamente.");
        const resposta = await buscarAnalisesFinanceiras(token, periodo);
        if (!ativo) return;
        if (!resposta?.sucesso || !resposta?.analises)
          throw new Error(resposta?.mensagem || "Não foi possível carregar as análises.");
        setAnalises(resposta.analises);
      } catch (erro) {
        if (ativo) setErroAnalises(erro?.message || "Falha ao consultar os dados financeiros.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    carregar();
    return () => {
      ativo = false;
    };
  }, [periodo, tentativa]);

  const trocarPeriodo = (novo) => {
    setRelatorioAberto(null);
    setPeriodo(novo);
  };

  const formatarMoeda = (valor) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
    }).format(numero(valor));

  const dados = analises?.dados || [];
  const desempenho = analises?.desempenho || [];
  const variacao = analises?.variacao || {};
  const dadosCustos = analises?.dadosCustos || [];
  const atividades = analises?.atividades || [];
  const pendentes = analises?.pendentes || {};
  const comparacao = analises?.comparacao || {};
  const insights = useMemo(() => criarInsights(analises), [analises]);
  const relatorios = criarRelatorios(analises, formatarMoeda);

  const resumo = useMemo(() => {
    const r = analises?.resumo || {};
    const melhor = dados.length
      ? [...dados].sort(
          (a, b) =>
            numero(b.receitas) - numero(b.despesas) - (numero(a.receitas) - numero(a.despesas))
        )[0]
      : null;
    const valoresDesempenho = desempenho
      .map((d) => d.valor)
      .filter((v) => v != null && Number.isFinite(Number(v)));
    return {
      receita: numero(r.receita),
      despesa: numero(r.despesa),
      lucro: numero(r.lucro),
      margem: r.margem == null ? null : numero(r.margem),
      melhorMes: melhor ? melhor.mes : "—",
      mediaMensal: dados.length ? numero(r.lucro) / dados.length : 0,
      ganhoDesempenho:
        valoresDesempenho.length > 1 ? valoresDesempenho.at(-1) - valoresDesempenho[0] : null,
    };
  }, [analises, dados, desempenho]);

  const indicadores = [
    {
      titulo: "Receita total",
      numero: resumo.receita,
      tipo: "moeda",
      variacao: percentualVariacao(variacao.receita),
      descricao: "em relação ao período anterior",
      positivo: variacao.receita == null ? true : numero(variacao.receita) >= 0,
      icone: Wallet,
      serie: dados.map((d) => numero(d.receitas)),
    },
    {
      titulo: "Despesas totais",
      numero: resumo.despesa,
      tipo: "moeda",
      variacao: percentualVariacao(variacao.despesa),
      descricao: "em relação ao período anterior",
      positivo: variacao.despesa == null ? true : numero(variacao.despesa) <= 0,
      icone: ReceiptText,
      serie: dados.map((d) => numero(d.despesas)),
    },
    {
      titulo: "Resultado financeiro",
      numero: resumo.lucro,
      tipo: "moeda",
      variacao: percentualVariacao(variacao.lucro),
      descricao: "receitas menos despesas realizadas",
      positivo: variacao.lucro == null ? true : numero(variacao.lucro) >= 0,
      icone: TrendingUp,
      serie: dados.map((d) => numero(d.receitas) - numero(d.despesas)),
    },
    {
      titulo: "Margem financeira",
      numero: resumo.margem,
      tipo: "percentual",
      variacao: percentualVariacao(variacao.margem, true),
      descricao: "resultado sobre receitas realizadas",
      positivo: variacao.margem == null ? true : numero(variacao.margem) >= 0,
      icone: ChartNoAxesCombined,
      serie: dados.map((d) =>
        numero(d.receitas)
          ? ((numero(d.receitas) - numero(d.despesas)) / numero(d.receitas)) * 100
          : 0
      ),
    },
  ];

  useEffect(() => {
    const intervalo = setInterval(() => {
      setInsightAtual((atual) => (atual + 1) % insights.length);
    }, 6000);
    return () => clearInterval(intervalo);
  }, [insights.length]);

  useEffect(() => {
    if (!relatorioAberto) return;

    const aoPressionar = (evento) => {
      if (evento.key === "Escape") setRelatorioAberto(null);
    };

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", aoPressionar);
    botaoFecharRef.current?.focus();

    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener("keydown", aoPressionar);
    };
  }, [relatorioAberto]);

  const estiloTooltip = {
    borderRadius: "12px",
    border: "1px solid var(--v-tip-borda)",
    backgroundColor: "var(--v-tip-bg)",
    color: "var(--v-tip-texto)",
    fontSize: "12px",
  };

  const insight = insights[insightAtual % insights.length];
  const semMovimento =
    analises && dados.every((d) => numero(d.receitas) === 0 && numero(d.despesas) === 0);

  return (
    <div className="v-pagina-analise v-fundo-animado relative flex min-h-screen flex-col overflow-x-clip bg-[#F2F2F2] text-[#273B31] transition-colors duration-300 dark:bg-[#111A14] dark:text-[#E5EDE5]">
      {/* Camada decorativa contida dentro da altura da página */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.18] [background-image:radial-gradient(#7E9971_0.8px,transparent_0.8px)] [background-size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_82%)] dark:opacity-[0.12]" />
        <div className="absolute -right-28 top-[900px] hidden h-80 w-80 rounded-full border border-[#7E9971]/20 dark:border-[#A3B18A]/15 sm:block" />
        <div className="absolute -left-24 top-[1450px] hidden h-64 w-64 rounded-full border border-[#588157]/15 dark:border-[#A3B18A]/10 sm:block" />
        <div className="absolute right-[8%] top-[350px] hidden h-28 w-28 animate-[spin_55s_linear_infinite] rounded-full border border-dashed border-[#7E9971]/20 dark:border-[#A3B18A]/15 md:block" />
        <div className="absolute left-[12%] top-[1120px] h-3 w-3 animate-pulse rounded-full bg-[#7E9971]/35 shadow-[0_0_0_9px_rgba(126,153,113,0.06)]" />
        <div className="absolute right-[18%] top-[1680px] h-2 w-2 animate-pulse rounded-full bg-[#588157]/35 shadow-[0_0_0_8px_rgba(88,129,87,0.06)] [animation-delay:900ms]" />
        <div className="absolute left-[42%] top-[2200px] hidden h-40 w-40 animate-[pulse_8s_ease-in-out_infinite] rounded-full border border-[#A3B18A]/15 md:block" />

        {/* Auras decorativas */}
        <div className="v-flutuar absolute -top-40 left-[20%] h-[430px] w-[430px] rounded-full bg-[#A3B18A]/20 blur-[110px] dark:bg-[#588157]/15" />
        <div className="v-flutuar-2 absolute right-[-140px] top-[480px] h-[380px] w-[380px] rounded-full bg-[#588157]/10 blur-[100px] dark:bg-[#588157]/10" />
        <div className="v-flutuar absolute bottom-0 left-[25%] h-[400px] w-[400px] rounded-full bg-[#A3B18A]/15 blur-[120px] dark:bg-[#7E9971]/10" />

        {/* Linhas curvas decorativas */}
        <svg
          className="absolute right-0 top-0 hidden h-[1800px] w-[650px] opacity-40 lg:block"
          viewBox="0 0 650 1800"
          fill="none"
        >
          <path
            d="M650 30C500 30 500 170 350 170S200 310 50 310"
            pathLength="1"
            stroke="#7E9971"
            strokeWidth="1"
            className="v-linha"
            style={{ "--atraso": "200ms" }}
          />
          <path
            d="M650 70C520 70 520 210 370 210S220 350 70 350"
            pathLength="1"
            stroke="#A3B18A"
            strokeWidth="1"
            className="v-linha"
            style={{ "--atraso": "450ms" }}
          />
          <path
            d="M650 110C540 110 540 250 390 250S240 390 90 390"
            pathLength="1"
            stroke="#588157"
            strokeWidth="1"
            className="v-linha"
            style={{ "--atraso": "700ms" }}
          />
          <path
            d="M650 560C510 560 510 700 365 700S220 840 65 840"
            pathLength="1"
            stroke="#7E9971"
            strokeWidth="1"
            className="v-linha"
            style={{ "--atraso": "900ms" }}
          />
          <path
            d="M650 610C530 610 530 750 385 750S240 890 85 890"
            pathLength="1"
            stroke="#A3B18A"
            strokeWidth="0.9"
            className="v-linha"
            style={{ "--atraso": "1100ms" }}
          />
          <path
            d="M650 1040C520 1040 520 1180 375 1180S230 1320 75 1320"
            pathLength="1"
            stroke="#588157"
            strokeWidth="1"
            className="v-linha"
            style={{ "--atraso": "1300ms" }}
          />
          <path
            d="M650 1090C540 1090 540 1230 395 1230S250 1370 95 1370"
            pathLength="1"
            stroke="#A3B18A"
            strokeWidth="0.9"
            className="v-linha"
            style={{ "--atraso": "1500ms" }}
          />
          <circle cx="365" cy="700" r="4" fill="#7E9971" className="v-ponto" style={{ "--atraso": "1700ms" }} />
          <circle cx="385" cy="750" r="3" fill="#A3B18A" className="v-ponto" style={{ "--atraso": "1900ms" }} />
          <circle cx="375" cy="1180" r="4" fill="#588157" className="v-ponto" style={{ "--atraso": "2100ms" }} />
          <circle cx="395" cy="1230" r="3" fill="#A3B18A" className="v-ponto" style={{ "--atraso": "2300ms" }} />
          <circle cx="350" cy="170" r="4" fill="#588157" className="v-ponto" style={{ "--atraso": "1400ms" }} />
          <circle cx="370" cy="210" r="3" fill="#A3B18A" className="v-ponto" style={{ "--atraso": "1650ms" }} />
          <circle cx="390" cy="250" r="4" fill="#7E9971" className="v-ponto" style={{ "--atraso": "1900ms" }} />
          <path
            d="M640 390C500 390 500 500 360 500S220 610 80 610"
            pathLength="1"
            stroke="#A3B18A"
            strokeWidth="0.8"
            className="v-linha"
            style={{ "--atraso": "1750ms" }}
          />
          <path
            d="M650 430C520 430 520 540 380 540S240 650 100 650"
            pathLength="1"
            stroke="#588157"
            strokeWidth="0.8"
            className="v-linha"
            style={{ "--atraso": "1950ms" }}
          />
          <path
            d="M650 880C510 880 510 990 370 990S230 1100 90 1100"
            pathLength="1"
            stroke="#7E9971"
            strokeWidth="0.9"
            className="v-linha"
            style={{ "--atraso": "2150ms" }}
          />
          <path
            d="M650 930C530 930 530 1040 390 1040S250 1150 110 1150"
            pathLength="1"
            stroke="#A3B18A"
            strokeWidth="0.8"
            className="v-linha"
            style={{ "--atraso": "2350ms" }}
          />
          <circle cx="360" cy="500" r="3.5" fill="#A3B18A" className="v-ponto" style={{ "--atraso": "2450ms" }} />
          <circle cx="380" cy="540" r="3" fill="#588157" className="v-ponto" style={{ "--atraso": "2600ms" }} />
          <circle cx="370" cy="990" r="3.5" fill="#7E9971" className="v-ponto" style={{ "--atraso": "2750ms" }} />
          <circle cx="390" cy="1040" r="3" fill="#A3B18A" className="v-ponto" style={{ "--atraso": "2900ms" }} />
          <circle cx="520" cy="1510" r="34" stroke="#7E9971" strokeOpacity="0.22" strokeWidth="1" />
          <circle cx="520" cy="1510" r="20" stroke="#A3B18A" strokeOpacity="0.28" strokeWidth="1" />
          <circle cx="520" cy="1510" r="3" fill="#588157" className="v-ponto" style={{ "--atraso": "3100ms" }} />
        </svg>
      </div>

      <SidebarPlataforma collapsed={collapsed} setCollapsed={alterarSidebar} />

      <div className="v-barra-scroll" aria-hidden="true" />

      <main
        style={{ visibility: sidebarSincronizada ? "visible" : "hidden" }}
        className={`relative z-10 ml-[70px] flex min-w-0 flex-1 flex-col pt-6 sm:pt-8 md:ml-[82px] ${
          animarMargemAoClicar ? "transition-[margin-left] duration-300 ease-in-out" : "transition-none"
        } ${collapsed ? "lg:ml-[82px]" : "lg:ml-[270px]"}`}
      >
        <div className="@container mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-3 sm:px-5 lg:px-8">
          {/* Cabeçalho */}
          <header className="mb-8 flex min-w-0 flex-col justify-between gap-5 sm:mb-9 @min-[1050px]:flex-row @min-[1050px]:items-end">
            <div className="min-w-0">
              <nav
                aria-label="Você está em"
                className="v-entrada mb-3 flex flex-wrap items-center gap-2 text-sm font-medium text-[#588157] dark:text-[#A3B18A]"
                style={{ "--atraso": "50ms" }}
              >
                <span className="opacity-80">Plataforma</span>
                <ChevronRight size={15} aria-hidden="true" />
                <span aria-current="page">Análises</span>
              </nav>

              <h1
                className="v-entrada relative flex flex-wrap items-baseline gap-x-3 !border-0 !border-l-0 text-3xl font-bold leading-[1.1] tracking-tight text-[#263D32] before:!hidden after:!hidden dark:text-[#E5EDE5] @min-[440px]:text-4xl @min-[750px]:text-5xl @min-[1150px]:text-6xl"
                style={{
                  "--atraso": "150ms",
                  borderLeft: "none",
                  outline: "none",
                  boxShadow: "none",
                }}
              >
                <span>Análises</span>
                <span className="bg-gradient-to-r from-[#A3B18A] to-[#588157] bg-clip-text pb-1 text-transparent">
                  financeiras
                </span>
              </h1>

              <p
                className="v-entrada mt-2 max-w-xl text-sm leading-6 text-[#66756A] dark:text-[#B1BEB2] sm:text-base"
                style={{ "--atraso": "280ms" }}
              >
                Bem-vinda à Visora. Acompanhe seus resultados e transforme dados em decisões
                mais inteligentes.
              </p>
            </div>

            <div
              className="v-entrada flex w-full min-w-0 items-center @min-[1050px]:w-auto"
              style={{ "--atraso": "380ms" }}
            >
              <div className="relative w-full @min-[1050px]:w-auto">
                <CalendarDays
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#588157] dark:text-[#A3B18A]"
                />

                <select
                  aria-label="Período de análise"
                  value={periodo}
                  onChange={(evento) => trocarPeriodo(evento.target.value)}
                  className="min-h-11 w-full appearance-none rounded-xl border border-[#DAD7CD] bg-white/80 py-2.5 pl-10 pr-10 text-sm font-medium text-[#344E41] outline-none transition hover:border-[#A3B18A] focus:border-[#588157] dark:border-[#344E41] dark:bg-[#1C2920] dark:text-[#E5EDE5] @min-[1050px]:w-auto @min-[1050px]:min-w-[210px]"
                >
                  {OPCOES_PERIODOS.map((opcao) => (
                    <option key={opcao}>{opcao}</option>
                  ))}
                </select>

                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#588157] dark:text-[#A3B18A]"
                />
              </div>
            </div>
          </header>

          {erroAnalises && (
            <div
              role="alert"
              className="mb-6 flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="min-w-0 break-words">
                Não foi possível carregar as informações financeiras: {erroAnalises}
              </span>
              <button
                type="button"
                onClick={() => setTentativa((n) => n + 1)}
                className="shrink-0 rounded-lg border border-red-300 bg-white/70 px-3 py-1.5 text-xs font-medium transition hover:bg-white dark:border-red-900 dark:bg-transparent dark:hover:bg-red-950/50"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {carregando && (
            <>
              <p role="status" className="mb-5 text-sm text-[#66756A] dark:text-[#B1BEB2]">
                Atualizando suas informações financeiras...
              </p>
              <div className="mb-10 grid grid-cols-1 gap-4 @min-[530px]:grid-cols-2 @min-[1100px]:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="v-esqueleto h-44 rounded-2xl" />
                ))}
              </div>
            </>
          )}

          {!carregando && !erroAnalises && semMovimento && (
            <p className="mb-5 rounded-xl border border-[#DAD7CD] bg-white/60 p-4 text-sm text-[#66756A] dark:border-[#344E41] dark:bg-[#1C2920]/60 dark:text-[#B1BEB2]">
              Nenhuma receita ou despesa realizada encontrada neste período.
            </p>
          )}

          {analises && (
            <>
              {/* Indicadores */}
              <section className="mb-10">
                <Revelar className="mb-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-semibold text-[#273B31] dark:text-[#E5EDE5] sm:text-3xl">
                      Visão geral
                    </h2>
                    <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
                      Seus principais indicadores financeiros
                    </p>
                  </div>

                  <span className="hidden shrink-0 items-center gap-2 rounded-full border border-[#DAD7CD] bg-white/60 px-3 py-1.5 text-xs text-[#66756A] dark:border-[#344E41] dark:bg-[#1C2920] dark:text-[#B1BEB2] @min-[700px]:flex">
                    <span className="v-ping relative h-2 w-2 rounded-full bg-[#588157]" />
                    Informações da sua empresa
                  </span>
                </Revelar>

                <div className="grid grid-cols-1 gap-4 @min-[530px]:grid-cols-2 @min-[1100px]:grid-cols-4">
                  {indicadores.map((item, indice) => (
                    <CartaoIndicador
                      key={item.titulo}
                      item={item}
                      indice={indice}
                      formatarMoeda={formatarMoeda}
                    />
                  ))}
                </div>
              </section>

              {/* Compromissos com vencimento no período (não somados ao realizado) */}
              <Revelar className="mb-10">
                <div className="mb-4">
                  <h2 className="text-xl font-semibold text-[#273B31] dark:text-[#E5EDE5] sm:text-2xl">
                    Contas pendentes
                  </h2>
                  <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
                    Valores com vencimento no período selecionado, separados dos pagamentos
                    realizados.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 @min-[530px]:grid-cols-2">
                  {[
                    {
                      titulo: "A receber",
                      valor: pendentes.receber,
                      quantidade: pendentes.quantidadeReceber,
                      Icone: ArrowUpRight,
                      positivo: true,
                    },
                    {
                      titulo: "A pagar",
                      valor: pendentes.pagar,
                      quantidade: pendentes.quantidadePagar,
                      Icone: ArrowDownRight,
                      positivo: false,
                    },
                  ].map(({ titulo, valor, quantidade, Icone, positivo }) => (
                    <article
                      key={titulo}
                      className="flex min-w-0 items-center gap-4 rounded-2xl border border-[#DAD7CD]/80 bg-white/85 p-5 shadow-sm dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 sm:p-6"
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                          positivo
                            ? "bg-[#E6F0E4] text-[#3D7145] dark:bg-[#293F2D] dark:text-[#A3D19B]"
                            : "bg-[#F5E9DF] text-[#A45B35] dark:bg-[#453126] dark:text-[#E6B18F]"
                        }`}
                      >
                        <Icone size={22} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#66756A] dark:text-[#B1BEB2]">
                          {titulo}
                        </p>
                        <p className="mt-1 break-words text-xl font-semibold tabular-nums text-[#273B31] dark:text-[#E5EDE5] sm:text-2xl">
                          {formatarMoeda(valor)}
                        </p>
                        <p className="mt-1 text-xs text-[#788579] dark:text-[#B1BEB2]">
                          {numero(quantidade)}{" "}
                          {numero(quantidade) === 1
                            ? "lançamento pendente"
                            : "lançamentos pendentes"}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
                {!comparacao.possuiHistoricoAnterior && (
                  <p className="mt-3 text-xs text-[#788579] dark:text-[#B1BEB2]">
                    Ainda não há lançamentos realizados no período anterior para algumas
                    comparações.
                  </p>
                )}
              </Revelar>

              {/* Receitas x despesas e distribuição de custos */}
              <section className="mb-6 grid grid-cols-1 gap-6 @min-[1050px]:grid-cols-3">
                <Revelar className="min-w-0 @min-[1050px]:col-span-2">
                  {(visivel) => (
                    <article
                      onMouseMove={acompanharMouse}
                      className="v-spot v-card-brilho h-full min-w-0 rounded-2xl border border-[#DAD7CD]/80 bg-white/85 p-5 shadow-sm transition-all duration-700 ease-out dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 sm:p-6"
                    >
                      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-xl font-semibold text-[#273B31] dark:text-[#E5EDE5] sm:text-2xl">
                            Receitas x despesas
                          </h2>
                          <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
                            Evolução financeira ao longo do período
                          </p>
                        </div>

                        <span
                          key={periodo}
                          className="v-troca rounded-lg bg-[#E8EDE4] px-3 py-1.5 text-xs font-medium text-[#344E41] dark:bg-[#293B2E] dark:text-[#A3B18A]"
                        >
                          {periodo}
                        </span>
                      </div>

                      <div className="mb-5 flex flex-wrap gap-5 text-xs text-[#66756A] dark:text-[#B1BEB2]">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#588157]" />
                          Receitas
                        </span>

                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#A3B18A]" />
                          Despesas
                        </span>
                      </div>

                      <div
                        key={`${periodo}-receitas`}
                        className="v-troca-chart h-[240px] w-full min-w-0 sm:h-[280px]"
                      >
                        {carregando && <div className="v-esqueleto h-full w-full rounded-xl" />}
                        {!carregando && visivel && (
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart
                              key={periodo}
                              data={dados}
                              margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                            >
                              <defs>
                                <linearGradient
                                  id="gradienteReceitasVisora"
                                  x1="0"
                                  y1="0"
                                  x2="0"
                                  y2="1"
                                >
                                  <stop offset="0%" stopColor="#588157" stopOpacity={0.25} />
                                  <stop offset="100%" stopColor="#588157" stopOpacity={0} />
                                </linearGradient>

                                <linearGradient
                                  id="gradienteDespesasVisora"
                                  x1="0"
                                  y1="0"
                                  x2="0"
                                  y2="1"
                                >
                                  <stop offset="0%" stopColor="#A3B18A" stopOpacity={0.2} />
                                  <stop offset="100%" stopColor="#A3B18A" stopOpacity={0} />
                                </linearGradient>
                              </defs>

                              <CartesianGrid
                                strokeDasharray="3 5"
                                vertical={false}
                                stroke="#DAD7CD"
                                opacity={0.5}
                              />

                              <XAxis
                                dataKey="mes"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "#89958B", fontSize: 12 }}
                                dy={10}
                                minTickGap={12}
                              />

                              <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "#89958B", fontSize: 11 }}
                                tickFormatter={formatarEixo}
                              />

                              <Tooltip
                                formatter={(valor, nome) => [
                                  formatarMoeda(Number(valor)),
                                  nome === "receitas" ? "Receitas" : "Despesas",
                                ]}
                                contentStyle={estiloTooltip}
                                labelStyle={{ color: "var(--v-tip-texto)" }}
                              />

                              <Area
                                type="monotone"
                                dataKey="receitas"
                                name="receitas"
                                stroke="#588157"
                                strokeWidth={2.5}
                                fill="url(#gradienteReceitasVisora)"
                                activeDot={{ r: 5, fill: "#588157" }}
                                animationBegin={150}
                                animationDuration={1500}
                                animationEasing="ease-out"
                              />

                              <Area
                                type="monotone"
                                dataKey="despesas"
                                name="despesas"
                                stroke="#A3B18A"
                                strokeWidth={2.5}
                                fill="url(#gradienteDespesasVisora)"
                                activeDot={{ r: 5, fill: "#A3B18A" }}
                                animationBegin={450}
                                animationDuration={1500}
                                animationEasing="ease-out"
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        )}
                      </div>

                      {/* Resumo do período */}
                      <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#DAD7CD]/70 pt-5 dark:border-[#344E41] @min-[660px]:grid-cols-3">
                        {[
                          { rotulo: "Melhor resultado", valor: resumo.melhorMes },
                          {
                            rotulo: "Resultado médio por período",
                            valor: formatarMoeda(resumo.mediaMensal),
                          },
                          {
                            rotulo: "Resultado acumulado",
                            valor: formatarMoeda(resumo.lucro),
                          },
                        ].map((info, i) => (
                          <div
                            key={`${periodo}-${info.rotulo}`}
                            className="v-troca min-w-0 rounded-xl bg-[#F2F4EF] px-4 py-3 dark:bg-[#233229]"
                            style={{ animationDelay: `${i * 90}ms` }}
                          >
                            <p className="text-xs text-[#788579] dark:text-[#B1BEB2]">
                              {info.rotulo}
                            </p>
                            <p className="mt-1 break-words text-sm font-semibold tabular-nums text-[#273B31] dark:text-[#E5EDE5]">
                              {info.valor}
                            </p>
                          </div>
                        ))}
                      </div>
                    </article>
                  )}
                </Revelar>

                {/* Distribuição de custos */}
                <Revelar atraso={120} className="min-w-0">
                  {(visivel) => (
                    <article
                      onMouseMove={acompanharMouse}
                      className="v-spot v-card-brilho h-full min-w-0 rounded-2xl border border-[#DAD7CD]/80 bg-white/85 p-5 shadow-sm transition-all duration-700 ease-out dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 sm:p-6"
                    >
                      <div className="mb-2">
                        <h2 className="text-lg font-semibold text-[#273B31] dark:text-[#E5EDE5]">
                          Distribuição de custos
                        </h2>
                        <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
                          Participação por categoria
                        </p>
                      </div>

                      <div className="relative mx-auto h-[225px] max-w-[280px]">
                        {visivel && dadosCustos.length > 0 && (
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={dadosCustos}
                                dataKey="valor"
                                nameKey="nome"
                                cx="50%"
                                cy="50%"
                                innerRadius={62}
                                outerRadius={88}
                                paddingAngle={4}
                                stroke="none"
                                animationBegin={200}
                                animationDuration={1300}
                                onMouseEnter={(_, indice) => setCustoAtivo(indice)}
                                onMouseLeave={() => setCustoAtivo(null)}
                              >
                                {dadosCustos.map((item, indice) => (
                                  <Cell
                                    key={item.nome}
                                    fill={coresCustos[indice % coresCustos.length]}
                                    fillOpacity={
                                      custoAtivo === null || custoAtivo === indice ? 1 : 0.35
                                    }
                                    style={{
                                      transition: "fill-opacity 0.25s ease",
                                      outline: "none",
                                    }}
                                  />
                                ))}
                              </Pie>
                            </PieChart>
                          </ResponsiveContainer>
                        )}

                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-xs text-[#788579] dark:text-[#B1BEB2]">
                            Distribuição
                          </span>
                          <span className="mt-1 text-2xl font-semibold tabular-nums text-[#273B31] dark:text-[#E5EDE5]">
                            {dadosCustos.length ? "100%" : "0%"}
                          </span>
                        </div>
                      </div>

                      {dadosCustos.length === 0 && (
                        <p className="mt-3 text-center text-sm text-[#788579] dark:text-[#B1BEB2]">
                          Sem despesas categorizadas neste período.
                        </p>
                      )}

                      <div className="mt-2 space-y-3">
                        {dadosCustos.map((item, indice) => (
                          <div
                            key={item.nome}
                            onMouseEnter={() => setCustoAtivo(indice)}
                            onMouseLeave={() => setCustoAtivo(null)}
                            className={`cursor-default rounded-lg px-2 py-1.5 transition-all duration-300 ${
                              custoAtivo === null || custoAtivo === indice
                                ? "opacity-100"
                                : "opacity-40"
                            } ${custoAtivo === indice ? "bg-[#F2F4EF] dark:bg-[#233229]" : ""}`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: coresCustos[indice % coresCustos.length],
                                  }}
                                />
                                <span className="truncate text-sm text-[#66756A] dark:text-[#B1BEB2]">
                                  {item.nome}
                                </span>
                              </div>

                              <span className="shrink-0 text-sm font-semibold text-[#344E41] dark:text-[#E5EDE5]">
                                {numero(item.percentual).toFixed(1).replace(".", ",")}%
                              </span>
                            </div>

                            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#E8EDE4] dark:bg-[#293B2E]">
                              <div
                                className="h-full rounded-full transition-[width] duration-[1200ms] ease-out"
                                style={{
                                  width: visivel ? `${numero(item.percentual)}%` : "0%",
                                  backgroundColor: coresCustos[indice % coresCustos.length],
                                  transitionDelay: `${300 + indice * 120}ms`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </article>
                  )}
                </Revelar>
              </section>

              {/* Desempenho */}
              <Revelar className="mb-10">
                {(visivel) => (
                  <article
                    onMouseMove={acompanharMouse}
                    className="v-spot v-card-brilho min-w-0 rounded-2xl border border-[#DAD7CD]/80 bg-white/85 p-5 shadow-sm transition-all duration-700 ease-out dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 sm:p-6"
                  >
                    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold text-[#273B31] dark:text-[#E5EDE5]">
                          Índice de desempenho
                        </h2>
                        <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
                          Acompanhamento dos resultados no período
                        </p>
                      </div>

                      <div
                        key={`${periodo}-ganho`}
                        className="v-troca flex items-center gap-2 rounded-xl bg-[#E8EDE4] px-3 py-2 dark:bg-[#293B2E]"
                      >
                        <TrendingUp size={17} className="text-[#588157] dark:text-[#A3B18A]" />
                        <span className="text-sm font-semibold text-[#344E41] dark:text-[#A3B18A]">
                          {resumo.ganhoDesempenho == null
                            ? "Sem comparação"
                            : `${resumo.ganhoDesempenho > 0 ? "+" : ""}${resumo.ganhoDesempenho
                                .toFixed(1)
                                .replace(".", ",")} p.p.`}
                        </span>
                      </div>
                    </div>

                    <div
                      key={`${periodo}-desempenho`}
                      className="v-troca-chart h-[220px] w-full min-w-0 sm:h-[250px]"
                    >
                      {carregando && <div className="v-esqueleto h-full w-full rounded-xl" />}
                      {!carregando && visivel && (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            key={periodo}
                            data={desempenho}
                            margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 5"
                              vertical={false}
                              stroke="#DAD7CD"
                              opacity={0.5}
                            />

                            <XAxis
                              dataKey="mes"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: "#89958B", fontSize: 12 }}
                              dy={10}
                              minTickGap={12}
                            />

                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: "#89958B", fontSize: 11 }}
                              domain={[0, 100]}
                            />

                            <Tooltip
                              formatter={(valor) => [`${valor} pontos`, "Desempenho"]}
                              contentStyle={estiloTooltip}
                              cursor={{ fill: "#A3B18A", fillOpacity: 0.12 }}
                            />

                            <Bar
                              dataKey="valor"
                              name="Desempenho"
                              fill="#588157"
                              radius={[7, 7, 0, 0]}
                              maxBarSize={42}
                              animationBegin={150}
                              animationDuration={1100}
                              animationEasing="ease-out"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </article>
                )}
              </Revelar>

              {/* Meta e atividade */}
              <section className="mb-10 grid grid-cols-1 gap-6 @min-[1050px]:grid-cols-3">
                <Revelar className="min-w-0">
                  <article className="h-full min-w-0 rounded-2xl border border-[#DAD7CD]/80 bg-white/85 p-5 shadow-sm dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 sm:p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8EDE4] text-[#344E41] dark:bg-[#293B2E] dark:text-[#A3B18A]">
                        <Target size={21} strokeWidth={1.8} />
                      </span>
                      <h2 className="text-lg font-semibold text-[#273B31] dark:text-[#E5EDE5]">
                        Meta de receita
                      </h2>
                    </div>

                    <p className="mt-4 rounded-xl border border-dashed border-[#DAD7CD] p-4 text-sm leading-6 text-[#788579] dark:border-[#344E41] dark:text-[#B1BEB2]">
                      Meta não configurada. Não é possível calcular o progresso sem um valor de
                      meta cadastrado.
                    </p>

                    <div className="mt-5 border-t border-[#DAD7CD]/70 pt-4 dark:border-[#344E41]">
                      <p className="text-sm text-[#66756A] dark:text-[#B1BEB2]">
                        Receita realizada no período
                      </p>
                      <p className="mt-1 break-words text-2xl font-semibold tabular-nums text-[#273B31] dark:text-[#E5EDE5]">
                        {formatarMoeda(resumo.receita)}
                      </p>
                    </div>
                  </article>
                </Revelar>

                <Revelar className="min-w-0 @min-[1050px]:col-span-2" atraso={120}>
                  <AtividadeRecente atividades={atividades} />
                </Revelar>
              </section>

              {/* Relatórios */}
              <section id="relatorios-visora" className="mb-10 scroll-mt-8">
                <Revelar className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="text-xl font-semibold text-[#273B31] dark:text-[#E5EDE5] sm:text-2xl">
                      Relatórios financeiros
                    </h2>
                    <p className="mt-1 text-sm text-[#788579] dark:text-[#B1BEB2]">
                      Gerados automaticamente a partir dos dados da sua empresa.
                    </p>
                  </div>

                  <span className="flex items-center gap-2 text-sm text-[#788579] dark:text-[#B1BEB2]">
                    <span className="v-ping relative h-2 w-2 rounded-full bg-[#588157]" />
                    {relatorios.length} relatórios financeiros
                  </span>
                </Revelar>

                <div className="grid grid-cols-1 gap-4 @min-[530px]:grid-cols-2 @min-[1050px]:grid-cols-3">
                  {relatorios.map((relatorio, indice) => {
                    const Icone = relatorio.icone;

                    return (
                      <Revelar key={relatorio.titulo} atraso={(indice % 3) * 100} className="h-full">
                        <button
                          type="button"
                          onClick={() => setRelatorioAberto(relatorio)}
                          onMouseMove={acompanharMouse}
                          className="v-spot group relative h-full w-full overflow-hidden rounded-2xl border border-[#DAD7CD]/80 bg-white/80 p-5 text-left transition duration-300 hover:-translate-y-1 hover:border-[#7E9971] hover:shadow-lg hover:shadow-[#344E41]/5 active:scale-[0.98] dark:border-[#344E41]/80 dark:bg-[#1C2920]/90 dark:hover:border-[#588157]"
                        >
                          <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#A3B18A]/10 transition-transform duration-500 group-hover:scale-150 dark:bg-[#588157]/10" />

                          <div className="relative flex items-start justify-between gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E8EDE4] text-[#344E41] transition-all duration-300 group-hover:-rotate-6 group-hover:bg-[#344E41] group-hover:text-white dark:bg-[#293B2E] dark:text-[#A3B18A] dark:group-hover:bg-[#588157]">
                              <Icone size={22} strokeWidth={1.8} />
                            </div>

                            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DAD7CD] text-[#788579] transition-all duration-300 group-hover:rotate-12 group-hover:border-[#588157] group-hover:bg-[#E8EDE4] group-hover:text-[#344E41] dark:border-[#344E41] dark:text-[#B1BEB2] dark:group-hover:bg-[#293B2E] dark:group-hover:text-[#A3B18A]">
                              <ArrowUpRight size={17} />
                            </span>
                          </div>

                          <div className="relative mt-5">
                            <h3 className="font-semibold text-[#273B31] dark:text-[#E5EDE5]">
                              {relatorio.titulo}
                            </h3>

                            <p className="mt-1 text-sm text-[#66756A] dark:text-[#B1BEB2]">
                              {relatorio.descricao}
                            </p>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#DAD7CD]/70 pt-3 text-xs text-[#89958B] dark:border-[#344E41] dark:text-[#91A093]">
                              <span className="flex items-center gap-2">
                                <Eye size={14} className="shrink-0" />
                                {relatorio.detalhe}
                              </span>

                              <span className="flex items-center gap-1.5">
                                <Clock3 size={12} className="shrink-0" />
                                {relatorio.atualizado}
                              </span>
                            </div>
                          </div>
                        </button>
                      </Revelar>
                    );
                  })}
                </div>
              </section>

              {/* Insights */}
              <Revelar className="mb-10">
                <section className="v-insight-painel relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#273B31] via-[#344E41] to-[#588157] p-5 text-white shadow-lg shadow-[#344E41]/10 transition-all duration-700 ease-out sm:p-8">
                  <div className="v-flutuar pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
                  <div className="v-flutuar-2 pointer-events-none absolute -right-2 -top-10 h-44 w-44 rounded-full border border-white/10" />
                  <div className="pointer-events-none absolute bottom-[-70px] right-[30%] h-48 w-48 rounded-full bg-[#A3B18A]/15 blur-3xl" />

                  <div className="relative flex flex-col gap-6 @min-[900px]:flex-row @min-[900px]:items-center @min-[900px]:justify-between">
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                        <Sparkles size={23} className="animate-pulse" />
                      </div>

                      <div className="min-w-0 sm:min-h-[130px]">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D5B9]">
                          Visão inteligente
                        </p>

                        <div key={insightAtual} className="v-troca">
                          <h2 className="text-lg font-semibold sm:text-2xl">{insight.titulo}</h2>
                          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">
                            {insight.texto}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center gap-1">
                          {insights.map((_, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setInsightAtual(i)}
                              aria-label={`Ver insight ${i + 1}`}
                              className="group flex h-5 w-10 items-center"
                            >
                              <span className="block h-1.5 w-full overflow-hidden rounded-full bg-white/20 transition group-hover:bg-white/35">
                                {i === insightAtual && (
                                  <span
                                    key={insightAtual}
                                    className="v-progresso block h-full w-full rounded-full bg-white/80"
                                  />
                                )}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById("relatorios-visora")
                          ?.scrollIntoView({ behavior: "smooth" })
                      }
                      onMouseDown={criarOndulacao}
                      className="v-ondulacao group relative flex w-full shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/20 active:scale-[0.98] @min-[900px]:w-auto"
                    >
                      Explorar relatórios
                      <ArrowRight
                        size={17}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </button>
                  </div>
                </section>
              </Revelar>
            </>
          )}
        </div>

        <div className="mt-auto w-full [&>*]:!mb-0 [&>*]:!pb-6">
          <FooterPlataforma />
        </div>
      </main>

      {/* Modal de prévia do relatório */}
      {relatorioAberto && (
        <div
          className="v-fundo fixed inset-0 z-50 flex items-end justify-center bg-[#111A14]/60 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setRelatorioAberto(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-relatorio-modal"
        >
          <div
            className="v-painel relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#DAD7CD] bg-white shadow-2xl dark:border-[#344E41] dark:bg-[#1C2920] sm:max-w-lg sm:rounded-2xl"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#A3B18A]/20 blur-2xl dark:bg-[#588157]/20" />

            <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#DAD7CD] dark:bg-[#344E41] sm:hidden" />

            {/* Cabeçalho */}
            <div className="relative flex shrink-0 items-start justify-between gap-4 border-b border-[#DAD7CD]/70 p-5 dark:border-[#344E41] sm:p-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E8EDE4] text-[#344E41] dark:bg-[#293B2E] dark:text-[#A3B18A]">
                  {(() => {
                    const IconeModal = relatorioAberto.icone;
                    return <IconeModal size={22} strokeWidth={1.8} />;
                  })()}
                </div>

                <div className="min-w-0">
                  <h3
                    id="titulo-relatorio-modal"
                    className="text-lg font-semibold leading-tight text-[#273B31] dark:text-[#E5EDE5]"
                  >
                    {relatorioAberto.titulo}
                  </h3>
                  <p className="mt-0.5 text-sm text-[#66756A] dark:text-[#B1BEB2]">
                    {relatorioAberto.descricao}
                  </p>
                </div>
              </div>

              <button
                ref={botaoFecharRef}
                type="button"
                onClick={() => setRelatorioAberto(null)}
                aria-label="Fechar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DAD7CD] text-[#788579] transition hover:rotate-90 hover:bg-[#E8EDE4] dark:border-[#344E41] dark:text-[#B1BEB2] dark:hover:bg-[#293B2E]"
              >
                <X size={16} />
              </button>
            </div>

            {/* Conteúdo */}
            <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-2 sm:px-6">
              <div className="divide-y divide-[#DAD7CD]/70 dark:divide-[#344E41]">
                {relatorioAberto.linhas.map((linha, i) => (
                  <div
                    key={`${linha.rotulo}-${i}`}
                    className={`v-linha-item flex items-baseline justify-between gap-4 py-3 ${
                      linha.destaque
                        ? "font-semibold text-[#273B31] dark:text-[#E5EDE5]"
                        : "text-[#66756A] dark:text-[#B1BEB2]"
                    }`}
                    style={{ "--atraso": `${150 + i * 90}ms` }}
                  >
                    <span className="min-w-0 text-sm">{linha.rotulo}</span>
                    <span className="shrink-0 text-right text-sm tabular-nums">{linha.valor}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rodapé */}
            <div className="relative flex shrink-0 flex-col gap-3 border-t border-[#DAD7CD]/70 p-5 dark:border-[#344E41] sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0">
                <span className="flex items-center gap-2 text-xs text-[#788579] dark:text-[#91A093]">
                  <CheckCircle2 size={14} className="shrink-0 text-[#588157] dark:text-[#A3B18A]" />
                  Referência: {periodo}
                </span>
                <p className="mt-1.5 text-xs leading-5 text-[#89958B] dark:text-[#91A093]">
                  Considera os registros financeiros da sua empresa no período selecionado.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setRelatorioAberto(null)}
                className="flex w-full shrink-0 items-center justify-center rounded-xl bg-[#344E41] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#273B31] active:scale-95 dark:bg-[#588157] dark:hover:bg-[#6B9469] sm:w-auto"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
