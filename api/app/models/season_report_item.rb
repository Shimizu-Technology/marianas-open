class SeasonReportItem < ApplicationRecord
  include Translatable

  KINDS = %w[tournament activity campaign].freeze

  belongs_to :season_report

  after_save -> { SeasonReport.bump_content_revision!(season_report_id) }, if: :saved_changes?
  after_destroy -> { SeasonReport.bump_content_revision!(season_report_id) }
  belongs_to :event, optional: true

  validates :kind, inclusion: { in: KINDS }
  validates :position, numericality: { only_integer: true }
  validates :name, presence: true, length: { maximum: 200 }
  validates :date_text, :location, length: { maximum: 200 }
  validates :local_attendance, :visitor_attendance, length: { maximum: 40 }
  validates :notes, length: { maximum: 5_000 }
  validates :event, presence: true, if: :event_id?
  validate :end_date_after_start_date

  translatable_fields :name, :date_text, :location, :notes
  translation_context "Timeline entry in an annual season report for a jiu-jitsu federation in Guam: a tournament, activity or social-media campaign."

  # Only link events the public can already see; drafts never leak through a report.
  def public_event
    event if event&.status.in?(Event::PUBLIC_STATUSES)
  end

  def as_json(options = {})
    options = options.dup
    admin = options.delete(:admin)
    gallery_counts = options.delete(:gallery_counts) || {}
    json = super(options.merge(except: [ :created_at, :updated_at, :season_report_id ]))
    linked = admin ? event : public_event
    json["event_id"] = nil unless admin || linked
    json["event"] = linked && {
      "id" => linked.id,
      "slug" => linked.slug,
      "name" => linked.name,
      "status" => linked.status,
      "date" => linked.date,
      "translations" => linked.translations.slice("name"),
      "gallery_images_count" => gallery_counts[linked.id].to_i
    }
    json
  end

  private

  def end_date_after_start_date
    return unless start_date && end_date && end_date < start_date

    errors.add(:end_date, "must be on or after the start date")
  end
end
