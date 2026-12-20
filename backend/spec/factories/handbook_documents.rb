FactoryBot.define do
  factory :handbook_document do
    association :company
    title { "Employee Handbook" }
    body { "Employees get 20 vacation days per year.\n\nSick leave is 10 days per year." }
  end
end
