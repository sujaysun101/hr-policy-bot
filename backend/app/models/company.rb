class Company < ApplicationRecord
  has_many :users, dependent: :restrict_with_error
  has_many :handbook_documents, dependent: :destroy
  has_many :handbook_chunks, dependent: :destroy

  validates :name, presence: true
end
