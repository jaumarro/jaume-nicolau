---
title: Company search fast enough to autocomplete
company: FounderNest
role: Senior Product Engineer
period: 2022 to 2025
summary: Autocomplete over 50M+ companies at FounderNest with MongoDB Atlas Search. The hard part was merging duplicate records into one company per website URL.
stack: [MongoDB, Atlas Search, PostgreSQL, RabbitMQ, Node.js, TypeScript]
diagram:
  nodes: [data sources, merge by URL, MongoDB (companies), cron, RabbitMQ, Atlas Search index, autocomplete, PostgreSQL (app data)]
  edges:
    - [data sources, merge by URL]
    - [merge by URL, MongoDB (companies)]
    - [cron, MongoDB (companies)]
    - [cron, RabbitMQ]
    - [RabbitMQ, Atlas Search index]
    - [Atlas Search index, autocomplete]
    - [PostgreSQL (app data), autocomplete]
---

## The problem

Users needed to find one company among 50M+ while typing. Results had to arrive on every keystroke, and the right company had to come first, even when dozens share a name.

## Architecture

App data lived in PostgreSQL. Full company records lived in MongoDB. Atlas Search indexes sat on top and served the autocomplete straight from the index, so a keystroke never had to touch the full records. That is where the speed came from.

## The real problem: one company, many records

Typos and partial names were the easy part. The index handled them.

Duplicates were not. Company data came from several sources, and each described the same company its own way. Fuzzy matching made it worse: the better the search got at finding near matches, the more copies of the same company it showed.

So records had to be merged into one company before they were indexed, and that needed an identity. Names vary, legal names vary, descriptions vary. The website URL turned out to be the most useful property of all: the same everywhere, almost. It became the unique key.

## Ranking

Ranking was a score calculated in the index, so ordering came with the query instead of being computed afterwards.

## Keeping the index in sync

Company records changed all the time. A cron job picked up changes and pushed them through RabbitMQ queues to be reindexed. Simple on paper. The queues were the hardest part of the whole system to get right.

What came out of it was a RabbitMQ client I wrote for all our services to share, published as [foundernest-amqp-client](https://github.com/foundernest/amqp-client) (about 17,000 npm downloads in the past year). Its rules are fixed in the client so every service agrees on them: messages are persistent, each one gets three delivery attempts within 24 hours, and failures go to a dead-letter queue kept for 30 days so someone can see why. A dropped connection reconnects with exponential backoff and jitter, and listeners subscribe again on their own.

## What I learned

Search quality was a data problem before it was a search problem. Once each company had one identity, ranking and autocomplete got easy.
