require "rails_helper"

RSpec.describe HandbookChunker do
  it "splits on paragraph boundaries with stable positions" do
    doc = create(:handbook_document, body: "First rule.\n\nSecond rule.\n\nThird rule.")
    chunks = described_class.call(doc)
    expect(chunks.map(&:position)).to eq([ 1, 2, 3 ])
    expect(chunks.map(&:content)).to eq([ "First rule.", "Second rule.", "Third rule." ])
    expect(chunks.map(&:company)).to all(eq(doc.company))
  end

  it "hard-splits an over-long paragraph" do
    long = ("word " * 400).strip
    doc = create(:handbook_document, body: long)
    chunks = described_class.call(doc)
    expect(chunks.size).to be > 1
    expect(chunks.map(&:content).join(" ").split.size).to eq(400)
  end

  it "replaces chunks when a document is re-ingested" do
    doc = create(:handbook_document, body: "Only rule.")
    described_class.call(doc)
    described_class.call(doc)
    expect(doc.chunks.reload.size).to eq(1)
  end
end
