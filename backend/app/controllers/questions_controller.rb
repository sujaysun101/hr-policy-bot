class QuestionsController < ApplicationController
  before_action :authenticate_user!

  def new
  end

  def create
    question = params[:question].to_s.strip
    if question.empty?
      return respond_with(status: "invalid", answer: "Ask a question first.", citations: [], http: :unprocessable_content)
    end

    result = HandbookAnswerer.new(company: current_user.company).answer(question)
    respond_with(**result, http: :ok)
  end

  private

  def respond_with(status:, answer:, citations:, http:)
    respond_to do |format|
      format.html do
        @status = status
        @answer = answer
        @citations = citations
        render :new, status: http
      end
      format.json do
        render json: { status: status, answer: answer, citations: citations }, status: http
      end
    end
  end
end
