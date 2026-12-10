# Jaume Nicolau

**Senior AI Product Engineer**
Palma de Mallorca, Spain · Remote (CET)
jaume.uep@gmail.com · jaumenicolau.dev · github.com/jaumarro · linkedin.com/in/jaume-nicolau-prohens-9785465a

Builder at heart: 17 years taking rough ideas to products people love, the last four on LLM products in TypeScript. I design agent systems where the model decides and deterministic code does the work, and I don't ship them without evals. Co-created a public React charting SDK that passed 30K monthly npm downloads within three months of launch. Contractor with a UK company since 2025, set up for EU/UK/US clients.

## Selected work

- **Graphy Agents** (2025 - present): a sentence becomes a chart; the LLM only decides what to chart, deterministic code computes every number. [Case study](https://jaumenicolau.dev/work/graphy-agents)
- **Graphy SDK · point and edit** (2026): press any part of a chart and a menu opens with only what it can change; mockup to working MVP in six weeks, building on the team's editor. [Case study](https://jaumenicolau.dev/work/point-and-edit)
- **Domain intelligence** (FounderNest): a company URL becomes a cited briefing, typically under a minute. [Case study](https://jaumenicolau.dev/work/domain-intelligence)
- **Company search** (FounderNest): autocomplete over 50M+ companies, one identity per company. [Case study](https://jaumenicolau.dev/work/company-search)

## Experience

### Graphy (graphy.dev) · Senior AI Product Engineer
Jun 2025 - present · Remote (UK startup)

Charting-SDK startup, four engineers. I own the AI layer (agents, evals, MCP) and co-created the SDK, which passed 30K monthly npm downloads within three months of its public launch.

- Designed the agent framework behind Graphy Agents and built its core (the mutate and explore agents, the chart-knowledge scorer, the sandbox, the retry system); teammates built rollback, budgets and eval tooling on its extension points.
- Defined eval-first development as the shipping rule (no eval, no ship): a statistical regression gate in CI designed to hold false alarms near 1%, down from an estimated 10-20%; benchmarked GPT, Claude and Gemini at ~10 cents per chart on the default stack.
- Built the Graphy MCP connector (OAuth 2.1, Streamable HTTP, MCP Apps), opening chart generation to MCP-native clients.
- Maintain the SDK in the open (public npm releases, interaction and editing surfaces) and set the team's ADR practice as written context for AI coding assistants (graphy.dev blog, Oct 2026).

### FounderNest (now Klaro) · Senior Product Engineer
Feb 2022 - Jun 2025 · Remote

AI scouting platform for corporate innovation teams over a 50M+ company database.

- Took the research tool from a one-URL prototype to a tool people relied on (99.9%+ uptime, New Relic): queued jobs with live progress, cancel and recovery; repeated domains ~40% faster through caching.
- Wrote the RabbitMQ client shared by every service, published as open-source foundernest-amqp-client (~17K npm downloads in the past year).
- Shipped the AI copilot for company evaluation: users ask whether a target fits their thesis and get answers with sources.

### Habitissimo · Senior Full-Stack Developer
Dec 2020 - Feb 2022 · Palma

Product engineering at a mature home-services marketplace.

### Palma web agencies · Lead Developer
2009 - 2020

Led small development teams delivering e-commerce, CMS and third-party integrations for international hotel and retail clients (Patterson Agency, todopatterson, Mandarina Creativos, Sendos Creaciones Digitales, Planeta Web).

## Side projects

- **reviewer** (2026): agentic PR review built for trust: reviews each push in rounds, every finding carries its proof, and nothing closes until a later round verifies the fix.
- **agentic-roadmap** (2026): work items as YAML that people and coding agents pick up and execute from the command line.
- **claude-usage** (2026): cost observability for agent-heavy development: tokens, spend and limits across a Claude subscription.
- **Graphy DOOM** (2026): DOOM playable inside a Graphy chart; 36,000 rows through a custom SVG renderer.

## Writing

- "Write the decision before the code: how Graphy uses ADRs to guide AI coding assistants", graphy.dev blog, Oct 2026.
- "Can Graphy run DOOM?", graphy.dev blog, Sep 2026.

## Skills

TypeScript, Node.js, React · LLM agent frameworks (Vercel AI SDK, LangGraph), MCP (OAuth 2.1, Streamable HTTP, MCP Apps) · LLM evals with statistical regression gating (Evalite) · observability (Langfuse, New Relic) · QuickJS/WASM sandboxing · PostgreSQL, MongoDB, RabbitMQ, AWS · Storybook, ADR-driven development

## Languages

Spanish and Catalan (native) · English (professional)

## Education

Técnico en Desarrollo de Aplicaciones Informáticas (vocational diploma, software development), IES Francesc de Borja Moll, 2008
