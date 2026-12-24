import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import {
  JobReportEventEnvelope,
  JobReportItem,
  JobReportResponse
} from '../models/job-report.model';

export interface LocationItem {
  id: number;
  name: string;
}

interface LocationApiResponse {
  data: LocationItem[];
}

@Injectable({ providedIn: 'root' })
export class ServiceJobPostingsService {
  private apiUrl = 'https://mis.bdjobs.com/jobreports/api/JobReports/GetJobReportsDetails';

  constructor(private http: HttpClient) { }

  getJobPostings(
    fromDate: string,
    toDate: string,
    serviceType: number | null,
    jobType: string | null,
    pageNo: number,
    pageSize: number,
    RegionalJob: number | null,
    locationId?: number | null,
    isLiveJob?: boolean
  ): Observable<JobReportItem[]> {
    let params = new HttpParams()
      .set('FromPublishDate', fromDate)
      .set('ToPublishDate', toDate)
      .set('PageNo', pageNo.toString())
      .set('PageSize', pageSize.toString())
      .set('RegionalJob', RegionalJob?.toString() || '');

    if (serviceType !== null && serviceType !== undefined) {
      params = params.set('ServiceType', serviceType.toString());
    }
    if (jobType !== null && jobType !== undefined) {
      params = params.set('JobType', jobType);
    }
    if (locationId !== null && locationId !== undefined) {
      params = params.set('LocationID', locationId.toString());
    }
    if (isLiveJob === true) {
      params = params.set('IsLiveJob', 'true');
    }

    return this.http
      .get<JobReportItem[] | JobReportEventEnvelope[] | JobReportResponse>(this.apiUrl, { params })
      .pipe(map(response => this.normalizeJobReportResponse(response)));
  }

  private normalizeJobReportResponse(
    response: JobReportItem[] | JobReportEventEnvelope[] | JobReportResponse
  ): JobReportItem[] {
    if (Array.isArray(response)) {
      const envelope = response.find(item =>
        item &&
        typeof item === 'object' &&
        'eventData' in item
      ) as JobReportEventEnvelope | undefined;

      if (envelope) {
        const dataEntry = envelope.eventData.find(entry =>
          entry.key?.toLowerCase() === 'data'
        );
        return Array.isArray(dataEntry?.value) ? dataEntry.value as JobReportItem[] : [];
      }

      return response as JobReportItem[];
    }

    return Array.isArray(response.data) ? response.data : [];
  }

  getLocations(search: string): Observable<LocationApiResponse> {
    const url = 'https://api.bdjobs.com/EmployerApi/api/Location';
    const params = new HttpParams().set('search', search);
    return this.http.get<LocationApiResponse>(url, { params });
  }
}
