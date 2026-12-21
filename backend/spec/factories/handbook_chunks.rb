FactoryBot.define do
  factory :handbook_chunk do
    association :document, factory: :handbook_document
    company { document.company }
    position { 1 }
    content { "Employees get 20 vacation days per year." }
  end
end
