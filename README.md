# Visora — Plataforma de Gestão e Inteligência Financeira Empresarial

> **Transformando dados contábeis, bancários e comerciais em análise, auditoria, previsão e simulação de cenários para tomada de decisão.**

🔗 **Acesse a plataforma online:** plataformavisora.com.br  
📄 **Documentação completa do projeto:** [Ver documentação em `/docs`](./docs/DOCUMENTACAO_VISORA.pdf)

---

## Sobre o Projeto

Muitas pequenas e médias empresas registram suas movimentações financeiras de forma isolada em planilhas ou sistemas dispersos, dificultando uma visão integrada do negócio e a avaliação prévia de riscos antes de tomar decisões estratégicas.

A **Visora** foi desenvolvida para centralizar a gestão financeira em um único ambiente e atuar como um **"laboratório financeiro"**, seguindo o fluxo:

`Dados Reais` ➔ `Auditoria` ➔ `Análise` ➔ `Previsão` ➔ `Simulação` ➔ `Decisão`

---

## Arquitetura e Funcionalidades

A plataforma é estruturada em três grandes ambientes:

### 1. Área Pública
* **Apresentação Institucional:** Página inicial, *Sobre Nós*, diferenciais, público-alvo e FAQ.
* **Planos e Contratação:** Tabela comparativa de planos e fluxo de pagamento com geração automática de credenciais de acesso.
* **Autenticação e Suporte:** Sistema de login com recuperação de senha e formulário de contato integrado.

### 2. Plataforma Financeira (Ambiente do Cliente)
* **Dashboard Executivo:** Visão geral em tempo real com KPIs (receitas, despesas, lucro, saldo, contas a pagar/receber e fluxo de caixa) e alertas inteligentes.
* **Gestão Contábil:** Registro e categorização de receitas, despesas, custos fixos/variáveis, folha de pagamento, impostos, patrimônio, empréstimos, clientes e fornecedores.
* **Análises e Demonstrativos:** Geração automatizada de **DRE**, **Balanço Patrimonial**, **Fluxo de Caixa**, **Balancete** e **Demonstrativo de Custos**, acompanhados de insights interpretativos.
* **Auditoria Inteligente:** Identificação automática de divergências, classificações inconsistentes e movimentações fora do padrão histórico.
* **Previsão e Simulação de Cenários:** Projeções (conservador, esperado e crescimento) e simulação de impactos financeiros (ex: queda nas vendas, aumento de custos ou novos investimentos).
* **Chat de Inteligência Financeira:** Assistente interativo para consulta e interpretação dos dados financeiros da empresa em linguagem natural.

### 3. Área Administrativa
* **Painel de Controle:** Métricas gerais da plataforma (clientes ativos, inativos, planos contratados e notificações).
* **Gestão de Clientes e Suporte:** Tabela administrativa com modais para edição de contas/planos e central de resposta às mensagens enviadas pela área pública.

### Experiência do Usuário (UI/UX)
* Interface responsiva com suporte nativo a **Light Mode** e **Dark Mode** (com detecção automática de preferência do sistema operacional).

---

## Tecnologias Utilizadas

* **Front-end:** Next.js, React, HTML5, CSS3, Tailwind CSS
* **Back-end:** Node.js, Express
* **Banco de Dados:** MySQL
* **Deploy / Hospedagem:** Render

---

## Equipe de Desenvolvimento

Projeto Integrador desenvolvido no curso Técnico em Desenvolvimento de Sistemas — **SENAI "Armando de Arruda Pereira"** (2026):

INTEGRANTES: 
* **Fernanda Matsudo** — [GitHub](https://github.com/fematsudo) | [LinkedIn](https://linkedin.com/in/fematsudo)
* **Leonardo Pereira de Aguiar**
* **Luiza Sayuri de Medeiros Kuriki**
* **Marco Antônio Castelani Pizzol**
* **Nicolly Rios Medeiros**
* **Rafael Vinicius Xavier Mondim**
