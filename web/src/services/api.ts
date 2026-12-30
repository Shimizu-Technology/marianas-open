import type { GalleryImagePolicy } from '../utils/galleryImagePolicy';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type TranslationsBlob = Record<string, Record<string, unknown>>;
export type TranslationStatus = 'untranslated' | 'pending' | 'translated' | 'failed';

export interface AsjjfCalendarReview {
  id: number;
  kind: 'new_draft' | 'change' | 'missing' | 'ambiguous';
  status: string;
  title: string;
  event_id: number | null;
  event_status: string | null;
  snapshot_id: number;
  source_url: string;
  source_checked_at: string;
  old_values: Record<string, unknown>;
  new_values: Record<string, unknown>;
}
export interface AsjjfCalendarResponse {
  last_checked_at: string | null;
  last_check_status: string | null;
  source_url: string;
  reviews: AsjjfCalendarReview[];
  total: number;
  page: number;
  per_page: number;
}

export interface CompetitorProfileResult {
  event_id: number;
  event_name: string;
  event_slug: string;
  event_date: string;
  division: string;
  placement: number;
  belt_rank: string;
  points_earned: number;
}

export interface CompetitorProfile {
  competitor_name: string;
  academy: string;
  country_code: string;
  total_points: number;
  gold: number;
  silver: number;
  bronze: number;
  events_competed: number;
  results: CompetitorProfileResult[];
}

// Auth token getter
interface AuthTokenOptions {
  skipCache?: boolean;
}

let getAuthToken: ((options?: AuthTokenOptions) => Promise<string | null>) | null = null;

export function setAuthTokenGetter(getter: (options?: AuthTokenOptions) => Promise<string | null>) {
  getAuthToken = getter;
}

export interface Organization {
  id: number;
  name: string;
  slug: string;
  description: string;
  primary_color: string;
  secondary_color: string;
  contact_email: string;
  phone: string;
  website_url: string;
  instagram_url: string;
  youtube_url?: string | null;
  facebook_url: string;
  founded_year: number;
  logo_url: string | null;
  banner_url: string | null;
}

export interface EventScheduleItem {
  id?: number;
  time: string;
  description: string;
  sort_order: number;
  confirmed?: boolean;
  _destroy?: boolean;
  translations?: TranslationsBlob;
  translation_status?: TranslationStatus;
}

export interface PrizeCategory {
  id?: number;
  name: string;
  amount: string | null;
  sort_order: number;
  confirmed?: boolean;
  _destroy?: boolean;
  translations?: TranslationsBlob;
  translation_status?: TranslationStatus;
}

export interface EventGalleryImage {
  id: number;
  event_id: number;
  event_gallery_upload_batch_id?: number | null;
  title: string | null;
  alt_text: string | null;
  caption: string | null;
  category: string | null;
  sort_order: number;
  active: boolean;
  status: 'pending' | 'uploaded' | 'processing' | 'ready' | 'failed';
  image_url: string | null;
  thumbnail_url: string | null;
  large_url: string | null;
  original_filename: string | null;
  content_type: string | null;
  byte_size: number | null;
  width: number | null;
  height: number | null;
  processed_at: string | null;
  processing_error: string | null;
}

export interface EventGalleryImageFormData {
  title: string;
  alt_text: string;
  caption: string;
  category: string;
  sort_order: number;
  active: boolean;
}

export interface EventGalleryCategory {
  name: string;
  count: number;
}

