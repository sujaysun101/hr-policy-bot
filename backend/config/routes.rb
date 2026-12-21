Rails.application.routes.draw do
  devise_for :users
  resources :questions, only: %i[new create]
  root "questions#new"
  get "up" => "rails/health#show", as: :rails_health_check
end
