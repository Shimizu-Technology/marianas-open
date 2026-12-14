require "test_helper"

class TranslateRecordJobTest < ActiveSupport::TestCase
  include ActiveJob::TestHelper

  setup do
    @env = ENV.to_h.slice("GT_API_KEY", "GT_PROJECT_ID")
    ENV["GT_API_KEY"] = "test-key"
    ENV["GT_PROJECT_ID"] = "test-project"
    @translate = GtTranslationService.instance_method(:translate_fields)
    @calls = []
    @locale_requests = []
    calls = @calls
    locale_requests = @locale_requests
    # Fake service: "<locale>:<text>" for every field and requested locale, recording what was sent.
    GtTranslationService.define_method(:translate_fields) do |fields, context: nil, locales_for: nil|
      calls << fields
      locale_requests << locales_for
      fields.to_h do |field, text|
        [ field, (locales_for&.dig(field) || GtTranslationService::TARGET_LOCALES).index_with { |locale| "#{locale}:#{text}" } ]
      end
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
    GtTranslationService.define_method(:translate_fields) do |fields, context: nil, **|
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

  test "a copy loaded before another save cannot restore the translation that save cleared" do
    @report.update_columns(summary: "Sample summary",
      translations: { "title" => { "ja" => "old ja title" }, "summary" => { "ja" => "old ja summary" } })
    copy_a = SeasonReport.find(@report.id)
    copy_b = SeasonReport.find(@report.id)

    copy_a.update!(title: "Retitled season")
    copy_b.update!(summary: "Rewritten summary")
    assert_equal({}, @report.reload.translations.slice("title", "summary"))
    assert_equal({}, copy_b.translations.slice("title", "summary"), "the saved copy holds the stored value")
  end

  test "a finished job's translation survives a save from a copy loaded before it ran" do
    stale_copy = SeasonReport.find(@report.id)
    @report.update!(title: "Fresh title")
    perform_enqueued_jobs
    assert_equal "ja:Fresh title", @report.reload.translations.dig("title", "ja")

    stale_copy.update!(subtitle: "A sample subtitle")
    assert_equal "ja:Fresh title", @report.reload.translations.dig("title", "ja")
  end

  test "translations changed in place alongside the new source are kept, and merged per field" do
    @report.update_columns(translations: { "title" => { "ja" => "old ja title" }, "summary" => { "ja" => "old ja summary" } })
    stale_copy = SeasonReport.find(@report.id)
    @report.update_columns(translations: @report.translations.merge("subtitle" => { "ja" => "written meanwhile" }))

    stale_copy.translations["title"] = { "ja" => "fresh ja title" }
    stale_copy.title = "Corrected season"
    stale_copy.save!
    stored = @report.reload.translations
    assert_equal({ "ja" => "fresh ja title" }, stored["title"])
    assert_equal "old ja summary", stored.dig("summary", "ja")
    assert_equal "written meanwhile", stored.dig("subtitle", "ja"), "keys the copy never saw are left alone"
  end

  test "translations assigned with a source change are kept even when they equal the stored ones" do
    @report.update_columns(translations: { "title" => { "ja" => "kept ja title" } })
    @report.reload.update!(title: "Corrected season", translations: @report.translations.deep_dup)
    assert_equal "kept ja title", @report.reload.translations.dig("title", "ja")
  end

  test "a superseded field is skipped while the batch's other fields are written" do
    @report.update!(title: "Batch title", summary: "Batch summary")
    batch_job = enqueued_jobs.last
    clear_enqueued_jobs
    @report.update!(title: "Newest title")
    newest_job = enqueued_jobs.last

    TranslateRecordJob.perform_now(*ActiveJob::Arguments.deserialize(batch_job["arguments"]))
    @report.reload
    assert_equal "ja:Batch summary", @report.translations.dig("summary", "ja")
    assert_nil @report.translations["title"]
    assert_equal "pending", @report.translation_status, "the title is still waiting on its own job"
    assert_equal [ { "summary" => "Batch summary" } ], @calls, "only fresh fields are sent"

    TranslateRecordJob.perform_now(*ActiveJob::Arguments.deserialize(newest_job["arguments"]))
    @report.reload
    assert_equal "ja:Newest title", @report.translations.dig("title", "ja")
    assert_equal "ja:Batch summary", @report.translations.dig("summary", "ja")
    assert_equal "translated", @report.translation_status
  end

  test "a field superseded during the API call is skipped and leaves the status pending" do
    report = @report
    GtTranslationService.define_method(:translate_fields) do |fields, context: nil, **|
      report.class.where(id: report.id).update_all(title: "Edited mid-flight", translation_status: "pending")
      fields.transform_values { |text| { "ja" => "ja:#{text}" } }
    end
    @report.update!(title: "Being translated", summary: "Also translated")
    perform_enqueued_jobs

    @report.reload
    assert_nil @report.translations["title"]
    assert_equal "ja:Also translated", @report.translations.dig("summary", "ja")
    assert_equal "pending", @report.translation_status
  end

  test "a failure does not overwrite the status of a save made while translating" do
    report = @report
    GtTranslationService.define_method(:translate_fields) do |*, **|
      report.class.where(id: report.id).update_all(title: "Edited mid-flight", translation_status: "translated")
      raise GtTranslationService::TranslationError, "sample outage"
    end
    @report.update!(title: "First wording")
    perform_enqueued_jobs
    assert_equal "translated", @report.reload.translation_status

    GtTranslationService.define_method(:translate_fields) { |*, **| raise GtTranslationService::TranslationError, "sample outage" }
    @report.update!(title: "Second wording")
    perform_enqueued_jobs
    assert_equal "failed", @report.reload.translation_status
  end

  test "other translatable models drop stale translations too" do
    org = Organization.create!(name: "Test Org", slug: "translate-job-org")
    event = org.events.create!(name: "Sample Cup", slug: "sample-cup-translate", status: "upcoming",
      translations: { "name" => { "ja" => "old cup" } })
    event.update!(name: "Renamed Sample Cup")
    assert_nil event.reload.translations["name"]

    event.update_columns(description: "Sample description",
      translations: { "name" => { "ja" => "ja cup" }, "description" => { "ja" => "ja description" } })
    copy_a = Event.find(event.id)
    copy_b = Event.find(event.id)
    copy_a.update!(name: "Sample Cup Again")
    copy_b.update!(description: "New sample description")
    assert_equal({}, event.reload.translations.slice("name", "description"))
  end

  test "an event refresh whose every field is stale still refreshes the event's schedule" do
    org = Organization.create!(name: "Test Org", slug: "translate-cascade-org")
    event = org.events.create!(name: "Sample Cup", slug: "sample-cup-cascade", status: "upcoming")
    item = event.event_schedule_items.create!(time: "9:00", description: "Sample check-in")
    perform_enqueued_jobs
    item.update_columns(translation_status: "translated", translations: { "description" => { "ja" => "stale ja" } })
    @calls.clear

    # Every field was edited after this refresh was queued; those edits queue their own jobs.
    outdated = event.translation_source_digests.transform_values { "outdated" }
    TranslateRecordJob.perform_now("Event", event.id, "changed_fields" => nil, "cascade" => true, "source_digests" => outdated)
    assert_empty @calls, "no parent text is sent once every field is stale"
    perform_enqueued_jobs
    assert_equal [ { "description" => "Sample check-in" } ], @calls
    assert_equal "ja:Sample check-in", item.reload.translations.dig("description", "ja")
  end

  test "two saves in one transaction queue both fields" do
    SeasonReport.transaction do
      @report.update!(title: "Retitled in a batch")
      @report.update!(summary: "Summarized in a batch")
    end
    assert_equal 1, enqueued_jobs.size
    perform_enqueued_jobs
    @report.reload
    assert_equal "ja:Retitled in a batch", @report.translations.dig("title", "ja")
    assert_equal "ja:Summarized in a batch", @report.translations.dig("summary", "ja")
  end

  test "a rolled-back save queues nothing for the next save" do
    SeasonReport.transaction do
      @report.update!(title: "Never committed")
      raise ActiveRecord::Rollback
    end
    assert_no_enqueued_jobs
    @report.reload.update!(summary: "Committed summary")
    perform_enqueued_jobs
    assert_equal [ { "summary" => "Committed summary" } ], @calls
  end

  test "translation writes run every time inside a query cache block" do
    ActiveRecord::Base.cache do
      %w[B C B].each { |text| @report.update!(translations: { "title" => { "ja" => text } }) }
    end
    assert_equal "B", @report.translations.dig("title", "ja")
    assert_equal "B", @report.reload.translations.dig("title", "ja")
  end

  test "a failure keeps the locales that finished and marks the record failed" do
    GtTranslationService.define_method(:translate_fields) do |*, **|
      raise GtTranslationService::TranslationError.new("GT API returned 402",
        partial: { "title" => { "ja" => "ja:Paid for", "ko" => "ko:Paid for" } })
    end
    @report.update!(title: "Paid for")
    perform_enqueued_jobs

    @report.reload
    assert_equal "failed", @report.translation_status
    assert_equal({ "ja" => "ja:Paid for", "ko" => "ko:Paid for" }, @report.translations["title"])
  end

  test "partial locales are not written over a newer edit" do
    report = @report
    GtTranslationService.define_method(:translate_fields) do |*, **|
      report.class.where(id: report.id).update_all(title: "Edited mid-flight")
      raise GtTranslationService::TranslationError.new("timeout", partial: { "title" => { "ja" => "ja:Old" } })
    end
    @report.update!(title: "Old")
    perform_enqueued_jobs
    assert_nil @report.reload.translations["title"]
  end

  test "retrying a failed record asks only for the locales it is missing" do
    @report.update_columns(translation_status: "failed",
      translations: { "title" => { "ja" => "kept ja", "ko" => "kept ko" } })
    @report.reload.retranslate!
    perform_enqueued_jobs

    title_request = @locale_requests.compact.find { |request| request.key?("title") }
    assert_equal %w[zh zh-Hant tl pt], title_request["title"]
    @report.reload
    assert_equal "translated", @report.translation_status
    assert_equal "kept ja", @report.translations.dig("title", "ja")
    assert_equal "pt:Sample season", @report.translations.dig("title", "pt")
  end

  test "a failed record whose locales are all stored becomes translated without a request" do
    full = GtTranslationService::TARGET_LOCALES.index_with { |locale| "#{locale}:Sample season" }
    @report.update_columns(translation_status: "failed", translations: { "title" => full })
    TranslateRecordJob.perform_now("SeasonReport", @report.id, "changed_fields" => [ "title" ],
      "source_digests" => @report.translation_source_digests([ "title" ]), "missing_only" => true)

    assert_empty @calls
    assert_equal "translated", @report.reload.translation_status
  end

  test "re-translating a translated record still refreshes every locale" do
    @report.update_columns(translation_status: "translated", translations: { "title" => { "ja" => "old ja" } })
    @report.reload.retranslate!
    perform_enqueued_jobs

    assert @locale_requests.all?(&:nil?)
    assert_equal "ja:Sample season", @report.reload.translations.dig("title", "ja")
  end
end
