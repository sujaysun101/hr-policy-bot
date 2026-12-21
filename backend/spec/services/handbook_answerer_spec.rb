require "rails_helper"

RSpec.describe HandbookAnswerer do
  let(:company) { create(:company) }
  let(:other_company) { create(:company) }

  # Golden set: fixed questions with the citations a correct answer must
  # carry, so retrieval changes cannot silently degrade answers
  # (stack audit 4.8).
  GOLDEN = [
    { question: "How many vacation days do employees get?",
      citation: { document: "Employee Handbook", chunk: 1 },
      includes: "20 vacation days" },
    { question: "How much sick leave is there per year?",
      citation: { document: "Employee Handbook", chunk: 2 },
      includes: "10 days" }
  ].freeze

  before do
    doc = create(:handbook_document, company: company)
    HandbookChunker.call(doc)
    other = create(:handbook_document, company: other_company,
                                        title: "Other Handbook",
                                        body: "Employees get 99 vacation days per year at the other firm.")
    HandbookChunker.call(other)
  end

  GOLDEN.each do |entry|
    it "answers the golden question '#{entry[:question]}' with its citation" do
      result = described_class.new(company: company).answer(entry[:question])
      expect(result[:status]).to eq("answered")
      expect(result[:answer]).to include(entry[:includes])
      expect(result[:citations]).to include(entry[:citation])
    end
  end

  it "never returns another company's policy text" do
    result = described_class.new(company: company).answer("How many vacation days do employees get?")
    expect(result[:answer]).not_to include("99 vacation days")
    expect(result[:citations].map { |c| c[:document] }).not_to include("Other Handbook")
  end

  it "says it does not know when the handbook does not cover the question" do
    result = described_class.new(company: company).answer("What is the company stock price forecast?")
    expect(result[:status]).to eq("dont_know")
    expect(result[:citations]).to eq([])
    expect(result[:answer]).to include("don't know")
  end

  it "returns no answer without citations, ever" do
    result = described_class.new(company: company).answer("How many vacation days do employees get?")
    expect(result[:citations]).not_to be_empty if result[:status] == "answered"
  end
end
