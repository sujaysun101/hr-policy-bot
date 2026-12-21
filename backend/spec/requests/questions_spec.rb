require "rails_helper"

RSpec.describe "Questions", type: :request do
  let(:company) { create(:company) }
  let(:user) { create(:user, company: company) }

  before do
    doc = create(:handbook_document, company: company)
    HandbookChunker.call(doc)
  end

  it "redirects signed-out visitors to sign in" do
    post "/questions", params: { question: "How many vacation days?" }, as: :json
    expect(response).to have_http_status(:unauthorized).or have_http_status(:found)
  end

  it "answers a covered question as JSON with citations" do
    sign_in user
    post "/questions", params: { question: "How many vacation days do employees get?" }, as: :json
    body = JSON.parse(response.body)
    expect(body["status"]).to eq("answered")
    expect(body["answer"]).to include("20 vacation days")
    expect(body["citations"]).to include({ "document" => "Employee Handbook", "chunk" => 1 })
  end

  it "answers dont_know for an uncovered question" do
    sign_in user
    post "/questions", params: { question: "What is the office pet policy for dragons?" }, as: :json
    body = JSON.parse(response.body)
    expect(body["status"]).to eq("dont_know")
    expect(body["citations"]).to eq([])
  end

  it "rejects an empty question" do
    sign_in user
    post "/questions", params: { question: "  " }, as: :json
    expect(response).to have_http_status(:unprocessable_content)
  end
end
