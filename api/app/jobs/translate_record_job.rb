class TranslateRecordJob < ApplicationJob
  queue_as :default

  discard_on ActiveJob::DeserializationError

  def perform(class_name, record_id, options = {})
    changed_fields = options["changed_fields"] # nil = translate all, array = only those
    cascade = options.fetch("cascade", false)

    klass = class_name.safe_constantize
    return unless klass&.include?(Translatable)

    record = klass.find_by(id: record_id)
    return unless record

    # Each field is checked on its own: a later edit to one field queues its own job and must
    # not cost the other fields their translation. Jobs queued without digests check against
    # the source as it is now, which still guards against edits made while translating.
    digests = options["source_digests"].presence || record.translation_source_digests(changed_fields)
    fields = fresh_fields(record, digests)
    if fields.empty?
      Rails.logger.info("[TranslateRecordJob] Skipped #{class_name}##{record_id}: source changed since it was queued")
      # The newer save's job doesn't cascade, so the children still need this refresh.
      refresh_children(record) if cascade
      return
    end

    service = GtTranslationService.new
    unless service.configured?
      Rails.logger.warn("[TranslateRecordJob] GT API not configured, skipping #{class_name}##{record_id}")
      return
    end

    updates = {}
    list_updates = {}

    text_fields = record.translatable_field_values.select { |k, _| fields.include?(k) }
    # Retrying a failed record ("missing_only") asks only for the locales it is missing. A save
    # that changes a field clears that field's stored translations, so whatever is still stored
    # matches the current English and was already paid for.
    locales_for = missing_locales(record, text_fields.keys) if options["missing_only"]
    text_fields = text_fields.reject { |field, _| locales_for&.dig(field)&.empty? }
    if text_fields.any?
      translations = service.translate_fields(text_fields, context: klass.translation_context, locales_for: locales_for)
      translations.each do |field, locales|
        updates[field] = locales
      end
    end
    text_done = true

    json_configs = record.class.respond_to?(:translatable_json_field_names) ? record.class.translatable_json_field_names : []
    json_configs = json_configs.select { |c| fields.include?(c[:field].to_s) }

    json_configs.each do |config|
      field_name = config[:field].to_s
      sub_fields = config[:sub_fields].map(&:to_s)
      nested = config[:nested] || {}
      items = record.send(field_name)
      next if items.blank? || !items.is_a?(Array)

      translated_items = translate_json_array(service, items, sub_fields, nested, klass.translation_context)
      list_updates[field_name] = translated_items if translated_items
    end

    # The API call is slow; an edit saved meanwhile queues its own job, so write only the
    # fields whose source still matches what was translated.
    written, skipped = record.with_lock do
      current = fresh_fields(record, digests)
      skipped = digests.keys - current
      merged = record.translations.deep_dup
      updates.slice(*current).each { |field, locales| merged[field] = (merged[field] || {}).merge(locales) }
      merged.merge!(list_updates.slice(*current))
      # A superseded field's newer job is queued and owns the status, which its save set to pending.
      columns = { translations: merged }
      columns[:translation_status] = "translated" if skipped.empty?
      record.update_columns(columns)
      [ (updates.keys + list_updates.keys) & current, skipped ]
    end
    if skipped.any?
      Rails.logger.info("[TranslateRecordJob] Skipped #{class_name}##{record_id} #{skipped.join(', ')}: source changed while translating")
    end
    Rails.logger.info("[TranslateRecordJob] Translated #{class_name}##{record_id}: #{written.join(', ')}") if written.any?

    refresh_children(record) if cascade
  rescue GtTranslationService::TranslationError => e
    Rails.logger.error("[TranslateRecordJob] Failed #{class_name}##{record_id}: #{e.message}")
    # A failure only reports on text that is still current; a newer save owns the status otherwise.
    return unless record && digests

    # Keep the text translations that finished before the failure; they were paid for, and a
    # retry then asks only for the missing locales. List fields are written whole or not at all.
    kept = text_done ? updates : e.partial
    record.with_lock do
      current = fresh_fields(record, digests)
      if kept.present?
        merged = record.translations.deep_dup
        kept.slice(*current).each { |field, locales| merged[field] = (merged[field] || {}).merge(locales) }
        record.update_column(:translations, merged)
      end
      record.update_column(:translation_status, "failed") if current.size == digests.size
    end
  end

  private

  def missing_locales(record, fields)
    fields.index_with do |field|
      stored = (record.translations || {})[field] || {}
      GtTranslationService::TARGET_LOCALES.reject { |locale| stored[locale].present? }
    end
  end

  def refresh_children(record)
    return unless record.is_a?(Event)

    record.event_schedule_items.where.not(translation_status: "pending").find_each(&:retranslate!)
    record.prize_categories.where.not(translation_status: "pending").find_each(&:retranslate!)
    record.event_accommodations.where.not(translation_status: "pending").find_each(&:retranslate!)
  end

  def fresh_fields(record, digests)
    current = record.translation_source_digests(digests.keys)
    digests.keys.select { |field| current[field] == digests[field] }
  end

  def translate_json_array(service, items, sub_fields, nested, context)
    all_texts = {}

    items.each_with_index do |item, idx|
      sub_fields.each do |sf|
        text = item[sf].presence || item[sf.to_sym].presence
        next unless text.is_a?(String) && text.present?
        all_texts["#{idx}.#{sf}"] = text
      end

      nested.each do |nested_key, nested_sub_fields|
        nested_arr = item[nested_key] || item[nested_key.to_sym]
        next unless nested_arr.is_a?(Array)

        nested_arr.each_with_index do |nested_item, nidx|
          nested_sub_fields.each do |nsf|
            text = nested_item[nsf].presence || nested_item[nsf.to_sym].presence
            next unless text.is_a?(String) && text.present?
            all_texts["#{idx}.#{nested_key}.#{nidx}.#{nsf}"] = text
          end
        end
      end
    end

    return nil if all_texts.empty?

    translations = service.translate_fields(all_texts, context: context)

    result = {}
    GtTranslationService::TARGET_LOCALES.each do |locale|
      result[locale] = items.map.with_index do |item, idx|
        translated_item = item.is_a?(Hash) ? item.dup : item.to_h.dup

        sub_fields.each do |sf|
          key = "#{idx}.#{sf}"
          translated_item[sf] = translations[key][locale] if translations.dig(key, locale)
        end

        nested.each do |nested_key, nested_sub_fields|
          nested_arr = item[nested_key] || item[nested_key.to_sym]
          next unless nested_arr.is_a?(Array)

          translated_item[nested_key] = nested_arr.map.with_index do |nested_item, nidx|
            tn = nested_item.is_a?(Hash) ? nested_item.dup : nested_item.to_h.dup
            nested_sub_fields.each do |nsf|
              key = "#{idx}.#{nested_key}.#{nidx}.#{nsf}"
              tn[nsf] = translations[key][locale] if translations.dig(key, locale)
            end
            tn
          end
        end

        translated_item
      end
    end
    result
  end
end
