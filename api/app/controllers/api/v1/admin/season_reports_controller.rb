module Api
  module V1
    module Admin
      class SeasonReportsController < BaseController
        include ActiveStorage::SetCurrent

        before_action :set_report, except: [ :index, :create ]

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

        def publish
          @report.publish!
          render_report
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
          @report.cover_image.purge if @report.cover_image.attached?
          render_report
        end

        def upload_pdf
          attach(:pdf, params[:file], "No PDF provided")
        end

        def remove_pdf
          @report.pdf.purge if @report.pdf.attached?
          @report.update!(pdf_public: false)
          render_report
        end

        private

        def set_report
          @report = SeasonReport.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          render json: { error: "Season report not found" }, status: :not_found
        end

        def report_params
          permitted = params.permit(:year, :title, :subtitle, :summary, :pdf_public, highlights: [ :value, :label ])
          permitted[:highlights] = [] if params.key?(:highlights) && params[:highlights].blank?
          permitted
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

          attached = @report.public_send(name).attach(io: upload.tempfile, filename: upload.original_filename.presence || "upload",
            content_type: content_type, identify: false)
          attached ? render_report : render_errors(@report)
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
