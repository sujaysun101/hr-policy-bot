class HandbookChunk < ApplicationRecord
  belongs_to :document, class_name: "HandbookDocument",
                        foreign_key: :document_id, inverse_of: :chunks
  belongs_to :company

  validates :position, :content, presence: true
end
