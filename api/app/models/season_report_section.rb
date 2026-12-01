class SeasonReportSection < ApplicationRecord
  include Translatable

  belongs_to :season_report

  after_save -> { SeasonReport.bump_content_revision!(season_report_id) }, if: :saved_changes?
  after_destroy -> { SeasonReport.bump_content_revision!(season_report_id) }

  validates :heading, presence: true, length: { maximum: 200 }
  validates :position, numericality: { only_integer: true }
  validates :body, length: { maximum: 20_000 }

  translatable_fields :heading, :body
  translation_context "Section of an annual season report for a jiu-jitsu federation in Guam. Keep paragraph breaks and lines that start with '- '."

  def as_json(options = {})
    super(options.merge(except: [ :created_at, :updated_at, :season_report_id ]))
  end
end
