---
title: A company briefing from a URL, in under a minute
company: FounderNest
role: Senior Product Engineer
period: 2022 to 2025
summary: How a one-URL prototype at FounderNest became a company research tool. A domain becomes a cited briefing in under a minute, and long jobs show progress, can be stopped and recover.
stack: [Node.js, TypeScript, RabbitMQ, BullMQ, AWS Lambda, S3, WebSockets, LLMs]
diagram:
  nodes: [domain, crawler, queue, workers, news fan-out (Lambda), LLM, cache (S3), briefing]
  edges:
    - [domain, queue]
    - [queue, workers]
    - [workers, crawler]
    - [workers, news fan-out (Lambda)]
    - [crawler, LLM]
    - [news fan-out (Lambda), LLM]
    - [LLM, cache (S3)]
    - [cache (S3), briefing]
---

## Result

- A domain becomes a briefing in under a minute (job records, Metabase).
- 99.9%+ uptime (New Relic).
- Users ask their own questions and get answers with sources.
- Long jobs show their progress, can be cancelled, and fail with a way to recover.

## My part

I took it from a one-URL prototype to a tool people relied on: I extended the crawler past the homepage, added the timeouts, stop control and recovery paths that made failures visible, and fanned news scraping out in parallel to keep jobs under a minute.

## The problem

Researching a company took hours: its site, its products, its positioning, what had just happened to it, all stitched together by hand. The alternatives were analysts or data providers, expensive and often stale. The bet: crawl the web, hand it to an LLM, and get a usable briefing on any domain in under a minute.

## Start ugly

The first version took one URL and returned one summary. Monolith, synchronous, direct LLM calls, a single page of UI. Users got value from it on day one, and that was the signal to keep going.

## More context without more waiting

The homepage alone was too thin. I extended the crawler to follow internal links, prioritising pages like /about, /products and /team. Answers got better and jobs got longer.

So the work moved off the request. Jobs went onto a queue (RabbitMQ, BullMQ), async workers processed them, state was persisted, and progress streamed to the UI over WebSockets. Users could start a job, leave, and come back to the result.

## Failing visibly

Real sites broke things. JavaScript-heavy pages defeated the scraper, and jobs hung. I added timeouts sized to the expected processing window, a stop control for long jobs, and recovery paths shown to the user. Knowing what was happening did more for trust than any change in answer quality.

## News without the slowdown

Users wanted what had just happened: funding, leadership changes, launches. Scraping news sources one after another pushed jobs past a minute. I fanned the scraping out to AWS Lambda in parallel, which brought jobs back under the target with more context than before.

## From summaries to questions

Once the data was rich enough, users stopped asking for more of it and started asking specific things: who do they sell to, are they pivoting. Fixed summaries became custom prompts, and every answer came with its sources.

## Cost

The same domains were processed again and again. Prompts were fingerprinted, scraped content was reused across jobs, and results were kept in S3 with a TTL. Repeated domains got about 40% faster (job records, Metabase), and cost fell with it.

## What I'd do differently

- Load test earlier. Usage arrived before the system was ready for it.
- Move scraping to serverless from the start. The synchronous scraper held us back longer than it should have.
- Show new users what the tool can do. Good UX still needs onboarding.
