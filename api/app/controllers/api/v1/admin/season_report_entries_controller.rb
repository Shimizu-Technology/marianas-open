module Api
  module V1
    module Admin
      # Sections and timeline items share create/update/destroy/reorder behavior.
      class SeasonReportEntriesController < BaseController
        before_action :set_report
        before_action :set_entry, only: [ :update, :destroy ]

        def create
          entry = scope.new(entry_params)
          entry.position = (scope.maximum(:position) || -1) + 1 if entry_params[:position].blank?
          if entry.save
            render json: { entry_key => entry.as_json(admin: true) }, status: :created
          else
            render json: { errors: entry.errors.full_messages }, status: :unprocessable_entity
          end
        end

        def update
          if @entry.update(entry_params)
            render json: { entry_key => @entry.as_json(admin: true) }
          else
            render json: { errors: @entry.errors.full_messages }, status: :unprocessable_entity
          end
        end

        def destroy
          @entry.destroy
          head :no_content
        end

        def reorder
          ids = params[:ids]
          return render(json: { error: "ids must list every entry" }, status: :bad_request) unless ids.is_a?(Array) && ids.map(&:to_i).sort == scope.pluck(:id).sort

          scope.transaction do
            ids.each_with_index { |id, index| scope.where(id: id).update_all(position: index, updated_at: Time.current) }
            @report.bump_content_revision!
          end
          head :no_content
        end

        private

        def items?
          params[:entry_type] == "items"
        end

        def entry_key
          items? ? :item : :section
        end

        def scope
          items? ? @report.items : @report.sections
        end

        def set_report
          @report = SeasonReport.find(params[:season_report_id])
        rescue ActiveRecord::RecordNotFound
          render json: { error: "Season report not found" }, status: :not_found
        end

        def set_entry
          @entry = scope.find(params[:id])
        rescue ActiveRecord::RecordNotFound
          render json: { error: "Entry not found" }, status: :not_found
        end

        def entry_params
          if items?
            params.permit(:kind, :event_id, :name, :date_text, :start_date, :end_date, :location,
              :local_attendance, :visitor_attendance, :notes, :position)
          else
            params.permit(:heading, :body, :position)
          end
        end
      end
    end
  end
end
