namespace :season_reports do
  desc "Import a season report draft from JSON (path, or STDIN when omitted). Never publishes. UNPUBLISH=1 allows replacing a published report."
  task :import, [ :path ] => :environment do |_task, args|
    SeasonReports::Importer.cli(args[:path].presence || "-", unpublish: ENV["UNPUBLISH"] == "1")
  rescue SeasonReports::Importer::Error => e
    abort "Season report import failed: #{e.message}"
  end
end