export interface EventGalleryUploadBatch {
  id: number;
  event_id: number;
  status: 'uploading' | 'completed' | 'failed' | 'cancelled';
  title: string | null;
  total_files: number;
  uploaded_files: number;
  failed_files: number;
  total_bytes: number;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface GalleryImagesResponse {
  gallery_images: EventGalleryImage[];
  categories: EventGalleryCategory[];
  uncategorized_count?: number;
  total: number;
  page: number;
  per_page: number;
}

export interface DirectUploadPreparation {
  signed_id: string;
  direct_upload: {
    url: string;
    headers: Record<string, string>;
  };
}

export interface EventVenueHighlight {
  title: string;
  description: string;
}

export interface EventRegistrationStep {
  title: string;
  description: string;
  url?: string | null;
  link_label?: string | null;
}

export interface EventRegistrationFeeRow {
  deadline: string;
  fee: string;
  option: string;
}

export interface EventRegistrationFeeSection {
  title: string;
  rows: EventRegistrationFeeRow[];
}

export interface EventRegistrationInfoItem {
  label: string;
  value: string;
}

export interface EventTravelItem {
  key?: string | null;
  kind?: 'info' | 'offer' | null;
  title: string;
  description?: string | null;
  value?: string | null;
  code?: string | null;
  url?: string | null;
  link_label?: string | null;
}

export interface EventVisaItem {
  title: string;
  description: string;
}

export interface EventTicketOption {
  label: string;
  description: string;
  early_bird_price: string;
  regular_price: string;
}

export interface EventReadiness {
  publishable: boolean;
  completed: number;
  total: number;
  checks: { key: string; label: string; complete: boolean; blocking: boolean; section: string }[];
}

export interface EventAuditEntry {
  id: number;
  action: string;
  actor_name: string | null;
  from_status: string | null;
  to_status: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface EventRolloverOptions {
  target_year: number;
  keep_tagline: boolean;
  asjjf_event_id?: number;
}

export interface SeasonRolloverOptions {
  source_year: number;
  target_year: number;
  keep_tagline: boolean;
  asjjf_event_ids?: Record<number, number>;
}

export interface Event {
  season_year?: number | null;
  source_event_id?: number | null;
  registration_not_open?: boolean;
  registration_opens_on?: string | null;
  content_review_required?: boolean;
  asjjf_info_id?: number | null;
  asjjf_info_status?: string | null;
  readiness?: EventReadiness;
  audit_entries?: EventAuditEntry[];
  id: number;
  name: string;
  slug: string;
  description: string;
  date: string;
  end_date: string | null;
  venue_name: string;
  venue_address: string;
  city: string;
  country: string;
  country_code: string;
  latitude: number | null;
  longitude: number | null;
  asjjf_stars: number | null;
  is_main_event: boolean;
  registration_url: string | null;
  registration_url_gi: string | null;
  registration_url_nogi: string | null;
  ticket_sales_status: 'unavailable' | 'on_sale' | 'sold_out' | 'closed';
  ticket_sales_url: string | null;
  ticket_early_bird_ends_on: string | null;
  ticket_options: EventTicketOption[];
  ticket_in_person_name: string | null;
  ticket_in_person_phone: string | null;
  ticket_in_person_address: string | null;
  ticket_banner_image_url: string | null;
  prize_pool: string | null;
  prize_title: string | null;
  prize_description: string | null;
  status: string;
  hero_image_url: string | null;
  poster_image_url: string | null;
  live_stream_url: string | null;
  live_stream_active: boolean;
  tagline: string | null;
  schedule_note: string | null;
  asjjf_event_ids: number[];
  asjjf_source_urls: string[];
  results_imported_at: string | null;
  results_sync_status?: string | null;
  results_last_checked_at?: string | null;
  venue_highlights: EventVenueHighlight[];
  registration_steps: EventRegistrationStep[];
  registration_fee_sections: EventRegistrationFeeSection[];
  registration_info_items: EventRegistrationInfoItem[];
  travel_description: string | null;
  travel_items: EventTravelItem[];
  visa_description: string | null;
  visa_items: EventVisaItem[];
  event_schedule_items: EventScheduleItem[];
  prize_categories: PrizeCategory[];
  event_accommodations: EventAccommodation[];
  event_gallery_images: EventGalleryImage[];
  gallery_images_count: number;
  results_count?: number;
  translations?: TranslationsBlob;
  translation_status?: TranslationStatus;
}

export interface EventAccommodation {
  id: number;
  event_id: number;
  hotel_name: string;
  description: string | null;
  room_types: string | null;
  rate_info: string | null;
  inclusions: string | null;
  check_in_date: string | null;
  check_out_date: string | null;
  booking_url: string | null;
  booking_code: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  sort_order: number;
  active: boolean;
  image_url: string | null;
  translations?: TranslationsBlob;
  translation_status?: TranslationStatus;
}

export interface EventAccommodationFormData {
  hotel_name: string;
  description: string;
  room_types: string;
  rate_info: string;
  inclusions: string;
  check_in_date: string;
  check_out_date: string;
  booking_url: string;
  booking_code: string;
  contact_email: string;
  contact_phone: string;
  sort_order: number;
  active: boolean;
}

export interface SponsorPlacement {
  id?: number;
  placement_type: 'featured_bar' | 'presenting' | 'secondary' | 'official' | 'event';
  display_tier: 'presenting' | 'secondary' | 'official';
  event_id: number | null;
  sort_order: number;
  starts_on: string | null;
  ends_on: string | null;
  headline: string | null;
  blurb: string | null;
  video_url: string | null;
  cta_url: string | null;
  translations?: Record<string, unknown>;
  sponsor?: Sponsor;
  _destroy?: boolean;
}

export interface Sponsor {
  id: number;
  name: string;
  tier: string;
  website_url: string | null;
  sort_order: number;
  logo_url: string | null;
  logo_dark_url?: string | null;
  placements?: SponsorPlacement[];
  audit_history?: { action: string; actor_name: string; created_at: string }[];
}

export interface AsjjfHeartbeat {
  received_at?: string | null;
  fetcher_id: string;
  fetcher_version: string;
  run_started_at: string | null;
  run_finished_at: string | null;
  fetched: number;
  challenged: number;
  errors: number;
  updated_at: string;
}

export interface AsjjfBreaker {
  paused_until: string | null;
  open: boolean;
}

export interface AsjjfSnapshot {
  id: number;
  url: string;
  page_type: string;
  source: string;
  outcome: string;
  fetched_at: string;
  parse_status: string;
  parse_error: string | null;
  parsed_summary: unknown;
  ranking_apply_status?: string | null;
  ranking_apply_error?: string | null;
  ranking_applied_at?: string | null;
}

export interface AsjjfStatus {
  heartbeats: AsjjfHeartbeat[];
  queue_counts: Record<string, number>;
  breaker: AsjjfBreaker;
  recent_snapshots: AsjjfSnapshot[];
}

export interface UserProfile {
  id: number;
  clerk_id?: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: 'admin' | 'staff' | 'viewer';
  is_admin: boolean;
  is_staff: boolean;
  invitation_status: 'pending' | 'accepted' | 'expired' | 'revoked';
  invitation_pending: boolean;
  invited_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Video {
  id: number;
  event_id: number | null;
  title: string;
  youtube_url: string;
  youtube_video_id: string | null;
  competitor_1_name: string | null;
  competitor_2_name: string | null;
  weight_class: string | null;
  belt_rank: string | null;
  round: string | null;
  result: string | null;
  duration_seconds: number | null;
  category: string | null;
  sort_order: number;
  featured: boolean;
  status: string;
  event_name: string | null;
  event_date?: string | null;
  availability_status?: 'available' | 'removed' | 'restricted' | 'unknown';
  availability_checked_at?: string | null;
  consecutive_failures?: number;
  availability_hidden?: boolean;
}

export interface VideoFormData {
  title: string;
  youtube_url: string;
  competitor_1_name: string;
  competitor_2_name: string;
  weight_class: string;
  belt_rank: string;
  round: string;
  result: string;
  duration_seconds: number | null;
  category: string;
  sort_order: number;
  featured: boolean;
  status: string;
  event_id: number | null;
}

export interface SiteImage {
  id: number;
  title: string | null;
  alt_text: string | null;
  placement: 'hero' | 'featured' | 'about' | 'event_default';
  sort_order: number;
  active: boolean;
  caption: string | null;
  image_url: string | null;
}

export interface EventFormData {
  season_year?: number | null;
  registration_not_open?: boolean;
  content_review_required?: boolean;
  name: string;
  slug: string;
  description: string;
  date: string;
  end_date: string;
  venue_name: string;
  venue_address: string;
  city: string;
  country: string;
  country_code: string;
  asjjf_stars: number | null;
  is_main_event: boolean;
  prize_pool: string;
  prize_title: string;
  prize_description: string;
  registration_url: string;
  registration_url_gi: string;
  registration_url_nogi: string;
  ticket_sales_status: 'unavailable' | 'on_sale' | 'sold_out' | 'closed';
  ticket_sales_url: string;
  ticket_early_bird_ends_on: string;
  ticket_options: EventTicketOption[];
  ticket_in_person_name: string;
  ticket_in_person_phone: string;
  ticket_in_person_address: string;
  status: string;
  latitude: string;
  longitude: string;
  live_stream_url: string;
  live_stream_active: boolean;
  tagline: string;
  schedule_note: string;
  asjjf_event_ids: number[];
  venue_highlights: EventVenueHighlight[];
  registration_steps: EventRegistrationStep[];
  registration_fee_sections: EventRegistrationFeeSection[];
  registration_info_items: EventRegistrationInfoItem[];
  travel_description: string;
  travel_items: EventTravelItem[];
  visa_description: string;
  visa_items: EventVisaItem[];
  event_schedule_items_attributes: EventScheduleItem[];
  prize_categories_attributes: PrizeCategory[];
  translation_status?: TranslationStatus;
}

export interface SponsorFormData {
  sponsor_placements_attributes?: SponsorPlacement[];
  name: string;
  tier: string;
  website_url: string;
  sort_order: number;
}

export interface Competitor {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  nickname: string | null;
  country_code: string | null;
  belt_rank: string | null;
  weight_class: string | null;
  academy: string | null;
  academy_id: number | null;
  bio: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  wins: number;
  losses: number;
  draws: number;
  gold_medals: number;
  silver_medals: number;
  bronze_medals: number;
  total_points: number;
  events_competed: number;
  results_count: number;
  photo_url: string | null;
}

export interface CompetitorsResponse {
  competitors: Competitor[];
  total: number;
  page: number;
  per_page: number;
  available_countries?: string[];
}

export interface CompetitorDetail extends Competitor {
  results: CompetitorProfileResult[];
  academy_slug: string | null;
}

export interface CompetitorFormData {
  first_name: string;
  last_name: string;
  nickname: string;
  country_code: string;
  belt_rank: string;
  weight_class: string;
  academy: string;
  bio: string;
  instagram_url: string;
  youtube_url: string;
  wins: number;
  losses: number;
  draws: number;
}

export interface Academy {
  id: number;
  name: string;
  slug: string;
  country_code: string | null;
  location: string | null;
  website_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  description: string | null;
  aliases: string[];
  logo_url: string | null;
  total_points: number;
  gold: number;
  silver: number;
  bronze: number;
  athletes: number;
  events_competed: number;
  results_count: number;
  parent_id?: number | null;
  unaffiliated?: boolean;
}

export interface AcademyDetail extends Omit<Academy, 'athletes'> {
  athletes: { id: number; first_name: string; last_name: string; full_name: string; belt_rank: string | null; country_code: string | null; photo_url: string | null; total_points: number; gold: number; silver: number; bronze: number }[];
}

export interface AcademiesResponse {
  academies: Academy[];
  total: number;
  page: number;
  per_page: number;
}

export interface AcademyFormData {
  name: string;
  country_code: string;
  location: string;
  website_url: string;
  instagram_url: string;
  facebook_url: string;
  description: string;
  aliases: string[];
  parent_id: number | null;
  unaffiliated: boolean;
}

export type IdentityMergeKeep = Record<string, 'source' | 'target'>;

export interface IdentityMergePreview {
  conflicts?: { field: string; source: unknown; target: unknown }[];
  source: { id: number; name: string };
  target: { id: number; name: string };
  results_count: number;
  athletes_count?: number;
  warnings: string[];
  review_token?: string;
  blocked?: boolean;
}

export interface AcademyIdentityReview {
  id: number;
  raw_name: string;
  candidate_academy_id: number | null;
  candidate_name: string | null;
  status: string;
  results_count: number;
}

export interface Announcement {
  id: number;
  title: string;
  body: string | null;
  link_url: string | null;
  link_text: string | null;
  announcement_type: 'info' | 'event' | 'promo' | 'urgent';
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
  image_url: string | null;
}

export interface AnnouncementFormData {
  title: string;
  body: string;
  link_url: string;
  link_text: string;
  announcement_type: string;
  active: boolean;
  starts_at: string;
  ends_at: string;
}

export interface SiteContentEntry {
  id: number;
  key: string;
  content_type: string;
  value_en: string | null;
  value_ja: string | null;
  value_ko: string | null;
  value_tl: string | null;
  value_zh: string | null;
  value_zh_hant: string | null;
  value_pt: string | null;
  section: string;
  label: string;
  sort_order: number;
  translation_status: 'translated' | 'pending' | 'failed';
}

export type SiteContentMap = Record<string, { en: string | null; ja: string | null; ko: string | null; tl: string | null; zh: string | null; 'zh-Hant': string | null; pt: string | null }>;
export type SiteContentGrouped = Record<string, SiteContentEntry[]>;

export interface EventResult {
  id: number;
  event_id: number;
  division: string;
  gender: string;
  belt_rank: string;
  age_category: string;
  weight_class: string;
  placement: number;
  competitor_name: string;
  academy: string | null;
  academy_id?: number | null;
  raw_academy?: string | null;
  country_code: string;
  competitor_id: number | null;
  linked_academy_id: number | null;
  submission_method: string | null;
  notes: string | null;
}

export interface EventResultFormData {
  division: string;
  gender: string;
  belt_rank: string;
  age_category: string;
  weight_class: string;
  placement: number;
  competitor_name: string;
  academy: string;
  country_code: string;
}

export interface ResultsSyncCounts {
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
}

export interface ResultsSyncDiff extends ResultsSyncCounts {
  divisions: (ResultsSyncCounts & { division: string; asjjf_event_id: number | null })[];
  relabeled_divisions: number;
  messages: string[];
  conflicts: { id: number; division: string; competitor_name: string; reason: string }[];
  missing: string[];
  snapshot_ids: number[];
  fingerprint: string;
  approvable: boolean;
  first_import: boolean;
  unlinked_competitors: { id: number; competitor_name: string; reason: string }[];
}

export interface ResultsSyncRun {
  id: number;
  event_id: number;
  trigger: string;
  status: 'incomplete' | 'no_changes' | 'applied' | 'held' | 'failed';
  // Failed runs can have an empty diff when assembly did not finish.
  diff_summary: Partial<ResultsSyncDiff>;
  guard_failures: string[];
  applied_at: string | null;
  approved_by_id: number | null;
  discarded_at: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResultsSyncReviewResponse {
  run: ResultsSyncRun;
  status: string | null;
}

export interface ResultsSyncResponse {
  run: ResultsSyncRun | null;
  status: string | null;
  last_checked_at: string | null;
}

export interface EventResultDivision {
  division: string;
  results: EventResult[];
}

export interface EventResultsSummary {
  total_results: number;
  gold_medals: number;
  divisions: number;
  countries: number;
  academies: number;
  belt_breakdown: Record<string, number>;
  top_academies: { name: string; gold: number; silver: number; bronze: number; total: number }[];
}

export interface ImpactMetric {
  id: number;
  label: string;
  value: string;
  description: string | null;
  category: string;
  icon: string | null;
  sort_order: number;
  active: boolean;
  highlight: boolean;
  created_at: string;
}

export interface ImpactMetricFormData {
  label: string;
  value: string;
  description: string;
  category: string;
  icon: string;
  sort_order: number;
  active: boolean;
  highlight: boolean;
}

export interface FundAllocation {
  id: number;
  category: string;
  amount: string | number;
  description: string | null;
  color: string | null;
  sort_order: number;
  active: boolean;
  percentage?: string | number;
  created_at: string;
}

export interface FundAllocationFormData {
  category: string;
  amount: string | number;
  description: string;
  color: string;
  sort_order: number;
  active: boolean;
}

export interface ImpactROI {
  economic_impact: string | number;
  economic_impact_label: string;
  investment_label: string;
  investment_total: string | number;
  roi_multiplier: string | number;
  roi_description: string | null;
  year_label: string | null;
}

export interface ImpactConfiguration {
  id: number;
  economic_impact: string | number;
  economic_impact_label: string;
  investment_label: string;
  roi_description: string | null;
  year_label: string | null;
}

export interface ImpactConfigurationFormData {
  economic_impact: string | number;
  economic_impact_label: string;
  investment_label: string;
  roi_description: string;
  year_label: string;
}

export interface ImpactData {
  impact_metrics: ImpactMetric[];
  fund_allocations: (FundAllocation & { percentage: string | number })[];
  total_amount: number;
  roi: ImpactROI;
}

export type SeasonReportItemKind = 'tournament' | 'activity' | 'campaign';

export interface SeasonReportHighlight {
  value: string;
  label: string;
}

export interface SeasonReportSection {
  id: number;
  heading: string;
  body: string | null;
  position: number;
  translations?: TranslationsBlob;
  translation_status?: TranslationStatus;
}

export interface SeasonReportLinkedEvent {
  id: number;
  slug: string;
  name: string;
  status: string;
  date: string | null;
  translations?: TranslationsBlob;
  gallery_images_count: number;
}

export interface SeasonReportItem {
  id: number;
  kind: SeasonReportItemKind;
  event_id: number | null;
  event: SeasonReportLinkedEvent | null;
  name: string;
  date_text: string | null;
  start_date: string | null;
  end_date: string | null;
  location: string | null;
  local_attendance: string | null;
  visitor_attendance: string | null;
  notes: string | null;
  position: number;
  translations?: TranslationsBlob;
  translation_status?: TranslationStatus;
}

export interface SeasonReportPhoto {
  id: number;
  alt_text: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  image_url: string | null;
  thumbnail_url: string | null;
  large_url: string | null;
  event_slug: string;
  event_name: string;
  event_translations?: TranslationsBlob;
}

export interface SeasonReportSummary {
  id: number;
  year: number;
  title: string;
  subtitle: string | null;
  summary: string | null;
  cover_image_url: string | null;
  published_at: string | null;
  translations?: TranslationsBlob;
}

export interface SeasonReport extends SeasonReportSummary {
  highlights: SeasonReportHighlight[];
  /** True when the public download route will serve the PDF (attached and marked public). */
  pdf_available: boolean;
  pdf_public: boolean;
  published: boolean;
  sections: SeasonReportSection[];
  items: SeasonReportItem[];
  photos: SeasonReportPhoto[];
  pdf_attached?: boolean;
  pdf_filename?: string | null;
  translation_status?: TranslationStatus;
  /** Admin only: changes whenever reviewed content changes. Publishing must send the one shown. */
  content_revision?: number;
  updated_at?: string;
}

export interface AdminSeasonReportListItem extends SeasonReportSummary {
  published: boolean;
  sections_count: number;
  items_count: number;
  updated_at: string;
}

export interface SeasonReportStatus {
  visible: boolean;
  latest: { year: number; title: string; translations?: TranslationsBlob } | null;
}

export interface SeasonReportFormData {
  year: number;
  title: string;
  subtitle: string;
  summary: string;
  highlights: SeasonReportHighlight[];
  pdf_public: boolean;
}

export type SeasonReportSectionFormData = Pick<SeasonReportSection, 'heading'> & { body: string };

export interface SeasonReportItemFormData {
  kind: SeasonReportItemKind;
  event_id: number | null;
  name: string;
  date_text: string;
  start_date: string;
  end_date: string;
  location: string;
  local_attendance: string;
  visitor_attendance: string;
  notes: string;
}

async function authHeaders(requireAuth: boolean, skipCache = false) {
  const headers: Record<string, string> = {};

  if (requireAuth && getAuthToken) {
    const token = await getAuthToken({ skipCache });
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function parseApiError(response: Response, fallback: string) {
  const body = await response.json().catch(() => ({}));
  const message = (body as Record<string, unknown>).error || (body as Record<string, unknown>).errors || fallback;
  return new ApiError(typeof message === 'string' ? message : JSON.stringify(message), response.status);
}

export interface AuthenticatedRequestScope { signal: AbortSignal; isCurrent: () => boolean }

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}, requireAuth = false, isCurrent?: () => boolean): Promise<T> {
  const checkScope = () => {
    options.signal?.throwIfAborted();
    if (isCurrent && !isCurrent()) throw new DOMException('Upload session ended', 'AbortError');
  };
  const buildHeaders = async (skipCache = false) => {
    checkScope();
    const authorization = await authHeaders(requireAuth, skipCache);
    checkScope();
    return { 'Content-Type': 'application/json', ...(options.headers as Record<string, string>), ...authorization };
  };

  let response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: await buildHeaders(),
  });

