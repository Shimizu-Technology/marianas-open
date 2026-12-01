module Api
  module V1
    module Admin
      class SeasonReportsController < BaseController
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
        def attach(name, upload, missing_message)
          return render json: { error: missing_message }, status: :unprocessable_entity if upload.blank?

          if @report.public_send(name).attach(upload)
            render_report
          else
            render_errors(@report)
          end
        end

        def render_report
          render json: { season_report: @report.reload.report_json(admin: true) }
        end

        def render_errors(record)
          render json: { errors: record.errors.full_messages }, status: :unprocessable_entity
        end
      end
    end
  end
end
