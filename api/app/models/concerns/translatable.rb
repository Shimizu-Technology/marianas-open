module Translatable
  extend ActiveSupport::Concern

  included do
    before_save :track_translatable_changes
    after_save :write_translation_changes
    after_commit :enqueue_translation, on: [:create, :update], if: :has_translatable_changes?
    after_rollback :discard_translatable_changes
  end

  class_methods do
    def translatable_fields(*fields)
      @_translatable_fields = fields.map(&:to_s)
    end

    def translatable_field_names
      @_translatable_fields || []
    end

    def translatable_json_fields(*configs)
      @_translatable_json_fields = configs.map do |c|
        result = { field: c[:field].to_s, sub_fields: c[:sub_fields].map(&:to_s) }
        if c[:nested]
          result[:nested] = c[:nested].transform_keys(&:to_s).transform_values { |v| v.map(&:to_s) }
        end
        result
      end
    end

    def translatable_json_field_names
      @_translatable_json_fields || []
    end

    def translation_context(ctx = nil)
      if ctx
        @_translation_context = ctx
      else
        @_translation_context
      end
    end
  end

  def translatable_field_values
    self.class.translatable_field_names.each_with_object({}) do |field, hash|
      val = send(field)
      hash[field] = val if val.present?
    end
  end

  def retranslate!
    service = GtTranslationService.new
    return unless service.configured?

    # After a failure, the retry asks only for the locales still missing (see TranslateRecordJob).
    missing_only = translation_status == "failed"
    update_column(:translation_status, "pending")
    TranslateRecordJob.perform_later(self.class.name, id, "changed_fields" => nil, "cascade" => true,
      "source_digests" => translation_source_digests, "missing_only" => missing_only)
  end

  def translatable_attribute_names
    self.class.translatable_field_names + self.class.translatable_json_field_names.map { |c| c[:field] }
  end

  # Fingerprint of each field's English source (all fields when nil). A job compares them
  # field by field so text queued before a later edit never lands on the newer source.
  def translation_source_digests(fields = nil)
    (fields || translatable_attribute_names).index_with do |field|
      Digest::SHA256.hexdigest(canonical_translation_source(send(field)).to_json)
    end
  end

  private

  # Each save clears only its own fields' translations, but the fields to enqueue add up until
  # commit, so a second save in the same transaction can't drop the first one's job.
  def track_translatable_changes
    changed = translatable_attribute_names.select { |field| will_save_change_to_attribute?(field) }
    @_translatable_changes = (@_translatable_changes || []) | changed
    @_translation_write = plan_translation_write(changed) if persisted?
  end

  # An update edits the stored translations field by field instead of writing this copy's whole
  # column, so a copy loaded before another save (or a finished job) can't restore what it cleared.
  # Translations the caller changed (by assignment or in place) are written, and so are assigned
  # translations for a field whose source changes in the same save, even when they look unchanged.
  # Stored translations of any other changed field describe the old text (and, for lists, the old
  # order), so they go in the same save; readers fall back to English until the job runs.
  def plan_translation_write(changed_fields)
    supplied = {}
    removed = []
    assigned = attribute_came_from_user?("translations")
    if assigned || will_save_change_to_attribute?("translations")
      before = attribute_in_database("translations") || {}
      after = translations || {}
      supplied = after.select { |field, value| before[field] != value || (assigned && changed_fields.include?(field)) }
      removed = before.keys - after.keys
      clear_attribute_changes([ "translations" ])
    end
    removed |= changed_fields - supplied.keys
    { supplied: supplied, removed: removed } if supplied.any? || removed.any?
  end

  def write_translation_changes
    plan = @_translation_write
    @_translation_write = nil
    return unless plan

    expression = "translations"
    binds = []
    if plan[:removed].any?
      expression = "(#{expression} - ARRAY[?]::text[])"
      binds << plan[:removed]
    end
    if plan[:supplied].any?
      expression = "#{expression} || ?::jsonb"
      binds << plan[:supplied].to_json
    end
    sql = self.class.sanitize_sql_array([
      "UPDATE #{self.class.quoted_table_name} SET translations = #{expression} WHERE #{self.class.quoted_primary_key} = ? RETURNING translations",
      *binds, id
    ])
    # exec_query runs the write every time; select_value could answer from the query cache.
    stored = self.class.connection.exec_query(sql).rows.first&.first
    self[:translations] = self.class.type_for_attribute("translations").deserialize(stored)
    clear_attribute_changes([ "translations" ])
  end

  def canonical_translation_source(value)
    case value
    when Hash then value.to_h.stringify_keys.sort.to_h.transform_values { |v| canonical_translation_source(v) }
    when Array then value.map { |v| canonical_translation_source(v) }
    else value
    end
  end

  def has_translatable_changes?
    @_translatable_changes.present?
  end

  def enqueue_translation
    service = GtTranslationService.new
    return unless service.configured?

    changed = @_translatable_changes || []
    update_column(:translation_status, "pending")
    TranslateRecordJob.perform_later(self.class.name, id, "changed_fields" => changed, "cascade" => false,
      "source_digests" => translation_source_digests(changed))
  ensure
    @_translatable_changes = nil
  end

  def discard_translatable_changes
    @_translatable_changes = nil
    @_translation_write = nil
  end
end
