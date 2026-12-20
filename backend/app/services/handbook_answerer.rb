# Answers a handbook question from retrieved chunks only.
#
# Honesty rule (audit 4.8, carried as a hard rule): the answer cites the
# handbook or says it does not know. There is no path in this service
# that produces policy text not present in a retrieved chunk, and no
# answer is returned without its citations.
class HandbookAnswerer
  MIN_SCORE = 0.34 # at least a third of the question's terms must hit

  DONT_KNOW = "I don't know based on the handbook. Nothing in the " \
              "company handbook I can search covers that, so I won't guess."

  def initialize(company:)
    @retriever = HandbookRetriever.new(company: company)
  end

  def answer(question)
    results = @retriever.retrieve(question)
    best = results.first
    return { status: "dont_know", answer: DONT_KNOW, citations: [] } if best.nil? || best.score < MIN_SCORE

    used = results.select { |r| r.score >= MIN_SCORE }
    excerpts = used.map { |r| r.chunk.content }
    citations = used.map do |r|
      { document: r.chunk.document.title, chunk: r.chunk.position }
    end
    {
      status: "answered",
      answer: excerpts.join("\n\n"),
      citations: citations
    }
  end
end
