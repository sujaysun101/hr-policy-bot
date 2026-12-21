class CreateHandbookDocuments < ActiveRecord::Migration[8.1]
  def change
    create_table :handbook_documents do |t|
      t.references :company, null: false, foreign_key: true
      t.string :title
      t.text :body

      t.timestamps
    end
  end
end
