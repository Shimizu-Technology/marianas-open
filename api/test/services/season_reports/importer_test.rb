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
end