  if (response.status === 401 && requireAuth && getAuthToken) {
    checkScope();
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: await buildHeaders(true),
    });
  }

  if (!response.ok) {
    throw await parseApiError(response, `API error: ${response.status}`);
  }

  if (response.status === 204) return undefined as T;
  return response.json();
}

async function fetchApiUpload<T>(endpoint: string, formData: FormData): Promise<T> {
  const send = async (skipCache = false) => fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: await authHeaders(true, skipCache),
    body: formData,
  });

  let response = await send();
  if (response.status === 401 && getAuthToken) response = await send(true);

  if (!response.ok) {
    throw await parseApiError(response, `Upload error: ${response.status}`);
  }

  return response.json();
}

interface XhrStatusError extends Error {
  status?: number;
}

function parseXhrBody(xhr: XMLHttpRequest) {
  if (!xhr.responseText) return undefined;
  try {
    return JSON.parse(xhr.responseText) as unknown;
  } catch {
    return undefined;
  }
}

async function fetchApiUploadWithProgress<T>(endpoint: string, formData: FormData, onProgress: (progress: number) => void): Promise<T> {
  let highestProgress = 0;
  const reportProgress = (progress: number) => {
    highestProgress = Math.max(highestProgress, progress);
    onProgress(highestProgress);
  };

  const send = async (skipCache = false) => {
    const headers = await authHeaders(true, skipCache);

    return new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_URL}${endpoint}`);
      Object.entries(headers).forEach(([key, value]) => xhr.setRequestHeader(key, value));
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) reportProgress(event.loaded / event.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parseXhrBody(xhr) as T);
          return;
        }

        const body = parseXhrBody(xhr) as Record<string, unknown> | undefined;
        const message = body?.error || body?.errors || `Upload error: ${xhr.status}`;
        const error = new Error(typeof message === 'string' ? message : JSON.stringify(message)) as XhrStatusError;
        error.status = xhr.status;
        reject(error);
      };
      xhr.onerror = () => reject(new Error('Upload error: network request failed'));
      xhr.send(formData);
    });
  };

  try {
    return await send();
  } catch (error) {
    if ((error as XhrStatusError).status === 401 && getAuthToken) {
      return send(true);
    }
    throw error;
  }
}

export const api = {
  // Public
  getSiteContents: () => fetchApi<SiteContentMap>('/api/v1/site-contents'),
  getOrganization: () => fetchApi<Organization>('/api/v1/organization'),
  // Overrides may publish an undated event. Keep public date consumers safe without inventing a date.
  getEvents: async () => (await fetchApi<Event[]>('/api/v1/events')).map(event => ({ ...event, date: event.date || '' })),
  getEvent: async (slug: string) => {
    const event = await fetchApi<Event>(`/api/v1/events/${slug}`)
    return { ...event, date: event.date || '' }
  },
  getEventGallery: (slug: string, params?: Record<string, string | number>) => {
    const query = params ? '?' + new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])).toString() : '';
    return fetchApi<GalleryImagesResponse>(`/api/v1/events/${slug}/gallery${query}`);
  },
  getEventResults: (slug: string, params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return fetchApi<EventResultDivision[]>(`/api/v1/events/${slug}/results${query}`);
  },
  getEventResultsSummary: (slug: string) =>
    fetchApi<EventResultsSummary>(`/api/v1/events/${slug}/results/summary`),
  getSponsors: () => fetchApi<Sponsor[]>('/api/v1/sponsors'),
  getSponsorPlacements: (eventId?: number) => fetchApi<{ sponsor_placements: SponsorPlacement[] }>(`/api/v1/sponsor_placements${eventId ? `?event_id=${eventId}` : ''}`),
  getAnnouncements: () => fetchApi<{ announcements: Announcement[] }>('/api/v1/announcements'),
  getCompetitors: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return fetchApi<CompetitorsResponse>(`/api/v1/competitors${query}`);
  },
  getCompetitor: (id: number) => fetchApi<CompetitorDetail>(`/api/v1/competitors/${id}`),
  getAcademies: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return fetchApi<AcademiesResponse>(`/api/v1/academies${query}`);
  },
  getAcademy: (slug: string) => fetchApi<AcademyDetail>(`/api/v1/academies/${slug}`),
  getVideos: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return fetchApi<Video[]>(`/api/v1/videos${query}`);
  },
  getVideo: (id: number) => fetchApi<Video>(`/api/v1/videos/${id}`),
  getSiteImages: (placement?: string) => {
    const query = placement ? `?placement=${encodeURIComponent(placement)}` : '';
    return fetchApi<{ site_images: SiteImage[] }>(`/api/v1/site-images${query}`);
  },
  getImpactData: () => fetchApi<ImpactData>('/api/v1/impact'),
  getImpactStatus: () => fetchApi<{ visible: boolean }>('/api/v1/impact/status'),
  getSeasonReports: () => fetchApi<{ season_reports: SeasonReportSummary[] }>('/api/v1/season-reports'),
  getSeasonReportStatus: () => fetchApi<SeasonReportStatus>('/api/v1/season-reports/status'),
  getSeasonReport: (year: string | number) =>
    fetchApi<{ season_report: SeasonReport }>(`/api/v1/season-reports/${encodeURIComponent(String(year))}`),
  /** Redirects to a short-lived link while the report is published and its PDF is public. */
  seasonReportPdfUrl: (year: number) => `${API_URL}/api/v1/season-reports/${year}/pdf`,

  // Auth
  getCurrentUser: () => {
    return fetchApi<{ user: UserProfile }>(`/api/v1/me`, {}, true);
  },

  // Admin - Users
  getUsers: () => fetchApi<{ users: UserProfile[] }>('/api/v1/admin/users', {}, true),
  createUser: (data: { email: string; role: string }) =>
    fetchApi<{ user: UserProfile; invitation_sent: boolean; invitation_error?: string }>('/api/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true),
  updateUser: (id: number, data: Partial<UserProfile>) =>
    fetchApi<{ user: UserProfile }>(`/api/v1/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }, true),
  deleteUser: (id: number) =>
    fetchApi<void>(`/api/v1/admin/users/${id}`, { method: 'DELETE' }, true),
  resendInvitation: (id: number) =>
    fetchApi<{ user: UserProfile; invitation_sent: boolean; invitation_error?: string }>(`/api/v1/admin/users/${id}/resend_invitation`, {
      method: 'POST',
    }, true),

  // Admin - Events
  admin: {
    getAttention: () => fetchApi<AdminAttention>('/api/v1/admin/attention', {}, true),
    // ASJJF intake stores snapshots only; it does not apply published results.
    getAsjjfCalendar: (page = 1) => fetchApi<AsjjfCalendarResponse>(`/api/v1/admin/asjjf/calendar?page=${page}`, {}, true),
    decideAsjjfCalendar: (id: number, decision: 'apply' | 'dismiss') =>
      fetchApi<{ review: AsjjfCalendarReview }>(`/api/v1/admin/asjjf/calendar/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision }) }, true),
    getAsjjfStatus: () => fetchApi<AsjjfStatus>('/api/v1/admin/asjjf/status', {}, true),
    checkAsjjf: (eventId: number) =>
      fetchApi<{ queued_count: number }>(`/api/v1/admin/events/${eventId}/asjjf_check`, { method: 'POST' }, true),
    uploadAsjjfSnapshot: (data: FormData) =>
      fetchApiUpload<{ snapshot_id: number; parse_status: string }>('/api/v1/admin/asjjf/snapshots', data),
    closeAsjjfBreaker: () =>
      fetchApi<{ breaker: AsjjfBreaker }>('/api/v1/admin/asjjf/close_breaker', { method: 'POST' }, true),

    getEvents: () => fetchApi<{ events: Event[] }>('/api/v1/admin/events', {}, true),
    getEvent: (id: number) => fetchApi<{ event: Event }>(`/api/v1/admin/events/${id}`, {}, true),
    createEvent: (data: Partial<EventFormData>) =>
      fetchApi<{ event: Event }>('/api/v1/admin/events', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateEvent: (id: number, data: Partial<EventFormData>) =>
      fetchApi<{ event: Event }>(`/api/v1/admin/events/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteEvent: (id: number) =>
      fetchApi<void>(`/api/v1/admin/events/${id}`, { method: 'DELETE' }, true),
    cloneEvent: (id: number, data: EventRolloverOptions) =>
      fetchApi<{ event: Event; message: string }>(`/api/v1/admin/events/${id}/clone`, { method: 'POST', body: JSON.stringify(data) }, true),
    rolloverEvents: (data: SeasonRolloverOptions) =>
      fetchApi<{ events: Event[]; message: string }>('/api/v1/admin/events/rollover', { method: 'POST', body: JSON.stringify(data) }, true),
    publishEvent: (id: number, data: { override_reason?: string; status?: 'upcoming' | 'live' | 'completed' | 'cancelled' } = {}) =>
      fetchApi<{ event: Event }>(`/api/v1/admin/events/${id}/publish`, { method: 'POST', body: JSON.stringify(data) }, true),
    unpublishEvent: (id: number) =>
      fetchApi<{ event: Event }>(`/api/v1/admin/events/${id}/unpublish`, { method: 'POST' }, true),
    fillEventFromAsjjf: (id: number, asjjf_event_id: number) =>
      fetchApi<{ event: Event; message: string }>(`/api/v1/admin/events/${id}/fill_asjjf`, { method: 'POST', body: JSON.stringify({ asjjf_event_id }) }, true),
    verifyEventAgainstAsjjf: (id: number, asjjf_event_id: number) =>
      fetchApi<{ event: Event; message: string }>(`/api/v1/admin/events/${id}/verify_asjjf`, { method: 'POST', body: JSON.stringify({ asjjf_event_id }) }, true),
    uploadEventImage: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ event: Event }>(`/api/v1/admin/events/${id}/upload_image`, formData);
    },
    uploadEventPoster: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ event: Event }>(`/api/v1/admin/events/${id}/upload_poster`, formData);
    },
    removeEventPoster: (id: number) =>
      fetchApi<{ event: Event }>(`/api/v1/admin/events/${id}/remove_poster`, { method: 'DELETE' }, true),
    uploadEventTicketBanner: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ event: Event }>(`/api/v1/admin/events/${id}/upload_ticket_banner`, formData);
    },
    removeEventTicketBanner: (id: number) =>
      fetchApi<{ event: Event }>(`/api/v1/admin/events/${id}/remove_ticket_banner`, { method: 'DELETE' }, true),

    // Event Results
    getEventResults: (eventId: number, params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      return fetchApi<{ results: EventResult[]; total: number; page: number; per_page: number }>(`/api/v1/admin/events/${eventId}/results${query}`, {}, true);
    },
    createEventResult: (eventId: number, data: EventResultFormData) =>
      fetchApi<EventResult>(`/api/v1/admin/events/${eventId}/results`, {
        method: 'POST',
        body: JSON.stringify({ event_result: data }),
      }, true),
    bulkCreateEventResults: (eventId: number, results: EventResultFormData[]) =>
      fetchApi<{ created: number; errors: { index: number; errors: string[] }[] }>(
        `/api/v1/admin/events/${eventId}/results/bulk_create`, {
          method: 'POST',
          body: JSON.stringify({ results }),
        }, true),
    updateEventResult: (eventId: number, resultId: number, data: Partial<EventResultFormData>) =>
      fetchApi<EventResult>(`/api/v1/admin/events/${eventId}/results/${resultId}`, {
        method: 'PATCH',
        body: JSON.stringify({ event_result: data }),
      }, true),
    deleteEventResult: (eventId: number, resultId: number) =>
      fetchApi<void>(`/api/v1/admin/events/${eventId}/results/${resultId}`, { method: 'DELETE' }, true),
    deleteAllEventResults: (eventId: number) =>
      fetchApi<{ deleted: number }>(`/api/v1/admin/events/${eventId}/results/destroy_all`, { method: 'DELETE' }, true),
    importResultsPreview: (eventId: number) =>
      fetchApi<ResultsSyncReviewResponse>(`/api/v1/admin/events/${eventId}/import_results_preview`, {}, true),
    importResults: (eventId: number, runId: number) =>
      fetchApi<ResultsSyncReviewResponse>(`/api/v1/admin/events/${eventId}/import_results`, {
        method: 'POST', body: JSON.stringify({ run_id: runId }),
      }, true),
    getResultsSync: (eventId: number) =>
      fetchApi<ResultsSyncResponse>(`/api/v1/admin/events/${eventId}/results_sync`, {}, true),
    previewResultsSync: (eventId: number) =>
      fetchApi<ResultsSyncResponse>(`/api/v1/admin/events/${eventId}/results_sync/preview`, { method: 'POST' }, true),
    approveResultsSync: (eventId: number, runId: number) =>
      fetchApi<ResultsSyncReviewResponse>(`/api/v1/admin/events/${eventId}/results_sync/${runId}/approve`, { method: 'POST' }, true),
    discardResultsSync: (eventId: number, runId: number) =>
      fetchApi<ResultsSyncReviewResponse>(`/api/v1/admin/events/${eventId}/results_sync/${runId}/discard`, { method: 'POST' }, true),

    retranslateEvent: (eventId: number) =>
      fetchApi<{ message: string; event: Event }>(`/api/v1/admin/events/${eventId}/retranslate`, { method: 'POST' }, true),

    // Event Accommodations
    getAccommodations: (eventId: number) =>
      fetchApi<{ accommodations: EventAccommodation[] }>(`/api/v1/admin/events/${eventId}/accommodations`, {}, true),
    createAccommodation: (eventId: number, data: Partial<EventAccommodationFormData>) =>
      fetchApi<{ accommodation: EventAccommodation }>(`/api/v1/admin/events/${eventId}/accommodations`, {
        method: 'POST',
        body: JSON.stringify({ accommodation: data }),
      }, true),
    updateAccommodation: (eventId: number, id: number, data: Partial<EventAccommodationFormData>) =>
      fetchApi<{ accommodation: EventAccommodation }>(`/api/v1/admin/events/${eventId}/accommodations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ accommodation: data }),
      }, true),
    deleteAccommodation: (eventId: number, id: number) =>
      fetchApi<void>(`/api/v1/admin/events/${eventId}/accommodations/${id}`, { method: 'DELETE' }, true),
    uploadAccommodationImage: (eventId: number, id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ accommodation: EventAccommodation }>(`/api/v1/admin/events/${eventId}/accommodations/${id}/upload`, formData);
    },

    // Event Gallery Images
    getGalleryUploadPolicy: (eventId: number) =>
      fetchApi<{ upload_policy: GalleryImagePolicy }>(`/api/v1/admin/events/${eventId}/gallery-images/upload_policy`, {}, true),
    getEventGalleryImages: (eventId: number, params?: Record<string, string | number>) => {
      const query = params ? '?' + new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])).toString() : '';
      return fetchApi<GalleryImagesResponse>(`/api/v1/admin/events/${eventId}/gallery-images${query}`, {}, true);
    },
    createEventGalleryImage: (eventId: number, data: FormData, onProgress?: (progress: number) => void) =>
      onProgress
        ? fetchApiUploadWithProgress<{ gallery_image: EventGalleryImage }>(`/api/v1/admin/events/${eventId}/gallery-images`, data, onProgress)
        : fetchApiUpload<{ gallery_image: EventGalleryImage }>(`/api/v1/admin/events/${eventId}/gallery-images`, data),
    updateEventGalleryImage: (eventId: number, id: number, data: Partial<EventGalleryImageFormData>) =>
      fetchApi<{ gallery_image: EventGalleryImage }>(`/api/v1/admin/events/${eventId}/gallery-images/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    uploadEventGalleryImage: (eventId: number, id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ gallery_image: EventGalleryImage }>(`/api/v1/admin/events/${eventId}/gallery-images/${id}/upload`, formData);
    },
    deleteEventGalleryImage: (eventId: number, id: number) =>
      fetchApi<void>(`/api/v1/admin/events/${eventId}/gallery-images/${id}`, { method: 'DELETE' }, true),
    createGalleryUploadBatch: (eventId: number, data: Partial<EventGalleryUploadBatch>, scope?: AuthenticatedRequestScope) =>
      fetchApi<{ batch: EventGalleryUploadBatch }>(`/api/v1/admin/events/${eventId}/gallery-upload-batches`, {
        method: 'POST',
        body: JSON.stringify(data),
        signal: scope?.signal,
      }, true, scope?.isCurrent),
    getGalleryUploadBatches: (eventId: number) =>
      fetchApi<{ batches: EventGalleryUploadBatch[] }>(`/api/v1/admin/events/${eventId}/gallery-upload-batches`, {}, true),
    getGalleryUploadBatch: (eventId: number, batchId: number) =>
      fetchApi<{ batch: EventGalleryUploadBatch }>(`/api/v1/admin/events/${eventId}/gallery-upload-batches/${batchId}`, {}, true),
    updateGalleryUploadBatch: (eventId: number, batchId: number, data: Partial<EventGalleryUploadBatch>) =>
      fetchApi<{ batch: EventGalleryUploadBatch }>(`/api/v1/admin/events/${eventId}/gallery-upload-batches/${batchId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    prepareEventGalleryDirectUpload: (eventId: number, data: {
      filename: string;
      byte_size: number;
      checksum: string;
      content_type: string;
    }, scope?: AuthenticatedRequestScope) =>
      fetchApi<DirectUploadPreparation>(`/api/v1/admin/events/${eventId}/gallery-images/prepare_direct_upload`, {
        method: 'POST',
        body: JSON.stringify(data),
        signal: scope?.signal,
      }, true, scope?.isCurrent),
    completeEventGalleryDirectUpload: (eventId: number, data: Partial<EventGalleryImageFormData> & {
      signed_id: string;
      batch_id?: number;
    }, scope?: AuthenticatedRequestScope) =>
      fetchApi<{ gallery_image: EventGalleryImage }>(`/api/v1/admin/events/${eventId}/gallery-images/complete_direct_upload`, {
        method: 'POST',
        body: JSON.stringify(data),
        signal: scope?.signal,
      }, true, scope?.isCurrent),
    bulkUpdateEventGalleryImages: (eventId: number, ids: number[], data: { active?: boolean; category?: string }) =>
      fetchApi<{ updated: number }>(`/api/v1/admin/events/${eventId}/gallery-images/bulk_update`, {
        method: 'PATCH',
        body: JSON.stringify({ ids, ...data }),
      }, true),
    bulkDeleteEventGalleryImages: (eventId: number, ids: number[]) =>
      fetchApi<{ deleted: number }>(`/api/v1/admin/events/${eventId}/gallery-images/bulk_destroy`, {
        method: 'DELETE',
        body: JSON.stringify({ ids }),
      }, true),

    // Sponsors
    getSponsors: () => fetchApi<{ sponsors: Sponsor[] }>('/api/v1/admin/sponsors', {}, true),
    createSponsor: (data: SponsorFormData) =>
      fetchApi<{ sponsor: Sponsor }>('/api/v1/admin/sponsors', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateSponsor: (id: number, data: Partial<SponsorFormData>) =>
      fetchApi<{ sponsor: Sponsor }>(`/api/v1/admin/sponsors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteSponsor: (id: number) =>
      fetchApi<void>(`/api/v1/admin/sponsors/${id}`, { method: 'DELETE' }, true),
    uploadSponsorLogo: (id: number, file: File, variant: 'light' | 'dark' = 'light') => {
      const formData = new FormData();
      formData.append('logo', file);
      formData.append('variant', variant);
      return fetchApiUpload<{ sponsor: Sponsor }>(`/api/v1/admin/sponsors/${id}/upload_logo`, formData);
    },

    // Competitors
    previewCompetitorMerge: (id: number, targetId: number) =>
      fetchApi<IdentityMergePreview>(`/api/v1/admin/competitors/${id}/merge_preview?target_id=${targetId}`, {}, true),
    mergeCompetitor: (id: number, targetId: number, reviewToken?: string, confirmWarnings = false, keep?: IdentityMergeKeep) =>
      fetchApi<{ competitor: Competitor }>(`/api/v1/admin/competitors/${id}/merge`, {
        method: 'POST', body: JSON.stringify({ target_id: targetId, confirm: true, confirm_warnings: confirmWarnings, review_token: reviewToken, keep }),
      }, true),
    getCompetitors: (params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      return fetchApi<{ competitors: Competitor[]; total: number; page: number; per_page: number }>(`/api/v1/admin/competitors${query}`, {}, true);
    },
    getCompetitor: (id: number) => fetchApi<{ competitor: CompetitorDetail }>(`/api/v1/admin/competitors/${id}`, {}, true),
    createCompetitor: (data: Partial<CompetitorFormData>) =>
      fetchApi<{ competitor: Competitor }>('/api/v1/admin/competitors', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateCompetitor: (id: number, data: Partial<CompetitorFormData>) =>
      fetchApi<{ competitor: Competitor }>(`/api/v1/admin/competitors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteCompetitor: (id: number) =>
      fetchApi<void>(`/api/v1/admin/competitors/${id}`, { method: 'DELETE' }, true),
    uploadCompetitorPhoto: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      return fetchApiUpload<{ competitor: Competitor }>(`/api/v1/admin/competitors/${id}/upload_photo`, formData);
    },

    // Academies
    previewAcademyMerge: (id: number, targetId: number) =>
      fetchApi<IdentityMergePreview>(`/api/v1/admin/academies/${id}/merge_preview?target_id=${targetId}`, {}, true),
    mergeAcademy: (id: number, targetId: number, keep?: IdentityMergeKeep) =>
      fetchApi<{ academy: Academy }>(`/api/v1/admin/academies/${id}/merge`, {
        method: 'POST', body: JSON.stringify({ target_id: targetId, confirm: true, keep }),
      }, true),
    getIdentityReviews: () => fetchApi<{ reviews: AcademyIdentityReview[] }>('/api/v1/admin/identity_reviews', {}, true),
    resolveIdentityReview: (id: number, data: { academy_id: number } | { create_new: true; confirm: true }) =>
      fetchApi<unknown>(`/api/v1/admin/identity_reviews/${id}/resolve`, {
        method: 'POST', body: JSON.stringify({ ...data, confirm: true }),
      }, true),
    getAcademies: (params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      return fetchApi<{ academies: Academy[]; total: number; page: number; per_page: number }>(`/api/v1/admin/academies${query}`, {}, true);
    },
    getAcademy: (id: number) => fetchApi<{ academy: AcademyDetail }>(`/api/v1/admin/academies/${id}`, {}, true),
    updateAcademy: (id: number, data: Partial<AcademyFormData>) =>
      fetchApi<{ academy: Academy }>(`/api/v1/admin/academies/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteAcademy: (id: number) =>
      fetchApi<void>(`/api/v1/admin/academies/${id}`, { method: 'DELETE' }, true),
    uploadAcademyLogo: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('logo', file);

      return fetchApiUpload<{ academy: Academy }>(`/api/v1/admin/academies/${id}/upload_logo`, formData);
    },

    // Videos
    getVideos: () => fetchApi<{ videos: Video[] }>('/api/v1/admin/videos', {}, true),
    createVideo: (data: Partial<VideoFormData>) =>
      fetchApi<{ video: Video }>('/api/v1/admin/videos', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateVideo: (id: number, data: Partial<VideoFormData>) =>
      fetchApi<{ video: Video }>(`/api/v1/admin/videos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    checkVideoAvailability: (id: number) =>
      fetchApi<{ message: string }>(`/api/v1/admin/videos/${id}/check_availability`, { method: 'POST' }, true),
    deleteVideo: (id: number) =>
      fetchApi<void>(`/api/v1/admin/videos/${id}`, { method: 'DELETE' }, true),

    // Site Images
    getSiteImages: () =>
      fetchApi<{ site_images: SiteImage[] }>('/api/v1/admin/site-images', {}, true),
    createSiteImage: (data: FormData) =>
      fetchApiUpload<{ site_image: SiteImage }>('/api/v1/admin/site-images', data),
    updateSiteImage: (id: number, data: Partial<SiteImage>) =>
      fetchApi<{ site_image: SiteImage }>(`/api/v1/admin/site-images/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    uploadSiteImage: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ site_image: SiteImage }>(`/api/v1/admin/site-images/${id}/upload`, formData);
    },
    deleteSiteImage: (id: number) =>
      fetchApi<void>(`/api/v1/admin/site-images/${id}`, { method: 'DELETE' }, true),

    // Site Contents
    getSiteContents: () => fetchApi<{ site_contents: SiteContentGrouped }>('/api/v1/admin/site-contents', {}, true),
    createSiteContent: (data: Partial<SiteContentEntry>) =>
      fetchApi<{ site_content: SiteContentEntry }>('/api/v1/admin/site-contents', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateSiteContent: (id: number, data: Partial<SiteContentEntry>) =>
      fetchApi<{ site_content: SiteContentEntry }>(`/api/v1/admin/site-contents/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }, true),
    deleteSiteContent: (id: number) =>
      fetchApi<void>(`/api/v1/admin/site-contents/${id}`, { method: 'DELETE' }, true),
    retranslateSiteContent: (id: number) =>
      fetchApi<{ site_content: SiteContentEntry }>(`/api/v1/admin/site-contents/${id}/retranslate`, { method: 'POST' }, true),

    // Announcements
    getAnnouncements: () => fetchApi<{ announcements: Announcement[] }>('/api/v1/admin/announcements', {}, true),
    createAnnouncement: (data: Partial<AnnouncementFormData>) =>
      fetchApi<{ announcement: Announcement }>('/api/v1/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateAnnouncement: (id: number, data: Partial<AnnouncementFormData>) =>
      fetchApi<{ announcement: Announcement }>(`/api/v1/admin/announcements/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteAnnouncement: (id: number) =>
      fetchApi<void>(`/api/v1/admin/announcements/${id}`, { method: 'DELETE' }, true),
    uploadAnnouncementImage: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ announcement: Announcement }>(`/api/v1/admin/announcements/${id}/upload_image`, formData);
    },
    removeAnnouncementImage: (id: number) =>
      fetchApi<{ announcement: Announcement }>(`/api/v1/admin/announcements/${id}/remove_image`, { method: 'DELETE' }, true),

    // Impact Metrics
    getImpactMetrics: () =>
      fetchApi<{ impact_metrics: ImpactMetric[] }>('/api/v1/admin/impact-metrics', {}, true),
    createImpactMetric: (data: Partial<ImpactMetricFormData>) =>
      fetchApi<{ impact_metric: ImpactMetric }>('/api/v1/admin/impact-metrics', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateImpactMetric: (id: number, data: Partial<ImpactMetricFormData>) =>
      fetchApi<{ impact_metric: ImpactMetric }>(`/api/v1/admin/impact-metrics/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteImpactMetric: (id: number) =>
      fetchApi<void>(`/api/v1/admin/impact-metrics/${id}`, { method: 'DELETE' }, true),
    reorderImpactMetrics: (ids: number[]) =>
      fetchApi<void>('/api/v1/admin/impact-metrics/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }, true),

    // Fund Allocations
    getFundAllocations: () =>
      fetchApi<{ fund_allocations: FundAllocation[]; total_amount: number }>('/api/v1/admin/fund-allocations', {}, true),
    createFundAllocation: (data: Partial<FundAllocationFormData>) =>
      fetchApi<{ fund_allocation: FundAllocation }>('/api/v1/admin/fund-allocations', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateFundAllocation: (id: number, data: Partial<FundAllocationFormData>) =>
      fetchApi<{ fund_allocation: FundAllocation }>(`/api/v1/admin/fund-allocations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteFundAllocation: (id: number) =>
      fetchApi<void>(`/api/v1/admin/fund-allocations/${id}`, { method: 'DELETE' }, true),
    reorderFundAllocations: (ids: number[]) =>
      fetchApi<void>('/api/v1/admin/fund-allocations/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }, true),

    // Impact Configuration (ROI)
    getImpactConfiguration: () =>
      fetchApi<{ impact_configuration: ImpactConfiguration }>('/api/v1/admin/impact-configuration', {}, true),
    updateImpactConfiguration: (data: ImpactConfigurationFormData) =>
      fetchApi<{ impact_configuration: ImpactConfiguration }>('/api/v1/admin/impact-configuration', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),

    // Season reports
    getSeasonReports: () =>
      fetchApi<{ season_reports: AdminSeasonReportListItem[] }>('/api/v1/admin/season-reports', {}, true),
    getSeasonReport: (id: number) =>
      fetchApi<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}`, {}, true),
    createSeasonReport: (data: Partial<SeasonReportFormData>) =>
      fetchApi<{ season_report: SeasonReport }>('/api/v1/admin/season-reports', {
        method: 'POST',
        body: JSON.stringify(data),
      }, true),
    updateSeasonReport: (id: number, data: Partial<SeasonReportFormData>) =>
      fetchApi<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    deleteSeasonReport: (id: number) =>
      fetchApi<void>(`/api/v1/admin/season-reports/${id}`, { method: 'DELETE' }, true),
    /** Publishing sends the content_revision the admin reviewed; the API answers 409 if it changed since. */
    publishSeasonReport: (id: number, contentRevision: number) =>
      fetchApi<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ content_revision: contentRevision }),
      }, true),
    unpublishSeasonReport: (id: number) =>
      fetchApi<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}/unpublish`, { method: 'POST' }, true),
    uploadSeasonReportCover: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      return fetchApiUpload<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}/upload_cover`, formData);
    },
    removeSeasonReportCover: (id: number) =>
      fetchApi<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}/remove_cover`, { method: 'DELETE' }, true),
    uploadSeasonReportPdf: (id: number, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return fetchApiUpload<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}/upload_pdf`, formData);
    },
    getSeasonReportPdfLink: (id: number) =>
      fetchApi<{ url: string; expires_in: number }>(`/api/v1/admin/season-reports/${id}/pdf`, {}, true),
    removeSeasonReportPdf: (id: number) =>
      fetchApi<{ season_report: SeasonReport }>(`/api/v1/admin/season-reports/${id}/remove_pdf`, { method: 'DELETE' }, true),
    saveSeasonReportSection: (reportId: number, data: SeasonReportSectionFormData, id?: number) =>
      fetchApi<{ section: SeasonReportSection }>(`/api/v1/admin/season-reports/${reportId}/sections${id ? `/${id}` : ''}`, {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(data),
      }, true),
    saveSeasonReportItem: (reportId: number, data: SeasonReportItemFormData, id?: number) =>
      fetchApi<{ item: SeasonReportItem }>(`/api/v1/admin/season-reports/${reportId}/items${id ? `/${id}` : ''}`, {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(data),
      }, true),
    deleteSeasonReportEntry: (reportId: number, type: 'sections' | 'items', id: number) =>
      fetchApi<void>(`/api/v1/admin/season-reports/${reportId}/${type}/${id}`, { method: 'DELETE' }, true),
    reorderSeasonReportEntries: (reportId: number, type: 'sections' | 'items', ids: number[]) =>
      fetchApi<void>(`/api/v1/admin/season-reports/${reportId}/${type}/reorder`, {
        method: 'POST',
        body: JSON.stringify({ ids }),
      }, true),

    // Organization
    getOrganization: () => fetchApi<Organization>('/api/v1/admin/organization', {}, true),
    updateOrganization: (data: Partial<Organization>) =>
      fetchApi<Organization>('/api/v1/admin/organization', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }, true),
    uploadOrgLogo: (file: File) => {
      const formData = new FormData();
      formData.append('logo', file);

      return fetchApiUpload<Organization>('/api/v1/admin/organization/upload_logo', formData);
    },
    uploadOrgBanner: (file: File) => {
      const formData = new FormData();
      formData.append('banner', file);
      return fetchApiUpload<Organization>('/api/v1/admin/organization/upload_banner', formData);
    },
  },

  getCompetitorProfile: (name: string, resultId?: string) =>
    fetchApi<CompetitorProfile>(`/api/v1/rankings/competitor?${resultId ? `result_id=${encodeURIComponent(resultId)}` : `name=${encodeURIComponent(name)}`}`),
};

export interface AdminAttention {
  checked_at: string;
  groups: { area: string; title: string; items: {
    key: string; area: string; severity: 'warning' | 'error'; title: string;
    explanation: string; count: number; href: string;
  }[] }[];
}
