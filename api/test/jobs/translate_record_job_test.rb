require "test_helper"

class TranslateRecordJobTest < ActiveSupport::TestCase
  include ActiveJob::TestHelper

  setup do
    @env = ENV.to_h.slice("GT_API_KEY", "GT_PROJECT_ID")
    ENV["GT_API_KEY"] = "test-key"
    ENV["GT_PROJECT_ID"] = "test-project"
    @translate = GtTranslationService.instance_method(:translate_fields)
    @calls = []
    calls = @calls
    # Fake service: "ja:<text>" for every field and locale, recording what was sent.
    GtTranslationService.define_method(:translate_fields) do |fields, context: nil|
      calls << fields
      fields.transform_values { |text| GtTranslationService::TARGET_LOCALES.index_with { |locale| "#{locale}:#{text}" } }
    end
    @report = SeasonReport.create!(year: 2035, title: "Sample season",
      highlights: [ { value: "1", label: "first sample" }, { value: "2", label: "second sample" } ])
    clear_enqueued_jobs
  end

  teardown do
    GtTranslationService.define_method(:translate_fields, @translate)
    %w[GT_API_KEY GT_PROJECT_ID].each { |key| @env.key?(key) ? ENV[key] = @env[key] : ENV.delete(key) }
  end

  test "clearing a field removes its stored translations in the same save" do
    item = @report.items.create!(kind: "activity", name: "Sample night", notes: "Sample notes",
      translations: { "name" => { "ja" => "ja-name" }, "notes" => { "ja" => "ja-notes" } })
    assert_equal "ja-notes", item.reload.translations.dig("notes", "ja")

    item.update!(notes: "")
    assert_nil item.reload.translations["notes"]
    assert_equal "ja-name", item.translations.dig("name", "ja")
  end

  test "an edit hides the old translation until the job writes a fresh one" do
    @report.update_columns(translations: { "title" => { "ja" => "old ja title" }, "summary" => { "ja" => "old ja summary" } })
    @report.reload.update!(title: "Corrected season")

    assert_nil @report.reload.translations["title"]
    assert_equal "old ja summary", @report.translations.dig("summary", "ja")
    perform_enqueued_jobs
    assert_equal "ja:Corrected season", @report.reload.translations.dig("title", "ja")
    assert_equal [ { "title" => "Corrected season" } ], @calls
  end

  test "translations supplied with the new source are kept" do
    report = SeasonReport.create!(year: 2036, title: "Other season", translations: { "title" => { "ja" => "given" } })
    assert_equal "given", report.reload.translations.dig("title", "ja")
  end

  test "a job queued before a later edit does not write over the newer text" do
    @report.update!(title: "First wording")
    stale = enqueued_jobs.last
    clear_enqueued_jobs
    @report.update!(title: "Second wording")

    TranslateRecordJob.perform_now(*ActiveJob::Arguments.deserialize(stale["arguments"]))
    assert_nil @report.reload.translations["title"]
    assert_empty @calls

    perform_enqueued_jobs
    assert_equal "ja:Second wording", @report.reload.translations.dig("title", "ja")
  end

  test "an edit saved while the translation is in flight wins" do
    report = @report
    GtTranslationService.define_method(:translate_fields) do |fields, context: nil|
      report.class.where(id: report.id).update_all(title: "Edited mid-flight")
      fields.transform_values { |text| { "ja" => "ja:#{text}" } }
    end
    @report.update!(title: "Being translated")
    perform_enqueued_jobs

    assert_nil @report.reload.translations["title"]
  end

  test "a stale job for one field still lets other fields' jobs finish" do
    @report.update!(title: "Title one")
    title_job = enqueued_jobs.last
    clear_enqueued_jobs
    @report.update!(summary: "A sample summary")
    perform_enqueued_jobs

    TranslateRecordJob.perform_now(*ActiveJob::Arguments.deserialize(title_job["arguments"]))
    assert_equal "ja:Title one", @report.reload.translations.dig("title", "ja")
    assert_equal "ja:A sample summary", @report.translations.dig("summary", "ja")
  end

  test "reordering or removing highlights drops translated labels until re-translated" do
    perform_enqueued_jobs { @report.update!(highlights: @report.highlights.reverse) }
    assert_equal [ "ja:second sample", "ja:first sample" ], @report.reload.translations.dig("highlights", "ja").map { |h| h["label"] }

    @report.update_columns(translation_status: "translated")
    @report.update!(highlights: @report.highlights.first(1))
    assert_nil @report.reload.translations["highlights"]
    perform_enqueued_jobs
    assert_equal [ { "value" => "2", "label" => "ja:second sample" } ], @report.reload.translations.dig("highlights", "ja")
  end

  test "other translatable models drop stale translations too" do
    org = Organization.create!(name: "Test Org", slug: "translate-job-org")
    event = org.events.create!(name: "Sample Cup", slug: "sample-cup-translate", status: "upcoming",
      translations: { "name" => { "ja" => "old cup" } })
    event.update!(name: "Renamed Sample Cup")
    assert_nil event.reload.translations["name"]
  end
end
