require "test_helper"

class GtTranslationServiceTest < ActiveSupport::TestCase
  Response = Struct.new(:code, :body) do
    def success? = code == 200
  end

  setup do
    @env = ENV.to_h.slice("GT_API_KEY", "GT_PROJECT_ID", "GT_TIMEOUT_SECONDS")
    ENV["GT_API_KEY"] = "test-key"
    ENV["GT_PROJECT_ID"] = "test-project"
    ENV.delete("GT_TIMEOUT_SECONDS")
    @original_post = HTTParty.method(:post)
    @requests = []
  end

  teardown do
    HTTParty.define_singleton_method(:post, @original_post)
    %w[GT_API_KEY GT_PROJECT_ID GT_TIMEOUT_SECONDS].each { |key| @env.key?(key) ? ENV[key] = @env[key] : ENV.delete(key) }
  end

  # Answers "<locale>:<text>" for each requested field, or the given response for a failing locale.
  def stub_api(fail_on: nil, failure: Response.new(402, '{"code":"credits_insufficient"}'))
    requests = @requests
    HTTParty.define_singleton_method(:post) do |_url, **options|
      body = JSON.parse(options[:body])
      requests << { locale: body["targetLocale"], fields: body["requests"].keys, timeout: options[:timeout] }
      next failure if body["targetLocale"] == fail_on

      Response.new(200, body["requests"].transform_values { |entry| { "translation" => "#{body['targetLocale']}:#{entry['source']}" } }.to_json)
    end
  end

  test "requests allow a minute by default, enough for long text" do
    stub_api
    GtTranslationService.new.translate_fields({ "title" => "Sample" })
    assert_equal [ 60 ], @requests.map { |r| r[:timeout] }.uniq
  end

  test "GT_TIMEOUT_SECONDS overrides the limit within sensible bounds" do
    stub_api
    ENV["GT_TIMEOUT_SECONDS"] = "90"
    GtTranslationService.new.translate_fields({ "title" => "Sample" })
    ENV["GT_TIMEOUT_SECONDS"] = "2"
    GtTranslationService.new.translate_fields({ "title" => "Sample" })
    assert_equal [ 90, 15 ], @requests.map { |r| r[:timeout] }.uniq
  end

  test "a failure carries the locales that already succeeded" do
    stub_api(fail_on: "zh")
    error = assert_raises(GtTranslationService::TranslationError) do
      GtTranslationService.new.translate_fields({ "title" => "Sample", "body" => "Text" })
    end

    assert_match "402", error.message
    assert_equal({ "ja" => "ja:Sample", "ko" => "ko:Sample" }, error.partial["title"])
    assert_equal({ "ja" => "ja:Text", "ko" => "ko:Text" }, error.partial["body"])
    assert_equal %w[ja ko zh], @requests.map { |r| r[:locale] }
  end

  test "a failure on the first locale carries nothing" do
    stub_api(fail_on: "ja")
    error = assert_raises(GtTranslationService::TranslationError) do
      GtTranslationService.new.translate_fields({ "title" => "Sample" })
    end
    assert_equal({}, error.partial)
  end

  test "a timeout is billed work lost, so it carries the locales that finished" do
    requests = @requests
    HTTParty.define_singleton_method(:post) do |_url, **options|
      body = JSON.parse(options[:body])
      requests << body["targetLocale"]
      raise Net::ReadTimeout if body["targetLocale"] == "ko"

      Response.new(200, body["requests"].transform_values { |entry| { "translation" => "#{body['targetLocale']}:#{entry['source']}" } }.to_json)
    end
    error = assert_raises(GtTranslationService::TranslationError) do
      GtTranslationService.new.translate_fields({ "notes" => "Long notes" })
    end

    assert_match "timeout", error.message
    assert_equal({ "notes" => { "ja" => "ja:Long notes" } }, error.partial)
  end
end
