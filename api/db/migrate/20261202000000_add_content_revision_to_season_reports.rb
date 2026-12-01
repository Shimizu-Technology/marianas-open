class AddContentRevisionToSeasonReports < ActiveRecord::Migration[8.1]
  def change
    add_column :season_reports, :content_revision, :integer, default: 0, null: false
  end
end
