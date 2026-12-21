# Ingests a handbook document into chunks for retrieval. In production
# this runs on Sidekiq (audit 4.8); the job body is adapter-agnostic.
class HandbookIngestionJob < ApplicationJob
  queue_as :default

  def perform(document_id)
    document = HandbookDocument.find(document_id)
    HandbookChunker.call(document)
  end
end
