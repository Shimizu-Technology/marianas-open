class CreateSeasonReports < ActiveRecord::Migration[8.1]
  def change
    create_table :season_reports do |t|
      t.integer :year, null: false
      t.string :title, null: false
      t.string :subtitle
      t.text :summary
      t.jsonb :highlights, default: [], null: false
      t.boolean :pdf_public, default: false, null: false
      t.boolean :published, default: false, null: false
      t.datetime :published_at
      t.jsonb :translations, default: {}, null: false
      t.string :translation_status, default: "untranslated", null: false
      t.timestamps
    end
    add_index :season_reports, :year, unique: true
    add_index :season_reports, [ :published, :year ]

    create_table :season_report_sections do |t|
      t.references :season_report, null: false, foreign_key: { on_delete: :cascade }
      t.string :heading, null: false
      t.text :body
      t.integer :position, default: 0, null: false
      t.jsonb :translations, default: {}, null: false
      t.string :translation_status, default: "untranslated", null: false
      t.timestamps
    end
    add_index :season_report_sections, [ :season_report_id, :position ]

    create_table :season_report_items do |t|
      t.references :season_report, null: false, foreign_key: { on_delete: :cascade }
      t.references :event, foreign_key: { on_delete: :nullify }
      t.string :kind, default: "activity", null: false
      t.string :name, null: false
      t.string :date_text
      t.date :start_date
      t.date :end_date
      t.string :location
      t.string :local_attendance
      t.string :visitor_attendance
      t.text :notes
      t.integer :position, default: 0, null: false
      t.jsonb :translations, default: {}, null: false
      t.string :translation_status, default: "untranslated", null: false
      t.timestamps
    end
    add_index :season_report_items, [ :season_report_id, :position ]
  end
end
