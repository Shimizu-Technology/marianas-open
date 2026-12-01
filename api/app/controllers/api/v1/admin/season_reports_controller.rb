module Api
  module V1
    module Admin
      class SeasonReportsController < BaseController
        include ActiveStorage::SetCurrent

        before_action :set_report, except: [ :index, :create ]
        before_action :reject_invalid_highlights, only: [ :create, :update ]

        STALE_REVISION_MESSAGE = "This report changed since you loaded it. Review the latest version, then publish.".freeze

        def index
          reports = SeasonReport.newest_first.includes(:sections, :items)
          render json: {
            season_reports: reports.map do |report|
              report.summary_json.merge(
                "published" => report.published,
                "sections_count" => report.sections.size,
                "items_count" => report.items.size,
                "updated_at" => report.updated_at
              )
            end
          }
        end

        # Staff and viewers preview unpublished reports through this payload.
        def show
          render_report
        end

        def create
          report = SeasonReport.new(report_params)
          if report.save
            render json: { season_report: report.report_json(admin: true) }, status: :created
          else
            render_errors(report)
          end
        end

        def update
          @report.update(report_params) ? render_report : render_errors(@report)
        end

        def destroy
          @report.destroy
          head :no_content
        end

        # The editor sends the content_revision it showed, so a publish never puts live content
        # (an import, another admin's edit) that nobody reviewed.
        def publish
          revision = params[:content_revision].to_s
          return render json: { error: "content_revision is required. Reload the report, then publish." }, status: :unprocessable_entity unless revision.match?(/\A\d+\z/)

          @report.publish!(revision: revision.to_i)
          render_report
        rescue SeasonReport::StaleRevision
          render json: { error: STALE_REVISION_MESSAGE, code: "stale_revision" }, status: :conflict
        end

        def unpublish
          @report.unpublish!
          render_report
        end

        # Admin requests carry a bearer token, so the browser cannot follow a redirect here.
        # Hand back the same short-lived link the public route redirects to.
        def pdf
          return render json: { error: "No PDF uploaded" }, status: :not_found unless @report.pdf.attached?

          response.headers["Cache-Control"] = "no-store"
          render json: { url: @report.pdf_download_url, expires_in: SeasonReport::PDF_LINK_LIFETIME.to_i }
        end

        def upload_cover
          attach(:cover_image, params[:image], "No image provided")
        end

        def remove_cover
          remove_file(:cover_image)
        end

        def upload_pdf
          attach(:pdf, params[:file], "No PDF provided")
        end

        def remove_pdf
          remove_file(:pdf) { @report.update!(pdf_public: false) }
        end

        private

        def set_report
          @report = SeasonReport.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          render json: { error: "Season report not found" }, status: :not_found
        end

        def report_params
          permitted = params.permit(:year, :title, :subtitle, :summary, :pdf_public, highlights: [ :value, :label ])
          permitted[:highlights] = [] if params.key?(:highlights) && (params[:highlights].nil? || params[:highlights] == [])
          permitted
        end

        # Checked on the raw param: strong params would drop a malformed value and save an empty list.
        # [] or null clears the highlights; anything else that isn't a list of objects is refused.
        def reject_invalid_highlights
          return unless params.key?(:highlights)

          raw = params[:highlights]
          valid = raw.nil? || (raw.is_a?(Array) && raw.all? do |entry|
            entry.is_a?(ActionController::Parameters) &&
              entry.slice(:value, :label).values.none? { |part| part.is_a?(Array) || part.is_a?(ActionController::Parameters) }
          end)
          render_errors_list([ "Highlights must be a list of { value, label } entries" ]) unless valid
        end

        # A persisted attach saves the record, so validation failures leave the previous file in place.
        # The type comes from the file's bytes, never its name or the browser's declared type.
        def attach(name, upload, missing_message)
          return render json: { error: missing_message }, status: :unprocessable_entity unless upload.is_a?(ActionDispatch::Http::UploadedFile)

          rule = SeasonReport::UPLOAD_RULES.fetch(name)
          return render_errors_list([ "#{rule[:label]} is empty" ]) if upload.size.zero?
          return render_errors_list([ "#{rule[:label]} must be smaller than #{rule[:max_bytes] / 1.megabyte} MB" ]) if upload.size > rule[:max_bytes]

          content_type = Marcel::MimeType.for(upload.tempfile.tap(&:rewind))
          upload.tempfile.rewind
          return render_errors_list([ "#{rule[:label]} must be #{rule[:description]}" ]) unless rule[:types].include?(content_type)

          # Upload before touching the report, so a storage failure leaves the current file in place.
          begin
            blob = ActiveStorage::Blob.create_and_upload!(io: upload.tempfile,
              filename: upload.original_filename.presence || "upload", content_type: content_type, identify: false)
          rescue StandardError => e
            Rails.logger.error("[SeasonReports] could not upload #{name}: #{e.class}: #{e.message}")
            return render json: { error: "Couldn't upload the file. Please try again." }, status: :bad_gateway
          end

          # Swap the file and move the revision together under the row lock that publish! takes,
          # so a publish holding the old revision can never go out with the new file.
          # Replacing a file purges the old one when the save commits (dependent: :purge).
          attached = false
          begin
            @report.with_lock do
              attached = @report.public_send(name).attach(blob)
              raise ActiveRecord::Rollback unless attached

              @report.bump_content_revision!
            end
          rescue StandardError
            blob.purge
            raise
          end
          return render_report if attached

          errors = @report.errors.full_messages
          blob.purge
          render_errors_list(errors.presence || [ "#{rule[:label]} could not be saved" ])
        end

        # Delete the stored object first: if storage refuses, nothing else changes and Remove can be
        # retried. Then drop the attachment and move the revision under the publish row lock.
        def remove_file(name)
          attachment = @report.public_send(name)
          if attachment.attached?
            blob = attachment.blob
            begin
              blob.service.delete(blob.key)
            rescue StandardError => e
              Rails.logger.error("[SeasonReports] could not delete #{name} blob #{blob.id}: #{e.class}: #{e.message}")
              return render json: { error: "Couldn't delete the file from storage. Please try again." }, status: :bad_gateway
            end
            @report.with_lock do
              @report.public_send(name).purge
              yield if block_given?
              @report.bump_content_revision!
            end
          elsif block_given?
            yield
          end
          render_report
        end

        def render_report
          render json: { season_report: @report.reload.report_json(admin: true) }
        end

        def render_errors(record)
          render_errors_list(record.errors.full_messages)
        end

        def render_errors_list(messages)
          render json: { errors: messages }, status: :unprocessable_entity
        end
      end
    end
  end
end
