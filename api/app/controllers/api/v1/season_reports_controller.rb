module Api
  module V1
    class SeasonReportsController < ApplicationController
      def index
        reports = SeasonReport.published.newest_first.with_attached_cover_image
        render json: { season_reports: reports.map(&:summary_json) }
      end

      def status
        latest = SeasonReport.published.newest_first.first
        render json: { visible: latest.present?, latest: latest && latest.summary_json.slice("year", "title", "translations") }
      end

      def show
        report = SeasonReport.published.find_by(year: params[:year].to_s[/\A\d{4}\z/])
        return render json: { error: "Season report not found" }, status: :not_found unless report

        render json: { season_report: report.report_json }
      end
    end
  end
end
