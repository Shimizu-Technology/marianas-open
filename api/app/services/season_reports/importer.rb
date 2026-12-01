require "json"

module SeasonReports
  # Loads a season report draft from a JSON-shaped hash (see docs/SEASON-REPORTS.md).
  #
  # Upserts by year, replaces the report's sections and timeline items, and never
  # publishes. Rows are updated in place by position, so re-running the same file
  # changes nothing and does not queue new translations.
  class Importer
    class Error < StandardError; end

    Result = Struct.new(:report, :created, :warnings, keyword_init: true)

    REPORT_FIELDS = %w[title subtitle summary].freeze
    SECTION_FIELDS = %w[heading body].freeze
    ITEM_FIELDS = %w[kind name date_text start_date end_date location local_attendance visitor_attendance notes].freeze

    def self.call(data, unpublish: false)
      new(data, unpublish: unpublish).call
    end

    # Accepts a file path, "-" for STDIN, or an IO. Prints a summary for rake/runner use.
    def self.cli(source = "-", unpublish: false, out: $stdout)
      raw = if source.respond_to?(:read)
        source.read
      elsif source.blank? || source == "-"
        $stdin.read
      else
        File.read(source)
      end
      result = call(JSON.parse(raw), unpublish: unpublish)
      report = result.report
      out.puts "#{result.created ? 'Created' : 'Updated'} #{report.year} season report ##{report.id} (unpublished): " \
        "#{report.sections.count} sections, #{report.items.count} timeline items, #{report.items.where.not(event_id: nil).count} linked events."
      result.warnings.each { |warning| out.puts "WARNING: #{warning}" }
      out.puts "Review and publish it at /admin/reports."
      result
    rescue JSON::ParserError => e
      raise Error, "Invalid JSON: #{e.message}"
    end

    def initialize(data, unpublish: false)
      raise Error, "Expected a JSON object" unless data.is_a?(Hash)

      @data = data.deep_stringify_keys
      @unpublish = unpublish
      @warnings = []
    end

    def call
      # Integer() would truncate 2031.5 to 2031 and overwrite that year's draft.
      raw_year = @data["year"]
      year = raw_year if raw_year.is_a?(Integer)
      year = raw_year.strip.to_i if raw_year.is_a?(String) && raw_year.strip.match?(/\A\d+\z/)
      raise Error, "year is required as a whole number (for example 2026)" unless year

      created = false
      report = nil
      SeasonReport.transaction do
        # Lock the row so a publish that lands mid-import cannot be overwritten with draft content.
        report = SeasonReport.lock.find_by(year: year)
        created = report.nil?
        report ||= SeasonReport.new(year: year)
        if report.published?
          raise Error, "The #{year} report is published. Unpublish it in admin first, or rerun with UNPUBLISH=1 to take it offline and import." unless @unpublish

          @warnings << "The #{year} report was published and is now unpublished. Publish it again after review."
        end

        # A missing or null list clears it; anything that isn't a list must not quietly erase saved rows.
        %w[sections items].each do |key|
          raise Error, "\"#{key}\" must be a list" unless @data[key].nil? || @data[key].is_a?(Array)
        end

        # The file is the whole draft: omitted text clears. pdf_public stays an admin choice unless given.
        report.assign_attributes(REPORT_FIELDS.index_with { |field| @data[field] })
        # Only a missing or null list clears; false or any other non-list fails validation.
        report.highlights = @data["highlights"].nil? ? [] : @data["highlights"]
        if @data.key?("pdf_public")
          # Only JSON true/false: Rails would read a string like "no" as true and show the download.
          raise Error, "pdf_public must be true or false" unless [ true, false ].include?(@data["pdf_public"])

          report.pdf_public = @data["pdf_public"]
        end
        report.published = false
        save!(report, "report")
        sync(report.sections, Array(@data["sections"]), "section") { |attrs| SECTION_FIELDS.index_with { |field| attrs[field] } }
        sync(report.items, Array(@data["items"]), "item") { |attrs, index| item_attributes(attrs, index) }
      end

      Result.new(report: report.reload, created: created, warnings: @warnings)
    rescue ActiveRecord::RecordNotUnique
      # The row lock can't hold a row that doesn't exist yet, so two first imports can race.
      raise unless created

      raise Error, "Another import created the #{year} report at the same time; run the import again."
    end

    private

    def sync(association, rows, label)
      existing = association.order(:position, :id).to_a
      rows.each_with_index do |row, index|
        raise Error, "#{label} #{index + 1} must be an object" unless row.is_a?(Hash)

        record = existing[index] || association.build
        record.assign_attributes(yield(row.stringify_keys, index).merge("position" => index))
        save!(record, "#{label} #{index + 1}")
      end
      existing.drop(rows.size).each(&:destroy!)
    end

    def item_attributes(row, index)
      attrs = ITEM_FIELDS.index_with { |field| row[field] }
      attrs["kind"] = attrs["kind"].presence || (row["event_slug"].present? ? "tournament" : "activity")
      attrs["event_id"] = nil
      slug = row["event_slug"].to_s.strip
      label = "item #{index + 1}"
      if slug.present?
        event = Event.find_by(slug: slug)
        if event
          attrs["event_id"] = event.id
          if attrs["name"].blank?
            # A draft event's name is not public yet, so it never becomes report text.
            raise Error, "#{label}: event \"#{slug}\" is not public yet; add a \"name\" for this item" unless event.status.in?(Event::PUBLIC_STATUSES)

            attrs["name"] = event.name
          end
        elsif attrs["name"].blank?
          raise Error, "#{label}: no event has slug \"#{slug}\"; fix the slug or add a \"name\" for this item"
        else
          @warnings << "#{label} (#{attrs['name']}): no event has slug \"#{slug}\"; saved without a link."
        end
      end
      attrs
    end

    def save!(record, label)
      record.save!
    rescue ActiveRecord::RecordInvalid => e
      raise Error, "#{label}: #{e.record.errors.full_messages.to_sentence}"
    end
  end
end
