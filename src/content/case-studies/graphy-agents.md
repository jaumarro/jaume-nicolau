---
title: Charts from a sentence, without trusting the LLM with the numbers
company: Graphy
role: Senior AI Product Engineer
period: 2025 to now
stack: [TypeScript, multi-agent harness, MCP, OAuth 2.1, Langfuse]
shot:
  light: /work/graphy-towers-wide-light.webp
  dark: /work/graphy-towers-wide-dark.webp
  width: 1264
  height: 840
  caption: Rendered with the Graphy SDK
diagram:
  nodes: [request, deterministic pre-processing, agentic core, deterministic engine, deterministic post-processing, chart]
  edges:
    - [request, deterministic pre-processing]
    - [deterministic pre-processing, agentic core]
    - [agentic core, deterministic engine]
    - [deterministic engine, deterministic post-processing]
    - [deterministic post-processing, chart]
---

## The problem

People describe the chart they want, and an agent builds it from their data. A chart with a wrong number is worse than no chart, and LLMs are bad at numbers.

## My part

I shipped Graphy Agents, the multi-agent system behind chart generation in Graphy's charting SDK. I designed its agent harness, set up eval-first development and the cost benchmarks, and built the MCP connector.

## The sandwich

Graphy Agents runs on a "sandwich" architecture. Deterministic pre-processing and post-processing wrap an agentic core. The LLM only sees metadata about the data, never the data itself, and a deterministic engine does the computing.

The chart's numerical values are computed deterministically, and the surface where the model can hallucinate is as small as it can be.

## The harness

I designed the agent harness: a SuggestionsAgent that works through a ProfilerTool and an ExploreTool, a dynamic tool registry, forked state for speculative execution, and streaming events back to the client.

## Evals first

LLM output varies from run to run, so "it looks better" is not evidence. Development is eval-first: changes are compared across runs with Welch's t-test and Cohen's d to catch regressions, with a multi-scenario playground to see the results.

## Cost

I benchmarked cost across GPT, Claude and Gemini and validated about 10¢ per chart. Langfuse provides the observability.

## MCP

I also built the Graphy MCP connector, so MCP-native clients can make charts directly: OAuth 2.1, Streamable HTTP, and charts rendered inline through MCP Apps.
