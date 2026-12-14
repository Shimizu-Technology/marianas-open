class GtTranslationService
  BASE_URL = "https://runtime2.gtx.dev".freeze
  API_VERSION = "2026-03-06.v1".freeze
  TARGET_LOCALES = %w[ja ko zh zh-Hant tl pt].freeze

  # Long text (a season report's timeline notes) takes 20-35 seconds per locale.
  # A request that times out is still billed, so the limit has to cover it.
  DEFAULT_TIMEOUT_SECONDS = 60

  # Raised when a request fails. `partial` holds the locales that were translated, and paid for,
  # before the failure, in the same { field => { locale => text } } shape as a full result.
  class TranslationError < StandardError
    attr_reader :partial

    def initialize(message = nil, partial: {})
      super(message)
      @partial = partial
    end
  end

  def initialize
    @api_key = ENV["GT_API_KEY"]
    @project_id = ENV["GT_PROJECT_ID"]
    @timeout = ENV.fetch("GT_TIMEOUT_SECONDS", DEFAULT_TIMEOUT_SECONDS).to_i.clamp(15, 300)
  end

  def configured?
    @api_key.present? && @project_id.present?
  end

  # Translate a hash of { field_name => english_text } into the target locales.
  # Returns { "field_name" => { "ja" => "...", "ko" => "...", ... }, ... }
  # `locales_for` limits a field to some locales ({ field_name => [locales] }); fields it
  # leaves out get every target locale. A failure raises TranslationError carrying the locales
  # that already succeeded, so the caller can keep them instead of paying for them again.
  def translate_fields(fields, context: nil, locales_for: nil)
    raise TranslationError, "GT API not configured" unless configured?

    results = {}
    fields.each_key { |f| results[f] = {} }

    TARGET_LOCALES.each do |locale|
      requests = {}
      fields.each do |field_name, text|
        next if text.blank?
        next if locales_for&.key?(field_name) && !locales_for[field_name].include?(locale)
        entry = { "source" => text }
        entry["metadata"] = { "context" => context } if context
        requests[field_name] = entry
      end

      next if requests.empty?

      begin
        response = call_api(requests, locale)
      rescue TranslationError => e
        raise TranslationError.new(e.message, partial: results.reject { |_, locales| locales.empty? })
      end

      requests.each_key do |field_name|
        result = response[field_name]
        if result.is_a?(Hash) && result["translation"]
          results[field_name][locale] = result["translation"]
        end
      end
    end

    results
  end

  private

  def call_api(requests, target_locale)
    response = HTTParty.post(
      "#{BASE_URL}/v2/translate",
      headers: {
        "Content-Type" => "application/json",
        "x-gt-api-key" => @api_key,
        "x-gt-project-id" => @project_id,
        "gt-api-version" => API_VERSION
      },
      body: {
        requests: requests,
        targetLocale: target_locale,
        sourceLocale: "en",
        metadata: {}
      }.to_json,
      timeout: @timeout
    )

    unless response.success?
      raise TranslationError, "GT API returned #{response.code}: #{response.body}"
    end

    JSON.parse(response.body)
  rescue Net::OpenTimeout, Net::ReadTimeout => e
    raise TranslationError, "GT API timeout: #{e.message}"
  rescue JSON::ParserError => e
    raise TranslationError, "GT API returned invalid JSON: #{e.message}"
  end
end
