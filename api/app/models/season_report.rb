class SeasonReport < ApplicationRecord
  include HasImageUrl
  include Translatable

  MAX_HIGHLIGHTS = 8
  MAX_COVER_BYTES = 10.megabytes
  COVER_CONTENT_TYPES = %w[image/jpeg image/png image/webp].freeze
  MAX_PDF_BYTES = 25.megabytes
  PDF_LINK_LIFETIME = 5.minutes
  UPLOAD_RULES = {
    cover_image: { label: "Cover image", types: COVER_CONTENT_TYPES, max_bytes: MAX_COVER_BYTES, description: "a JPEG, PNG, or WebP image" },
    pdf: { label: "Report PDF", types: %w[application/pdf], max_bytes: MAX_PDF_BYTES, description: "a PDF file" }
  }.freeze
  PHOTOS_PER_EVENT = 3
  MAX_PHOTOS = 12
  # What an admin reviews before publishing. Translations and publication state don't count.
  CONTENT_ATTRIBUTES = %w[year title subtitle summary highlights pdf_public].freeze

  class StaleRevision < StandardError; end

  has_many :sections, -> { order(:position, :id) }, class_name: "SeasonReportSection", dependent: :delete_all, inverse_of: :season_report
  has_many :items, -> { order(:position, :id) }, class_name: "SeasonReportItem", dependent: :delete_all, inverse_of: :season_report
  # Bucket objects are publicly readable by key, so a removed or replaced file is deleted from
  # storage at once (not by a background job): removing it in admin is how a file is revoked.
  has_one_attached :cover_image, dependent: :purge
  has_one_attached :pdf, dependent: :purge

  # The PDF has no stored URL: object URLs are unsigned and would outlive unpublishing.
  # It is served only through pdf_download_url, which the controllers check on every request.
  image_url_for :cover_image

  before_validation :normalize_highlights
  after_save :bump_content_revision!, if: -> { saved_changes.keys.intersect?(CONTENT_ATTRIBUTES) }

  validates :year, presence: true, uniqueness: true, numericality: { only_integer: true, in: 2000..2100 }
  validates :title, presence: true, length: { maximum: 200 }
  validates :subtitle, length: { maximum: 300 }
  validates :summary, length: { maximum: 20_000 }
  validate :highlights_are_valid
  validate :cover_image_is_safe
  validate :pdf_is_safe

  scope :published, -> { where(published: true) }
  scope :newest_first, -> { order(year: :desc) }

  translatable_fields :title, :subtitle, :summary
  translatable_json_fields({ field: :highlights, sub_fields: [ :label ] })
  translation_context "Annual season report for the Marianas Sports Jiu-Jitsu Federation and the Marianas Open in Guam."

  # Bumped in SQL whenever reviewed content changes: the report's own fields, its files, and its
  # sections and items (saved, deleted or reordered), so concurrent changes never share a number.
  def self.bump_content_revision!(id)
    where(id: id).update_all("content_revision = content_revision + 1")
  end

  # Runs the block on one REPEATABLE READ, read-only snapshot, so a report and its sections and
  # items always come from the same moment even while an import is replacing them.
  def self.consistent_read(&block)
    transaction(isolation: :repeatable_read) do
      # Only an outermost transaction can be marked read-only; in tests this block is a savepoint.
      connection.execute("SET TRANSACTION READ ONLY") if connection.open_transactions == 1
      yield
    end
  end

  def bump_content_revision!
    self.class.bump_content_revision!(id)
    self[:content_revision] = self.class.where(id: id).pick(:content_revision)
    clear_attribute_changes([ "content_revision" ])
  end

  # With a revision, publishes only if the content still matches what the admin reviewed.
  # The row lock waits for an import in progress, which holds the same lock.
  def publish!(revision: nil)
    with_lock do
      raise StaleRevision if revision && revision != content_revision

      update!(published: true, published_at: published_at || Time.current)
    end
  end

  def unpublish!
    update!(published: false)
  end

  def pdf_available?
    pdf_public? && pdf.attached?
  end

  # Short-lived signed link. Callers decide who may receive it.
  def pdf_download_url
    pdf.blob.url(expires_in: PDF_LINK_LIFETIME, disposition: :attachment, filename: pdf.blob.filename)
  end

  def summary_json
    {
      "id" => id,
      "year" => year,
      "title" => title,
      "subtitle" => subtitle,
      "summary" => summary,
      "cover_image_url" => cover_image_url,
      "published_at" => published_at,
      "translations" => translations.slice("title", "subtitle", "summary")
    }
  end

  # Public and preview pages share this payload so a preview matches what goes live.
  def report_json(admin: false)
    loaded_items = items.includes(:event).to_a
    events = loaded_items.filter_map { |item| admin ? item.event : item.public_event }.uniq
    public_events = events.select { |event| event.status.in?(Event::PUBLIC_STATUSES) }
    gallery_counts = EventGalleryImage.active.ready.where(event_id: events.map(&:id)).group(:event_id).count

    json = summary_json.merge(
      "highlights" => highlights,
      "pdf_available" => pdf_available?,
      "pdf_public" => pdf_public,
      "published" => published,
      "translations" => translations,
      "sections" => sections.map(&:as_json),
      "items" => loaded_items.map { |item| item.as_json(admin: admin, gallery_counts: gallery_counts) },
      "photos" => gallery_photos(public_events, gallery_counts)
    )
    if admin
      json.merge!(
        "pdf_attached" => pdf.attached?,
        "pdf_filename" => pdf.attached? ? pdf.blob.filename.to_s : nil,
        "translation_status" => translation_status,
        "content_revision" => content_revision,
        "updated_at" => updated_at
      )
    end
    json
  end

  private

  def gallery_photos(events, gallery_counts)
    photos = []
    events.select { |event| gallery_counts[event.id].to_i.positive? }.each do |event|
      break if photos.size >= MAX_PHOTOS

      event.event_gallery_images.active.ready.sorted.with_image_variant_records.limit(PHOTOS_PER_EVENT).each do |image|
        photos << image.as_json(only: [ :id, :alt_text, :caption, :width, :height ])
          .merge("event_slug" => event.slug, "event_name" => event.name, "event_translations" => event.translations.slice("name"))
      end
    end
    photos.first(MAX_PHOTOS)
  end

  # Anything other than a list of { value, label } objects is left as is for validation to reject.
  def normalize_highlights
    self.highlights = [] if highlights.nil?
    return unless highlights.is_a?(Array) && highlights.all?(Hash)

    self.highlights = highlights.filter_map do |highlight|
      value = highlight.with_indifferent_access
      entry = { "value" => value[:value].to_s.strip, "label" => value[:label].to_s.strip }
      entry unless entry.values.all?(&:blank?)
    end
  end

  def highlights_are_valid
    return errors.add(:highlights, "must be a list of { value, label } entries") unless highlights.is_a?(Array) && highlights.all?(Hash)

    errors.add(:highlights, "can have at most #{MAX_HIGHLIGHTS} entries") if highlights.size > MAX_HIGHLIGHTS
    highlights.each_with_index do |highlight, index|
      if highlight["value"].blank? || highlight["label"].blank?
        errors.add(:highlights, "#{index + 1} needs both a number and a label")
      elsif highlight["value"].length > 40 || highlight["label"].length > 120
        errors.add(:highlights, "#{index + 1} is too long")
      end
    end
  end

  def cover_image_is_safe
    return unless cover_image.attached?

    blob = cover_image.blob
    errors.add(:cover_image, "is empty") if blob.byte_size.zero?
    errors.add(:cover_image, "must be a JPEG, PNG, or WebP image") unless COVER_CONTENT_TYPES.include?(blob.content_type)
    errors.add(:cover_image, "must be smaller than 10 MB") if blob.byte_size > MAX_COVER_BYTES
  end

  def pdf_is_safe
    return unless pdf.attached?

    blob = pdf.blob
    errors.add(:pdf, "is empty") if blob.byte_size.zero?
    errors.add(:pdf, "must be a PDF file") unless blob.content_type == "application/pdf"
    errors.add(:pdf, "must be smaller than 25 MB") if blob.byte_size > MAX_PDF_BYTES
  end
end
