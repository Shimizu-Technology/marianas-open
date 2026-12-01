require "test_helper"

class SeasonReportsApiTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper

  setup do
    @url_options = Rails.application.routes.default_url_options.dup
    Rails.application.routes.default_url_options[:host] = "test.host"
    @org = Organization.create!(name: "Test Org", slug: "sr-api-org")
    @event = @org.events.create!(name: "Sample Pro Cup", slug: "sample-pro-cup-2032", status: "completed", date: Date.new(2032, 4, 1))
    @report = SeasonReport.create!(year: 2032, title: "Sample season", summary: "Sample intro.",
      highlights: [ { value: "7+", label: "sample countries" } ],
      translations: { "title" => { "ja" => "サンプル" }, "highlights" => { "ja" => [ { "value" => "7+", "label" => "サンプル国" } ] } })
    @report.sections.create!(heading: "Overview", body: "Sample body.", translations: { "heading" => { "ko" => "개요" } })
    @report.items.create!(kind: "tournament", name: "Sample Pro Cup", event: @event, local_attendance: "100+", visitor_attendance: "300+")
    @staff = User.create!(email: "sr-staff@example.com", clerk_id: "sr-staff", role: "staff")
    @viewer = User.create!(email: "sr-viewer@example.com", clerk_id: "sr-viewer", role: "viewer")
  end

  teardown { Rails.application.routes.default_url_options = @url_options }

  def auth(user) = { "Authorization" => "Bearer test_token_#{user.id}" }

  test "unpublished reports are a real 404 and hidden from the index and status" do
    get "/api/v1/season-reports/2032"
    assert_response :not_found
    get "/api/v1/season-reports"
    assert_equal [], response.parsed_body["season_reports"]
    get "/api/v1/season-reports/status"
    assert_equal({ "visible" => false, "latest" => nil }, response.parsed_body)
    get "/api/v1/season-reports/not-a-year"
    assert_response :not_found
  end

  test "published reports serve content with every locale's translations" do
    @report.publish!
    get "/api/v1/season-reports/2032"
    assert_response :success
    report = response.parsed_body["season_report"]
    assert_equal "Sample season", report["title"]
    assert_equal "サンプル", report.dig("translations", "title", "ja")
    assert_equal "サンプル国", report.dig("translations", "highlights", "ja", 0, "label")
    assert_equal "개요", report.dig("sections", 0, "translations", "heading", "ko")
    item = report["items"].sole
    assert_equal [ "100+", "300+" ], item.values_at("local_attendance", "visitor_attendance")
    assert_equal "sample-pro-cup-2032", item.dig("event", "slug")
    assert_equal false, report["pdf_available"]
    assert_not report.key?("pdf_url")
    assert_not report.key?("translation_status")

    get "/api/v1/season-reports/status"
    assert_equal({ "visible" => true, "latest" => { "year" => 2032, "title" => "Sample season", "translations" => { "title" => { "ja" => "サンプル" } } } }, response.parsed_body)
  end

  test "index lists only published reports, newest first" do
    older = SeasonReport.create!(year: 2030, title: "Older season")
    SeasonReport.create!(year: 2031, title: "Draft season")
    older.publish!
    @report.publish!
    get "/api/v1/season-reports"
    assert_equal [ 2032, 2030 ], response.parsed_body["season_reports"].map { |report| report["year"] }
  end

  test "admin endpoints require sign-in" do
    get "/api/v1/admin/season-reports"
    assert_response :unauthorized
  end

  test "viewers can list and preview drafts but cannot change them" do
    get "/api/v1/admin/season-reports", headers: auth(@viewer)
    assert_response :success
    assert_equal false, response.parsed_body["season_reports"].sole["published"]

    get "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@viewer)
    assert_response :success
    assert_equal "Sample season", response.parsed_body.dig("season_report", "title")

    post "/api/v1/admin/season-reports/#{@report.id}/publish", headers: auth(@viewer)
    assert_response :forbidden
    assert_not @report.reload.published?
  end

  test "staff manage a report from draft to published" do
    post "/api/v1/admin/season-reports", headers: auth(@staff), as: :json,
      params: { year: 2033, title: "New sample season", highlights: [ { value: "$1,000", label: "sample prizes" } ] }
    assert_response :created
    id = response.parsed_body.dig("season_report", "id")
    assert_equal [ { "value" => "$1,000", "label" => "sample prizes" } ], response.parsed_body.dig("season_report", "highlights")

    patch "/api/v1/admin/season-reports/#{id}", headers: auth(@staff), as: :json, params: { highlights: [] }
    assert_equal [], response.parsed_body.dig("season_report", "highlights")

    post "/api/v1/admin/season-reports/#{id}/sections", headers: auth(@staff), as: :json, params: { heading: "A" }
    a = response.parsed_body.dig("section", "id")
    post "/api/v1/admin/season-reports/#{id}/sections", headers: auth(@staff), as: :json, params: { heading: "B" }
    b = response.parsed_body.dig("section", "id")
    assert_equal 1, response.parsed_body.dig("section", "position")
    post "/api/v1/admin/season-reports/#{id}/sections/reorder", headers: auth(@staff), as: :json, params: { ids: [ b, a ] }
    assert_response :no_content
    post "/api/v1/admin/season-reports/#{id}/sections/reorder", headers: auth(@staff), as: :json, params: { ids: [ b ] }
    assert_response :bad_request

    post "/api/v1/admin/season-reports/#{id}/items", headers: auth(@staff), as: :json,
      params: { kind: "tournament", name: "Linked", event_id: @event.id, local_attendance: "1,000+" }
    assert_response :created
    item = response.parsed_body.dig("item", "id")
    assert_equal "sample-pro-cup-2032", response.parsed_body.dig("item", "event", "slug")
    patch "/api/v1/admin/season-reports/#{id}/items/#{item}", headers: auth(@staff), as: :json, params: { kind: "bogus" }
    assert_response :unprocessable_entity
    patch "/api/v1/admin/season-reports/#{id}/items/#{item}", headers: auth(@staff), as: :json, params: { position: "" }
    assert_response :unprocessable_entity
    patch "/api/v1/admin/season-reports/#{id}/sections/#{a}", headers: auth(@staff), as: :json, params: { position: "" }
    assert_response :unprocessable_entity

    get "/api/v1/admin/season-reports/#{id}", headers: auth(@staff)
    post "/api/v1/admin/season-reports/#{id}/publish", headers: auth(@staff), as: :json,
      params: { content_revision: response.parsed_body.dig("season_report", "content_revision") }
    assert_response :success
    get "/api/v1/season-reports/2033"
    assert_response :success
    body = response.parsed_body["season_report"]
    assert_equal %w[B A], body["sections"].map { |section| section["heading"] }
    assert_equal "Linked", body["items"].sole["name"]

    post "/api/v1/admin/season-reports/#{id}/unpublish", headers: auth(@staff)
    get "/api/v1/season-reports/2033"
    assert_response :not_found
  end

  def admin_revision(report = @report)
    get "/api/v1/admin/season-reports/#{report.id}", headers: auth(@staff)
    response.parsed_body.dig("season_report", "content_revision")
  end

  def publish_with(revision, report = @report)
    post "/api/v1/admin/season-reports/#{report.id}/publish", headers: auth(@staff), as: :json, params: { content_revision: revision }
  end

  test "publishing applies only to the revision the admin loaded" do
    loaded = admin_revision
    SeasonReports::Importer.call({ "year" => 2032, "title" => "Imported sample season",
      "sections" => [ { "heading" => "Imported overview" } ] })

    publish_with(loaded)
    assert_response :conflict
    assert_equal "This report changed since you loaded it. Review the latest version, then publish.", response.parsed_body["error"]
    assert_not @report.reload.published?

    post "/api/v1/admin/season-reports/#{@report.id}/publish", headers: auth(@staff)
    assert_response :unprocessable_entity
    assert_not @report.reload.published?

    publish_with(admin_revision)
    assert_response :success
    assert @report.reload.published?
    get "/api/v1/season-reports/2032"
    assert_equal [ "Imported overview" ], response.parsed_body.dig("season_report", "sections").map { |section| section["heading"] }
  end

  test "every content change moves the revision; translations and publishing do not" do
    seen = [ admin_revision ]
    changed = lambda do |label|
      revision = admin_revision
      assert_operator revision, :>, seen.last, label
      seen << revision
    end
    section = @report.sections.first
    patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { highlights: [ { value: "8+", label: "sample countries" } ] }
    changed.call("highlights")
    patch "/api/v1/admin/season-reports/#{@report.id}/sections/#{section.id}", headers: auth(@staff), as: :json, params: { body: "Edited body." }
    changed.call("section edit")
    post "/api/v1/admin/season-reports/#{@report.id}/sections", headers: auth(@staff), as: :json, params: { heading: "Second" }
    changed.call("section added")
    post "/api/v1/admin/season-reports/#{@report.id}/sections/reorder", headers: auth(@staff), as: :json, params: { ids: @report.sections.reload.map(&:id).reverse }
    changed.call("reorder")
    delete "/api/v1/admin/season-reports/#{@report.id}/items/#{@report.items.first.id}", headers: auth(@staff)
    changed.call("item removed")
    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: upload(PNG, "image/png", "cover.png") }
    assert_equal seen.last + 1, response.parsed_body.dig("season_report", "content_revision"), "upload responses carry the new revision"
    changed.call("cover")

    @report.reload.update_columns(translations: { "title" => { "ja" => "サンプル2" } }, translation_status: "translated")
    patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { title: "Sample season" }
    publish_with(seen.last)
    assert_response :success
    assert_equal seen.last, admin_revision
  end

  test "the public report reads the parent and its rows from one read-only snapshot" do
    @report.publish!
    isolation = []
    callback = lambda do |*, payload|
      next unless payload[:sql].match?(/season_report/)

      isolation << payload[:connection].current_transaction.isolation
    end
    ActiveSupport::Notifications.subscribed(callback, "sql.active_record") { get "/api/v1/season-reports/2032" }
    assert_response :success
    assert_operator isolation.size, :>=, 3
    assert_equal [ :repeatable_read ], isolation.uniq
  end

  test "invalid highlights are refused and leave the saved list unchanged" do
    [ false, "sample", { value: "1", label: "x" }, [ "sample" ], [ { value: [ "1" ], label: "x" } ] ].each do |bad|
      patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { highlights: bad, title: "Changed" }
      assert_response :unprocessable_entity, bad.inspect
      assert_equal [ "Highlights must be a list of { value, label } entries" ], response.parsed_body["errors"]
    end
    post "/api/v1/admin/season-reports", headers: auth(@staff), as: :json, params: { year: 2040, title: "Bad", highlights: false }
    assert_response :unprocessable_entity
    assert_not SeasonReport.exists?(year: 2040)
    @report.reload
    assert_equal "Sample season", @report.title
    assert_equal [ { "value" => "7+", "label" => "sample countries" } ], @report.highlights

    patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { highlights: [] }
    assert_response :success
    assert_equal [], @report.reload.highlights
  end

  def stored?(blob) = ActiveStorage::Blob.exists?(blob.id) || blob.service.exist?(blob.key)

  test "removing or replacing the PDF deletes the old file at once" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 first", "application/pdf", "first.pdf") }
    first = @report.reload.pdf.blob
    get "/api/v1/admin/season-reports/#{@report.id}/pdf", headers: auth(@staff)
    first_link = URI(response.parsed_body["url"]).request_uri

    assert_no_enqueued_jobs(only: ActiveStorage::PurgeJob) do
      post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 second", "application/pdf", "second.pdf") }
    end
    assert_response :success
    assert_not stored?(first), "the replaced PDF is gone from storage"
    get first_link
    assert_response :not_found
    second = @report.reload.pdf.blob

    delete "/api/v1/admin/season-reports/#{@report.id}/remove_pdf", headers: auth(@staff)
    assert_response :success
    assert_not stored?(second), "the removed PDF is gone from storage"
    assert_not @report.reload.pdf.attached?
  end

  # Temporarily replaces one method on one object, then restores it.
  def overriding(object, name, impl)
    original = object.method(name)
    object.define_singleton_method(name, &impl)
    yield
  ensure
    object.singleton_class.remove_method(name)
    object.define_singleton_method(name, original) unless object.respond_to?(name)
  end

  test "a file replacement and its revision move together" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 first", "application/pdf", "first.pdf") }
    first = @report.reload.pdf.blob
    loaded = admin_revision

    # If the revision can't move, the new file must not be attached either.
    blobs_before = ActiveStorage::Blob.count
    overriding(SeasonReport, :bump_content_revision!, ->(_id) { raise ActiveRecord::StatementInvalid, "revision write failed" }) do
      assert_raises(ActiveRecord::StatementInvalid) do
        post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 second", "application/pdf", "second.pdf") }
      end
    end
    assert_equal first.id, @report.reload.pdf.blob.id, "the first PDF stays attached"
    assert stored?(first)
    assert_equal blobs_before, ActiveStorage::Blob.count, "the staged upload is cleaned up"

    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 second", "application/pdf", "second.pdf") }
    assert_response :success
    publish_with(loaded)
    assert_response :conflict
    assert_not @report.reload.published?
  end

  test "a failed upload leaves the current file in place" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 first", "application/pdf", "first.pdf") }
    first = @report.reload.pdf.blob
    revision = admin_revision

    overriding(ActiveStorage::Blob, :create_and_upload!, ->(**) { raise IOError, "upload failed" }) do
      post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 second", "application/pdf", "second.pdf") }
    end
    assert_response :bad_gateway
    assert_equal first.id, @report.reload.pdf.blob.id
    assert stored?(first)
    assert_equal revision, admin_revision
  end

  test "a failed storage delete keeps the attachment so Remove can be retried" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 first", "application/pdf", "first.pdf") }
    @report.update!(pdf_public: true)
    blob = @report.reload.pdf.blob

    overriding(blob.service, :delete, ->(_key) { raise IOError, "storage unavailable" }) do
      delete "/api/v1/admin/season-reports/#{@report.id}/remove_pdf", headers: auth(@staff)
    end
    assert_response :bad_gateway
    assert @report.reload.pdf.attached?, "the attachment is kept"
    assert @report.pdf_public?, "nothing else changed"

    delete "/api/v1/admin/season-reports/#{@report.id}/remove_pdf", headers: auth(@staff)
    assert_response :success
    assert_not stored?(blob)
    assert_not @report.reload.pdf.attached?
    assert_not @report.pdf_public?
  end

  test "removing or replacing the cover deletes the old image at once" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: upload(PNG, "image/png", "first.png") }
    first = @report.reload.cover_image.blob
    first_url = URI(response.parsed_body.dig("season_report", "cover_image_url")).request_uri
    get first_url
    assert_response :redirect

    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: upload(PNG, "image/png", "second.png") }
    assert_not stored?(first)
    get first_url
    assert_response :not_found
    second = @report.reload.cover_image.blob

    delete "/api/v1/admin/season-reports/#{@report.id}/remove_cover", headers: auth(@staff)
    assert_not stored?(second)
    assert_nil response.parsed_body.dig("season_report", "cover_image_url")
  end

  test "entries are scoped to their report" do
    other = SeasonReport.create!(year: 2034, title: "Other")
    section = other.sections.create!(heading: "Elsewhere")
    patch "/api/v1/admin/season-reports/#{@report.id}/sections/#{section.id}", headers: auth(@staff), as: :json, params: { heading: "Hijack" }
    assert_response :not_found
    assert_equal "Elsewhere", section.reload.heading
  end

  def upload(body, type, name) = Rack::Test::UploadedFile.new(StringIO.new(body), type, original_filename: name)

  PNG = "\x89PNG\r\n\x1A\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1F\x15\xC4\x89".b

  def follow_pdf_redirect
    assert_response :redirect
    assert_equal "private, no-store", response.headers["Cache-Control"]
    link = URI(response.location).request_uri
    travel(SeasonReport::PDF_LINK_LIFETIME + 1.minute) do
      get link
      assert_response :not_found, "the signed link expires"
    end
    get link
    assert_response :success
    response.body
  end

  test "the PDF is served only while the report is published and the PDF is public" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 sample", "application/pdf", "sample-report.pdf") }
    assert_response :success
    assert_equal [ "sample-report.pdf", true, false ], response.parsed_body["season_report"].values_at("pdf_filename", "pdf_attached", "pdf_available")

    get "/api/v1/season-reports/2032/pdf"
    assert_response :not_found
    @report.publish!
    get "/api/v1/season-reports/2032/pdf"
    assert_response :not_found, "hidden until pdf_public is on"

    patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { pdf_public: true }
    get "/api/v1/season-reports/2032"
    assert_equal true, response.parsed_body.dig("season_report", "pdf_available")
    get "/api/v1/season-reports/2032/pdf"
    assert_equal "%PDF-1.4 sample", follow_pdf_redirect

    patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { pdf_public: false }
    get "/api/v1/season-reports/2032/pdf"
    assert_response :not_found
    get "/api/v1/season-reports/2032"
    assert_equal false, response.parsed_body.dig("season_report", "pdf_available")

    @report.update!(pdf_public: true)
    @report.unpublish!
    get "/api/v1/season-reports/2032/pdf"
    assert_response :not_found

    delete "/api/v1/admin/season-reports/#{@report.id}/remove_pdf", headers: auth(@staff)
    assert_not @report.reload.pdf_public
  end

  test "no stored file URL for the PDF appears in public or admin JSON" do
    @report.pdf.attach(io: StringIO.new("%PDF-1.4 sample"), filename: "sample-report.pdf", content_type: "application/pdf")
    @report.update!(pdf_public: true)
    @report.publish!
    key = @report.pdf.blob.key
    signed_id = @report.pdf.blob.signed_id

    [ [ "/api/v1/season-reports/2032", {} ], [ "/api/v1/admin/season-reports/#{@report.id}", auth(@viewer) ],
      [ "/api/v1/admin/season-reports", auth(@viewer) ], [ "/api/v1/season-reports", {} ] ].each do |path, headers|
      get path, headers: headers
      assert_response :success
      assert_no_match(/#{key}|#{Regexp.escape(signed_id)}|active_storage|sample-report\.pdf/, response.body.sub('"pdf_filename":"sample-report.pdf"', ""), path)
    end
  end

  test "staff get a short-lived PDF link from the admin route, even for drafts" do
    get "/api/v1/admin/season-reports/#{@report.id}/pdf", headers: auth(@viewer)
    assert_response :not_found
    @report.pdf.attach(io: StringIO.new("%PDF-1.4 draft"), filename: "draft.pdf", content_type: "application/pdf")

    get "/api/v1/admin/season-reports/#{@report.id}/pdf"
    assert_response :unauthorized
    get "/api/v1/admin/season-reports/#{@report.id}/pdf", headers: auth(@viewer)
    assert_response :success
    assert_equal 300, response.parsed_body["expires_in"]
    get URI(response.parsed_body["url"]).request_uri
    assert_equal "%PDF-1.4 draft", response.body
  end

  test "uploads are checked by their bytes and size before attaching" do
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("%PDF-1.4 sample", "application/pdf", "sample-report.pdf") }
    assert_response :success

    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("plain text, not a pdf", "application/pdf", "fake.pdf") }
    assert_response :unprocessable_entity
    assert_equal [ "Report PDF must be a PDF file" ], response.parsed_body["errors"]
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload(PNG, "application/pdf", "image.pdf") }
    assert_response :unprocessable_entity
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: "%PDF-1.4 not a file" }
    assert_response :unprocessable_entity
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: upload("", "application/pdf", "empty.pdf") }
    assert_equal [ "Report PDF is empty" ], response.parsed_body["errors"]
    assert_equal "sample-report.pdf", @report.reload.pdf.blob.filename.to_s

    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: upload("plain text", "image/png", "cover.png") }
    assert_response :unprocessable_entity
    assert_equal [ "Cover image must be a JPEG, PNG, or WebP image" ], response.parsed_body["errors"]
    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: upload("%PDF-1.4 sample", "image/png", "cover.png") }
    assert_response :unprocessable_entity
    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: upload(PNG, "text/plain", "cover.txt") }
    assert_response :success
    assert_equal "image/png", @report.reload.cover_image.blob.content_type
    assert_match(/cover\.txt/, response.parsed_body.dig("season_report", "cover_image_url"))
  end

  test "oversized uploads are refused before attaching" do
    big_pdf = upload("%PDF-1.4 ".b + ("x" * (SeasonReport::MAX_PDF_BYTES - 8)), "application/pdf", "big.pdf")
    assert_no_difference "ActiveStorage::Blob.count" do
      post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: big_pdf }
    end
    assert_response :unprocessable_entity
    assert_equal [ "Report PDF must be smaller than 25 MB" ], response.parsed_body["errors"]

    big_png = upload(PNG + ("x" * SeasonReport::MAX_COVER_BYTES), "image/png", "big.png")
    post "/api/v1/admin/season-reports/#{@report.id}/upload_cover", headers: auth(@staff), params: { image: big_png }
    assert_response :unprocessable_entity
    assert_equal [ "Cover image must be smaller than 10 MB" ], response.parsed_body["errors"]
    assert_not @report.reload.pdf.attached?
    assert_not @report.cover_image.attached?
  end
end
