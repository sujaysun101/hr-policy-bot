FactoryBot.define do
  factory :user do
    association :company
    sequence(:email) { |n| "person#{n}@example.com" }
    password { "password123" }
    password_confirmation { "password123" }
  end
end
