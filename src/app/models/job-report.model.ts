export interface JobReportItem {
  jP_ID: number;
  jobTitle: string;
  cP_ID: number;
  name?: string;
  companyName: string;
  publishDate: string;
  adType?: number;
  regionalJob?: number;
  jType?: string;
  RegionalJob?: number;
  summaryView?: string;
  detailView?: string;
  applyView?: string;
  totalApply: number;
  totalRow: number;

  sl?: number;
  jpId?: number;
  cpId?: number;
  categoryName?: string;
  serviceType?: string | number;
  jobType?: string;
  deadLine?: string;
  jobSummary?: number;
  caT_NAME?: string;
  l_NAME?: string;
  jobDetails?: number;
  jobDetailsLink?: string;
  liveOrNot?: number;
  summaryViewClient?: number;
  detailsViewClient?: number;
  applyViewClient?: number;
}

export interface JobReportResponse {
  totalCount: number;
  data: JobReportItem[];
}

export interface JobReportEventDataItem {
  key: string;
  value: JobReportItem[] | unknown;
}

export interface JobReportEventEnvelope {
  eventType: number;
  eventData: JobReportEventDataItem[];
}

export interface ServiceType {
  value: string;
  label: string;
}

export interface ServiceTypeDropdownOption {
  label: string;
  serviceType: number | null;
  jobType: string | null;
  RegionalJob: number | null;
}

export interface CallUpTeamReportItem {
  companyId: number;
  companyName: string;
  jpId: number;
  jobTitle: string;
  jobCategory: string;
  jobLevel: string;
  experience: string;
  deadline: string;
  contactPersonName: string;
  phoneNumber: string;
  jobDetailsLink?: string;
  liveOrNot?: number;
  isApplyOnline?: boolean | number;
  totalRow?: number;
}

export interface CallUpTeamReportResult {
  items: CallUpTeamReportItem[];
  totalJobs: number;
  uniqueCompanies: number;
  applyOnlineJobs: number;
}