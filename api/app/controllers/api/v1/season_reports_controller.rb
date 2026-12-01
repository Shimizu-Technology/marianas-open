module Api
  module V1
    class SeasonReportsController < ApplicationController
      include ActiveStorage::SetCurrent

      def index
        reports = SeasonReport.published.newest_first.with_attached_cover_image
        render json: { season_reports: reports.map(&:summary_json) }
      end

      def status
        latest = SeasonReport.published.newest_first.first
        render json: { visible: latest.present?, latest: latest && latest.summary_json.slice("year", "title", "translations") }
      end

      def show
        report = published_report
        return render json: { error: "Season report not found" }, status: :not_found unless report

        render json: { season_report: report.report_json }
      end

      # Checked on every request so unpublishing or hiding the PDF takes effect at once.
      def pdf
        report = published_report
        return render json: { error: "Report PDF not found" }, status: :not_found unless report&.pdf_available?

        response.headers["Cache-Control"] = "no-store"
        redirect_to report.pdf_download_url, allow_other_host: true
      end

      private

      def published_report
        SeasonReport.published.find_by(year: params[:year].to_s[/\A\d{4}\z/])
      end
    end
  end
end
