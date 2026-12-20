class User < ApplicationRecord
  # Devise authentication (stack audit 4.8). Every user belongs to exactly
  # one company; that membership is the tenant boundary for all handbook
  # queries.
  devise :database_authenticatable, :registerable,
         :recoverable, :rememberable, :validatable

  belongs_to :company

  validates :company, presence: true
end
