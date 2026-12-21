# The lexical half of retrieval (audit 4.8). Scores chunks by question
# term overlap inside ONE company only: the tenant scope is applied
# before scoring, so another company's text can never be retrieved.
#
# On Postgres this same interface is served by tsvector ranking; the
# term-overlap scorer is the portable implementation used in development
# and tests, named as such rather than passed off as the vector search.
# Embeddings (pgvector) join this service as the semantic half later.
class HandbookRetriever
  STOPWORDS = %w[
    a an the is are was were do does did what how many much can i we you
    our my me to of in on for and or if it its be been am
  ].freeze

  Result = Struct.new(:chunk, :score)

  def initialize(company:)
    @company = company
  end

  def retrieve(question, limit: 3)
    terms = tokenize(question)
    return [] if terms.empty?

    scored = @company.handbook_chunks.includes(:document).map do |chunk|
      words = tokenize(chunk.content)
      hits = terms.count { |term| words.include?(term) }
      Result.new(chunk, hits.to_f / terms.size)
    end
    scored.select { |r| r.score.positive? }
          .sort_by { |r| [ -r.score, r.chunk.document_id, r.chunk.position ] }
          .first(limit)
  end

  private

  def tokenize(text)
    text.downcase.scan(/[a-z0-9]+/).reject { |w| STOPWORDS.include?(w) }.uniq
  end
end
