require "test_helper"

class SeasonReportsApiTest < ActionDispatch::IntegrationTest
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
    assert_nil report["pdf_url"]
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

    post "/api/v1/admin/season-reports/#{id}/publish", headers: auth(@staff)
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

  test "entries are scoped to their report" do
    other = SeasonReport.create!(year: 2034, title: "Other")
    section = other.sections.create!(heading: "Elsewhere")
    patch "/api/v1/admin/season-reports/#{@report.id}/sections/#{section.id}", headers: auth(@staff), as: :json, params: { heading: "Hijack" }
    assert_response :not_found
    assert_equal "Elsewhere", section.reload.heading
  end

  test "pdf upload validates type and public flag controls the public link" do
    pdf = Rack::Test::UploadedFile.new(StringIO.new("%PDF-1.4 sample"), "application/pdf", original_filename: "sample-report.pdf")
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: pdf }
    assert_response :success
    assert_equal "sample-report.pdf", response.parsed_body.dig("season_report", "pdf_filename")

    text = Rack::Test::UploadedFile.new(StringIO.new("plain"), "text/plain", original_filename: "notes.txt")
    post "/api/v1/admin/season-reports/#{@report.id}/upload_pdf", headers: auth(@staff), params: { file: text }
    assert_response :unprocessable_entity
    assert_equal "sample-report.pdf", @report.reload.pdf.blob.filename.to_s

    @report.publish!
    get "/api/v1/season-reports/2032"
    assert_nil response.parsed_body.dig("season_report", "pdf_url")
    patch "/api/v1/admin/season-reports/#{@report.id}", headers: auth(@staff), as: :json, params: { pdf_public: true }
    get "/api/v1/season-reports/2032"
    assert_match(/sample-report\.pdf/, response.parsed_body.dig("season_report", "pdf_url"))

    delete "/api/v1/admin/season-reports/#{@report.id}/remove_pdf", headers: auth(@staff)
    assert_not @report.reload.pdf_public
  end
end
