require "test_helper"

class SeasonReportTest < ActiveSupport::TestCase
  setup do
    @url_options = Rails.application.routes.default_url_options.dup
    Rails.application.routes.default_url_options[:host] = "test.host"
    @org = Organization.create!(name: "Test Org", slug: "sr-model-org")
    @report = SeasonReport.create!(year: 2031, title: "Sample season in review")
  end

  teardown { Rails.application.routes.default_url_options = @url_options }

  test "requires a unique year and a title" do
    duplicate = SeasonReport.new(year: 2031, title: "Again")
    assert_not duplicate.valid?
    assert_includes duplicate.errors[:year], "has already been taken"
    assert_not SeasonReport.new(year: 2031).valid?
    assert_not SeasonReport.new(year: 1999, title: "Too early").valid?
  end

  test "normalizes highlights and rejects half-filled entries" do
    @report.update!(highlights: [ { value: " 12+ ", label: " sample nations " }, { value: "", label: "" } ])
    assert_equal [ { "value" => "12+", "label" => "sample nations" } ], @report.highlights

    @report.highlights = [ { value: "5", label: "" } ]
    assert_not @report.valid?
    assert_match(/needs both a number and a label/, @report.errors.full_messages.to_sentence)
  end

  test "publish keeps the first publish time and unpublish hides the report" do
    @report.publish!
    first = @report.published_at
    assert @report.published?
    @report.unpublish!
    @report.publish!
    assert_equal first.to_i, @report.reload.published_at.to_i
    assert_equal [ @report ], SeasonReport.published.to_a
  end

  test "public payload links only public events and orders entries" do
    draft = @org.events.create!(name: "Hidden Draft Cup", slug: "hidden-draft-cup", status: "draft", date: Date.new(2031, 2, 1))
    open = @org.events.create!(name: "Sample Open", slug: "sample-open-2031", status: "completed", date: Date.new(2031, 3, 1))
    @report.items.create!(kind: "tournament", name: "Second", event: open, position: 1)
    @report.items.create!(kind: "tournament", name: "First", event: draft, position: 0)
    @report.sections.create!(heading: "Later", position: 2)
    @report.sections.create!(heading: "Sooner", position: 0)

    json = @report.report_json
    assert_equal %w[First Second], json["items"].map { |item| item["name"] }
    assert_nil json["items"][0]["event"]
    assert_nil json["items"][0]["event_id"]
    assert_equal "sample-open-2031", json["items"][1].dig("event", "slug")
    assert_equal %w[Sooner Later], json["sections"].map { |section| section["heading"] }

    admin = @report.report_json(admin: true)
    assert_equal "hidden-draft-cup", admin["items"][0].dig("event", "slug")
  end

  test "the PDF is available only when attached and marked public, and never carries a URL" do
    assert_not @report.report_json["pdf_available"]
    @report.update!(pdf_public: true)
    assert_not @report.report_json["pdf_available"]
    @report.pdf.attach(io: StringIO.new("%PDF-1.4 sample"), filename: "sample.pdf", content_type: "application/pdf")
    assert @report.report_json["pdf_available"]
    assert_not @report.respond_to?(:pdf_url)
    assert_not @report.report_json(admin: true).key?("pdf_url")
  end

  test "rejects non-PDF report files" do
    @report.pdf.attach(io: StringIO.new("not a pdf"), filename: "notes.txt", content_type: "text/plain")
    assert_not @report.valid?
    assert_includes @report.errors[:pdf], "must be a PDF file"
  end

  test "timeline items validate kind, dates and linked events" do
    item = @report.items.new(kind: "parade", name: "Sample")
    assert_not item.valid?
    item = @report.items.new(kind: "activity", name: "Sample", start_date: Date.new(2031, 5, 2), end_date: Date.new(2031, 5, 1))
    assert_not item.valid?
    item = @report.items.new(kind: "tournament", name: "Sample", event_id: 999_999_999)
    assert_not item.valid?
  end

  test "deleting a linked event keeps the timeline item" do
    event = @org.events.create!(name: "Sample Cup", slug: "sample-cup-2031", status: "completed")
    item = @report.items.create!(kind: "tournament", name: "Sample Cup", event: event)
    event.destroy!
    assert_nil item.reload.event_id
  end
end
