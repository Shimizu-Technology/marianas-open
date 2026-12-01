module Api
  module V1
    class SeasonReportsController < ApplicationController
      include ActiveStorage::SetCurrent

      def index
        json = SeasonReport.consistent_read do
          SeasonReport.published.newest_first.with_attached_cover_image.map(&:summary_json)
        end
        render json: { season_reports: json }
      end

      def status
        latest = SeasonReport.published.newest_first.first
        render json: { visible: latest.present?, latest: latest && latest.summary_json.slice("year", "title", "translations") }
      end

      # One snapshot for the parent and its children, so a published report is never served
      # with rows an import is writing at the same moment.
      def show
        json = SeasonReport.consistent_read do
          report = published_report
          report&.report_json
        end
        return render json: { error: "Season report not found" }, status: :not_found unless json

        render json: { season_report: json }
      end

      # Checked on every request so unpublishing or hiding the PDF takes effect at once.
      def pdf
        # Publication, the PDF switch and the attachment all come from one snapshot.
        link = SeasonReport.consistent_read do
          report = published_report
          report.pdf_download_url if report&.pdf_available?
        end
        return render json: { error: "Report PDF not found" }, status: :not_found unless link

        # The signed link is per request; no shared or browser cache may keep the redirect.
        response.headers["Cache-Control"] = "private, no-store"
        redirect_to link, allow_other_host: true
      end

      private

      def published_report
        SeasonReport.published.find_by(year: params[:year].to_s[/\A\d{4}\z/])
      end
    end
  end
end
