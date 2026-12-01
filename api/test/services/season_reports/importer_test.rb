require "test_helper"

class SeasonReports::ImporterTest < ActiveSupport::TestCase
  setup do
    @org = Organization.create!(name: "Test Org", slug: "sr-import-org")
    @event = @org.events.create!(name: "Sample Pro Cup", slug: "sample-pro-cup-2031", status: "completed", date: Date.new(2031, 4, 1))
    @data = {
      "year" => 2031,
      "title" => "Sample season in review",
      "subtitle" => "A made-up season",
      "summary" => "First paragraph.\n\nSecond paragraph.",
      "highlights" => [ { "value" => "9+", "label" => "sample countries" } ],
      "sections" => [
        { "heading" => "Overview", "body" => "Sample overview text." },
        { "heading" => "Goals", "body" => "- Sample goal one\n- Sample goal two" }
      ],
      "items" => [
        { "event_slug" => "sample-pro-cup-2031", "date_text" => "April 1", "local_attendance" => "100+", "visitor_attendance" => "250+" },
        { "kind" => "activity", "name" => "Sample welcome night", "location" => "Sample Hall", "local_attendance" => "50+" },
        { "kind" => "campaign", "name" => "Sample interview series", "start_date" => "2031-01-01", "end_date" => "2031-02-01", "notes" => "- Sample Academy A\n- Sample Academy B" }
      ]
    }
  end

  test "creates an unpublished draft and links events by slug" do
    result = SeasonReports::Importer.call(@data)
    report = result.report

    assert result.created
    assert_not report.published?
    assert_nil report.published_at
    assert_equal [ "Overview", "Goals" ], report.sections.map(&:heading)
    assert_equal [ 0, 1, 2 ], report.items.map(&:position)
    tournament = report.items.first
    assert_equal "tournament", tournament.kind
    assert_equal @event, tournament.event
    assert_equal "Sample Pro Cup", tournament.name
    assert_equal Date.new(2031, 2, 1), report.items.last.end_date
    assert_empty result.warnings
  end

  test "is idempotent: rerunning keeps the same rows and content" do
    first = SeasonReports::Importer.call(@data).report
    ids = [ first.sections.map(&:id), first.items.map(&:id) ]
    stamps = first.items.map(&:updated_at)

    assert_no_difference [ "SeasonReport.count", "SeasonReportSection.count", "SeasonReportItem.count" ] do
      second = SeasonReports::Importer.call(@data)
      assert_not second.created
    end
    report = first.reload
    assert_equal ids, [ report.sections.map(&:id), report.items.map(&:id) ]
    assert_equal stamps.map(&:to_i), report.items.map { |item| item.updated_at.to_i }
  end

  test "sections or items that aren't lists fail without touching saved rows" do
    SeasonReports::Importer.call(@data)
    %w[sections items].each do |key|
      error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge(key => {})) }
      assert_match "\"#{key}\" must be a list", error.message
    end
    report = SeasonReport.find_by!(year: 2031)
    assert_equal 2, report.sections.count
    assert_equal 3, report.items.count
  end

  test "replaces sections and items and clears omitted fields" do
    SeasonReports::Importer.call(@data)
    @data["subtitle"] = nil
    @data["sections"] = [ { "heading" => "Only section" } ]
    @data["items"] = [ { "kind" => "activity", "name" => "Replacement" } ]
    report = SeasonReports::Importer.call(@data).report

    assert_nil report.subtitle
    assert_equal [ "Only section" ], report.sections.map(&:heading)
    item = report.items.sole
    assert_equal "Replacement", item.name
    assert_nil item.event_id
    assert_nil item.local_attendance
  end

  test "never publishes and refuses to overwrite a published report unless asked" do
    report = SeasonReports::Importer.call(@data).report
    report.publish!

    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge("title" => "Changed")) }
    assert_match(/is published/, error.message)
    assert_equal "Sample season in review", report.reload.title
    assert report.published?

    result = SeasonReports::Importer.call(@data.merge("title" => "Changed"), unpublish: true)
    assert_not result.report.published?
    assert_equal "Changed", result.report.title
    assert_match(/now unpublished/, result.warnings.first)
  end

  test "a publish that lands after the import starts is not overwritten" do
    report = SeasonReports::Importer.call(@data).report
    # Staff publish between the importer starting and opening its transaction.
    SeasonReport.define_singleton_method(:transaction) do |*args, **options, &block|
      SeasonReport.where(id: report.id).update_all(published: true, published_at: Time.current)
      super(*args, **options, &block)
    end

    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge("title" => "Draft rewrite")) }
    assert_match(/is published/, error.message)
    report.reload
    assert report.published?
    assert_equal "Sample season in review", report.title
  ensure
    SeasonReport.singleton_class.remove_method(:transaction) if SeasonReport.singleton_class.method_defined?(:transaction, false)
  end

  test "names come only from public events; a draft link needs its own name" do
    draft = @org.events.create!(name: "Secret Draft Cup", slug: "secret-draft-cup", status: "draft")
    @data["items"] = [ { "event_slug" => "secret-draft-cup" } ]
    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data) }
    assert_equal "item 1: event \"secret-draft-cup\" is not public yet; add a \"name\" for this item", error.message
    assert_nil SeasonReport.find_by(year: 2031)

    @data["items"] = [ { "event_slug" => "secret-draft-cup", "name" => "Sample spring cup" } ]
    item = SeasonReports::Importer.call(@data).report.items.sole
    assert_equal [ "Sample spring cup", draft.id ], [ item.name, item.event_id ]
    assert_nil item.public_event
  end

  test "an unknown slug with no name names the row and slug" do
    @data["items"] = [ { "kind" => "activity", "name" => "Fine" }, { "event_slug" => "missing-cup" } ]
    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data) }
    assert_equal "item 2: no event has slug \"missing-cup\"; fix the slug or add a \"name\" for this item", error.message
  end

  test "rejects fractional years and malformed highlights with a clear error" do
    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge("year" => 2031.5)) }
    assert_match(/whole number/, error.message)
    assert_nil SeasonReport.find_by(year: 2031)
    assert SeasonReports::Importer.call(@data.merge("year" => "2031")).created

    error = assert_raises(SeasonReports::Importer::Error) do
      SeasonReports::Importer.call(@data.merge("highlights" => { "value" => "12+", "label" => "sample countries" }))
    end
    assert_match(/Highlights must be a list/, error.message)
  end

  test "warns about unknown event slugs and keeps the item" do
    @data["items"] = [ { "event_slug" => "missing-cup", "name" => "Missing Cup" } ]
    result = SeasonReports::Importer.call(@data)
    assert_nil result.report.items.sole.event_id
    assert_match(/missing-cup/, result.warnings.sole)
  end

  test "rolls back everything when a row is invalid" do
    @data["items"] << { "kind" => "parade", "name" => "Bad kind" }
    assert_no_difference [ "SeasonReport.count", "SeasonReportItem.count" ] do
      error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data) }
      assert_match(/item 4/, error.message)
    end
  end

  test "cli reads JSON from an IO and prints a summary" do
    out = StringIO.new
    SeasonReports::Importer.cli(StringIO.new(@data.to_json), out: out)
    assert_match(/Created 2031 season report .*\(unpublished\): 2 sections, 3 timeline items, 1 linked events/, out.string)
    assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.cli(StringIO.new("{oops"), out: out) }
  end

  test "highlights that are not a list fail the import and leave the saved ones unchanged" do
    SeasonReports::Importer.call(@data)
    [ false, "sample", { "value" => "1" } ].each do |bad|
      error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge("highlights" => bad, "title" => "Changed")) }
      assert_match(/Highlights must be a list/, error.message)
    end
    report = SeasonReport.find_by!(year: 2031)
    assert_equal "Sample season in review", report.title
    assert_equal [ { "value" => "9+", "label" => "sample countries" } ], report.highlights

    SeasonReports::Importer.call(@data.merge("highlights" => []))
    assert_equal [], report.reload.highlights
  end

  test "a first import racing another one for the same year fails with a clear error" do
    # The other import inserts the year after this one checked for it but before it saves.
    SeasonReport.define_singleton_method(:new) do |*args, **options, &block|
      super(*args, **options, &block).tap do |report|
        report.define_singleton_method(:_create_record) do |*create_args|
          SeasonReport.insert_all!([ { year: report.year, title: "Other import" } ])
          super(*create_args)
        end
      end
    end

    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data) }
    assert_equal "Another import created the 2031 report at the same time; run the import again.", error.message
  ensure
    SeasonReport.singleton_class.remove_method(:new) if SeasonReport.singleton_class.method_defined?(:new, false)
  end

  test "pdf_public must be true or false when given and is kept when omitted" do
    SeasonReports::Importer.call(@data.merge("pdf_public" => true))
    error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge("pdf_public" => nil, "title" => "Changed")) }
    assert_equal "pdf_public must be true or false", error.message
    report = SeasonReport.find_by!(year: 2031)
    assert_equal [ true, "Sample season in review" ], [ report.pdf_public, report.title ]

    SeasonReports::Importer.call(@data)
    assert report.reload.pdf_public, "an omitted key keeps the stored value"
    SeasonReports::Importer.call(@data.merge("pdf_public" => false))
    assert_not report.reload.pdf_public

    [ "no", "false", 0 ].each do |bad|
      error = assert_raises(SeasonReports::Importer::Error) { SeasonReports::Importer.call(@data.merge("pdf_public" => bad)) }
      assert_equal "pdf_public must be true or false", error.message
    end
    assert_not report.reload.pdf_public
  end
end
