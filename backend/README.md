# hr-policy-bot backend

First slice of the hr-policy-bot rewrite (Dec 18 stack audit, section
4.8): Ruby on Rails 8.1 on Ruby 3.4, server-rendered with Hotwire,
Postgres in production. The existing Next.js app stays as it is; this
backend goes in beside it under `backend/`.

**Honesty rule: answers cite the handbook or say they do not know.** The
answer service has no path that produces policy text not present in a
retrieved handbook chunk, and no answer goes out without its citations.
When nothing relevant is retrieved, the response is a plain don't-know.

## What is in this slice

- Companies as tenants. Every user belongs to one company (Devise auth),
  and retrieval is scoped to that company before scoring, so another
  company's handbook can never leak into an answer. A spec proves it.
- Handbook documents, split into chunks by an ingestion job (paragraph
  boundaries, stable positions, over-long paragraphs hard-split).
  Ingestion never runs in the request cycle.
- A question endpoint (HTML form and JSON) that answers from the top
  retrieved chunks with citations (document title + chunk position), or
  answers dont_know with no citations.
- A golden-set spec: fixed questions with the citations a correct answer
  must carry, so retrieval changes cannot silently degrade answers.

## Retrieval, named honestly

This slice ships the lexical half of retrieval: term-overlap scoring
over chunks. On Postgres the same interface is served by tsvector
ranking, and pgvector embeddings join as the semantic half next. The
term-overlap scorer is the portable implementation used in development
and tests; it is not passed off as vector search.

## Run it

```sh
bundle install
bin/rails db:prepare
bin/rails server
```

SQLite is the development and test database (storage/). Production uses
Postgres via DATABASE_URL, with the pg gem in the production group.
Ingestion runs through Active Job; Sidekiq is the production adapter
per the audit.

## Tests

```sh
bundle exec rspec
```

13 examples: the golden set, tenant isolation, the don't-know path,
chunking (boundaries, hard splits, re-ingestion), the ingestion job, and
request specs for the question endpoint including auth and the empty
question case.

Deviations from the audit, recorded openly: Rails 8.1 stands in for the
audit's "7.2+" line, and Sidekiq, pgvector, and Active Storage uploads
are wired as the documented next steps rather than shipped in this
slice. Nothing here invents policy text.
