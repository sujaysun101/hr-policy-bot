class HandbookDocument < ApplicationRecord
  belongs_to :company
  has_many :chunks, class_name: "HandbookChunk", foreign_key: :document_id, dependent: :destroy, inverse_of: :document

  validates :title, :body, presence: true

  # Ingestion runs in a job, never in the request cycle (audit 4.8). The
  # job splits the body into chunks; Sidekiq is the production adapter.
  after_create :enqueue_ingestion

  private

  def enqueue_ingestion
    HandbookIngestionJob.perform_later(id)
  end
end
