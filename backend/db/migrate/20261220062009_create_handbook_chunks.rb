class CreateHandbookChunks < ActiveRecord::Migration[8.1]
  def change
    create_table :handbook_chunks do |t|
      t.references :document, null: false, foreign_key: { to_table: :handbook_documents }
      t.references :company, null: false, foreign_key: true
      t.integer :position
      t.text :content

      t.timestamps
    end
  end
end
