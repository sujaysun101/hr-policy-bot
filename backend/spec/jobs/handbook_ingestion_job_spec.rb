require "rails_helper"

RSpec.describe HandbookIngestionJob, type: :job do
  it "chunks the document" do
    doc = create(:handbook_document, body: "Rule one.\n\nRule two.")
    described_class.perform_now(doc.id)
    expect(doc.chunks.reload.size).to eq(2)
  end
end
