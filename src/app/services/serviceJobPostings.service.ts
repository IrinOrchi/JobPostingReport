import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { from, map, Observable, switchMap } from 'rxjs';
import {
  CallUpTeamReportItem,
  CallUpTeamReportResult,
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
  private callUpTeamReportUrl = 'https://mis.bdjobs.com/jobreports/api/CallUpTeamReport';
  private callUpTeamReportExportUrl = 'https://mis.bdjobs.com/jobreports/api/CallUpTeamReport/Export';
  private readonly encryptionKeyBase64 = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=';
  private cryptoKeyPromise: Promise<CryptoKey> | null = null;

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

  getCallUpTeamReport(
    startDate: string,
    endDate: string,
    pageNumber: number,
    pageSize: number
  ): Observable<CallUpTeamReportResult> {
    const params = new HttpParams()
      .set('StartDate', startDate)
      .set('EndDate', endDate)
      .set('PageNumber', pageNumber.toString())
      .set('PageSize', pageSize.toString());

    return this.http
      .get<unknown>(this.callUpTeamReportUrl, { params })
      .pipe(switchMap(response => from(this.normalizeCallUpTeamReportResponse(response))));
  }

  exportCallUpTeamReport(startDate: string, endDate: string): Observable<HttpResponse<Blob>> {
    const params = new HttpParams()
      .set('StartDate', startDate)
      .set('EndDate', endDate);

    return this.http.get(this.callUpTeamReportExportUrl, {
      params,
      responseType: 'blob',
      observe: 'response'
    });
  }

  private async normalizeCallUpTeamReportResponse(response: unknown): Promise<CallUpTeamReportResult> {
    let rawList: Record<string, unknown>[] = [];
    let metaSource: Record<string, unknown> = {};

    if (Array.isArray(response)) {
      const envelope = response.find(
        (item): item is JobReportEventEnvelope =>
          Boolean(item && typeof item === 'object' && 'eventData' in item)
      );

      if (envelope) {
        const dataEntry = envelope.eventData.find(
          entry => entry.key?.toLowerCase() === 'data'
        );
        rawList = Array.isArray(dataEntry?.value)
          ? (dataEntry.value as Record<string, unknown>[])
          : [];
        for (const entry of envelope.eventData) {
          if (entry.key && entry.key.toLowerCase() !== 'data') {
            metaSource[entry.key] = entry.value;
          }
        }
      } else {
        rawList = response as Record<string, unknown>[];
      }
    } else if (response && typeof response === 'object') {
      const obj = response as Record<string, unknown>;
      const dataField = obj['data'] ?? obj['Data'] ?? obj['items'] ?? obj['Items'];
      if (Array.isArray(dataField)) {
        metaSource = obj;
        rawList = dataField as Record<string, unknown>[];
      } else if (dataField && typeof dataField === 'object') {
        const dataObj = dataField as Record<string, unknown>;
        metaSource = dataObj;
        const list = dataObj['dataList'] ?? dataObj['DataList'] ?? dataObj['items'] ?? dataObj['Items'];
        if (Array.isArray(list)) {
          rawList = list as Record<string, unknown>[];
        }
      } else {
        metaSource = obj;
      }
    }

    const items: CallUpTeamReportItem[] = await Promise.all(
      rawList.map(async row => {
        const mapped = this.mapCallUpItem(row);
        if (mapped.phoneNumber && mapped.phoneNumber !== '-') {
          const decrypted = await this.decryptPhoneNumber(mapped.phoneNumber);
          mapped.phoneNumber = this.formatPhoneNumbers(decrypted);
        }
        return mapped;
      })
    );
    const firstRaw = rawList[0] ?? {};

    const totalJobs = this.pickNumber(
      metaSource['totaljobCount'] ??
      metaSource['totalJobCount'] ??
      metaSource['TotalJobCount'] ??
      metaSource['totalJobs'] ??
      metaSource['TotalJobs'] ??
      metaSource['totalCount'] ??
      metaSource['TotalCount'] ??
      metaSource['totalRow'] ??
      metaSource['TotalRow'] ??
      firstRaw['totalRow'] ??
      firstRaw['TotalRow'],
      items.length
    );

    const uniqueCompanyCount = new Set(
      items.map(item => item.companyId).filter(id => id > 0)
    ).size;

    const uniqueCompanies = this.pickNumber(
      metaSource['totalCompanyCount'] ??
      metaSource['TotalCompanyCount'] ??
      metaSource['uniqueCompanies'] ??
      metaSource['UniqueCompanies'] ??
      firstRaw['uniqueCompanies'] ??
      firstRaw['UniqueCompanies'],
      uniqueCompanyCount
    );

    const computedApplyOnline = items.filter(
      item => item.isApplyOnline === true || item.isApplyOnline === 1
    ).length;

    const applyOnlineJobs = this.pickNumber(
      metaSource['applyOnlineJobs'] ??
      metaSource['ApplyOnlineJobs'] ??
      metaSource['totalApplyOnlineJobs'] ??
      firstRaw['applyOnlineJobs'] ??
      firstRaw['ApplyOnlineJobs'],
      computedApplyOnline > 0 ? computedApplyOnline : totalJobs
    );

    return { items, totalJobs, uniqueCompanies, applyOnlineJobs };
  }

  private mapCallUpItem(row: Record<string, unknown>): CallUpTeamReportItem {
    const minExp = row['minExp'] ?? row['MinExp'] ?? row['minExperience'];
    const maxExp = row['maxExp'] ?? row['MaxExp'] ?? row['maxExperience'];
    const combinedExp =
      minExp !== undefined || maxExp !== undefined
        ? `${minExp ?? 0}-${maxExp ?? 0}`
        : '';

    return {
      companyId: this.pickNumber(
        row['company'] ?? row['Company'] ?? row['companyId'] ?? row['CompanyId'] ?? row['cP_ID'] ?? row['CP_ID'] ?? row['cpId'],
        0
      ),
      companyName: this.pickString(
        row['company_Name'] ?? row['Company_Name'] ?? row['companyName'] ?? row['CompanyName'],
        '-'
      ),
      jpId: this.pickNumber(
        row['job_Id'] ?? row['Job_Id'] ?? row['jpId'] ?? row['JpId'] ?? row['jP_ID'] ?? row['JP_ID'],
        0
      ),
      jobTitle: this.pickString(
        row['jobTitle'] ?? row['JobTitle'],
        '-'
      ),
      jobCategory: this.pickString(
        row['category_Name'] ?? row['Category_Name'] ?? row['jobCategory'] ?? row['JobCategory'] ?? row['categoryName'] ?? row['caT_NAME'],
        '-'
      ),
      jobLevel: this.pickString(
        row['job_Level'] ?? row['Job_Level'] ?? row['jobLevel'] ?? row['JobLevel'],
        '-'
      ),
      experience: this.pickString(
        row['experience'] ?? row['Experience'] ?? row['minMaxExperience'] ?? combinedExp,
        '-'
      ),
      deadline: this.pickString(
        row['deadline'] ?? row['deadLine'] ?? row['DeadLine'] ?? row['Deadline'],
        ''
      ),
      contactPersonName: this.pickString(
        row['contact_Person_Name'] ?? row['Contact_Person_Name'] ?? row['contactPersonName'] ?? row['ContactPersonName'] ?? row['contactPerson'],
        '-'
      ),
      phoneNumber: this.pickString(
        row['contact_Person_Mobile'] ?? row['Contact_Person_Mobile'] ?? row['phoneNumber'] ?? row['PhoneNumber'] ?? row['phone'] ?? row['mobile'],
        '-'
      ),
      jobDetailsLink: this.pickOptionalString(
        row['jobDetailsLink'] ?? row['JobDetailsLink'] ?? row['jobLink'] ?? row['JobLink']
      ),
      liveOrNot: this.pickOptionalNumber(row['liveOrNot'] ?? row['LiveOrNot']),
      isApplyOnline: (row['isApplyOnline'] ?? row['IsApplyOnline'] ?? row['applyOnline'] ?? row['ApplyOnline']) as boolean | number | undefined,
      totalRow: this.pickOptionalNumber(row['totalRow'] ?? row['TotalRow'])
    };
  }

  private pickNumber(val: unknown, fallback: number): number {
    if (val === null || val === undefined || val === '') return fallback;
    const num = Number(val);
    return Number.isFinite(num) ? num : fallback;
  }

  private pickOptionalNumber(val: unknown): number | undefined {
    if (val === null || val === undefined || val === '') return undefined;
    const num = Number(val);
    return Number.isFinite(num) ? num : undefined;
  }

  private pickString(val: unknown, fallback: string): string {
    if (val === null || val === undefined) return fallback;
    const str = String(val).trim();
    return str.length > 0 ? str : fallback;
  }

  private pickOptionalString(val: unknown): string | undefined {
    if (val === null || val === undefined) return undefined;
    const str = String(val).trim();
    return str.length > 0 ? str : undefined;
  }

  private getAesGcmKey(): Promise<CryptoKey> {
    if (!this.cryptoKeyPromise) {
      const keyBytes = this.base64ToBytes(this.encryptionKeyBase64);
      this.cryptoKeyPromise = crypto.subtle.importKey(
        'raw',
        keyBytes.buffer as ArrayBuffer,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );
    }
    return this.cryptoKeyPromise;
  }

  private async decryptPhoneNumber(encryptedBase64: string): Promise<string> {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      return encryptedBase64;
    }

    try {
      const bytes = this.base64ToBytes(encryptedBase64);
      if (bytes.length < 28) {
        return encryptedBase64;
      }

      const key = await this.getAesGcmKey();
      const nonce = bytes.slice(0, 12);
      const decoder = new TextDecoder();

      try {
        // Layout 1: [nonce (12) | ciphertext | tag (16)]
        const decrypted = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: nonce },
          key,
          bytes.slice(12)
        );
        return decoder.decode(decrypted);
      } catch {
        // Layout 2: [nonce (12) | tag (16) | ciphertext]
        const reordered = new Uint8Array(bytes.length - 12);
        reordered.set(bytes.slice(28), 0);
        reordered.set(bytes.slice(12, 28), bytes.length - 28);
        const decrypted = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: nonce },
          key,
          reordered
        );
        return decoder.decode(decrypted);
      }
    } catch {
      return encryptedBase64;
    }
  }

  private formatPhoneNumbers(value: string): string {
    const parts = value
      .split('|')
      .map(part => part.trim())
      .filter(part => part.length > 0)
      .map(part => (/^1\d{9}$/.test(part) ? `0${part}` : part));
    return parts.length > 0 ? parts.join(', ') : '-';
  }

  private base64ToBytes(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
}
