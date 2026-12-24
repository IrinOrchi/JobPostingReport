import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ServiceJobPostingsService } from '../../services/serviceJobPostings.service';
import { CallUpTeamReportItem } from '../../models/job-report.model';

@Component({
  selector: 'app-team-report',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './team-report.html',
  styleUrl: './team-report.scss',
})
export class TeamReport implements OnInit {
  fromDate: string = '';
  toDate: string = '';
  todayStr: string = '';
  yesterdayStr: string = '';
  readonly minDateStr = '2025-03-25';
  dateRangeError: string = '';

  allRows: CallUpTeamReportItem[] = [];
  rows: CallUpTeamReportItem[] = [];
  totalJobs: number = 0;
  uniqueCompanies: number = 0;
  applyOnlineJobs: number = 0;
  displayTotalJobs: number = 0;
  displayUniqueCompanies: number = 0;
  displayApplyOnlineJobs: number = 0;
  private countAnimationFrame: number | null = null;

  currentPage: number = 1;
  pageSize: number = 20;
  pageSizeOptions = [20, 50, 100];
  private readonly fetchPageSize = 100000;

  isLoading: boolean = false;
  isExporting: boolean = false;
  hasSearched: boolean = false;
  errorMessage: string = '';
  homeUrl: string = 'https://mis.bdjobs.com/mis/';

  constructor(
    private jobService: ServiceJobPostingsService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.initDates();
    this.route.queryParams.subscribe(params => {
      const user = params['user'] || '';
      const id = params['id'] || params['Id'] || '';
      if (user && id) {
        this.homeUrl = `https://mis.bdjobs.com/mis/SupportCRM/checkUserStatus.asp?user=${user}&Id=${id}`;
      } else {
        this.homeUrl = 'https://mis.bdjobs.com/mis/';
      }
    });
  }

  initDates(): void {
    const today = new Date();
    this.todayStr = this.formatDate(today);

    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    this.yesterdayStr = this.formatDate(yesterday);

    const defaultDate =
      this.yesterdayStr >= this.minDateStr ? this.yesterdayStr : this.minDateStr;
    this.fromDate = defaultDate;
    this.toDate = defaultDate;
    this.updateDateRangeError();
  }

  get toDateMin(): string {
    if (this.fromDate && this.fromDate >= this.minDateStr) {
      return this.fromDate;
    }
    return this.minDateStr;
  }

  get isDateRangeValid(): boolean {
    return (
      !!this.fromDate &&
      !!this.toDate &&
      this.fromDate >= this.minDateStr &&
      this.toDate >= this.minDateStr &&
      this.toDate >= this.fromDate &&
      this.toDate <= this.todayStr &&
      this.fromDate <= this.todayStr
    );
  }

  onFromDateChange(value: string): void {
    this.fromDate = this.clampDate(value, this.minDateStr, this.todayStr);
    if (this.toDate < this.fromDate) {
      this.toDate = this.fromDate;
    }
    this.updateDateRangeError();
  }

  onToDateChange(value: string): void {
    this.toDate = this.clampDate(value, this.toDateMin, this.todayStr);
    this.updateDateRangeError();
  }

  private clampDate(value: string, min: string, max: string): string {
    if (!value) return min;
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  private updateDateRangeError(): void {
    if (!this.fromDate || !this.toDate) {
      this.dateRangeError = '';
      return;
    }
    this.dateRangeError =
      this.toDate < this.fromDate ? 'To Date must be on or after From Date.' : '';
  }

  formatDate(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  formatDateToApi(dateStr: string): string {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const month = parseInt(parts[1], 10).toString();
      const day = parseInt(parts[2], 10).toString();
      return `${month}/${day}/${year}`;
    }
    return dateStr;
  }

  onSubmit(): void {
    this.updateDateRangeError();
    if (!this.isDateRangeValid) {
      return;
    }
    this.hasSearched = true;
    this.currentPage = 1;
    this.fetchReport();
  }

  fetchReport(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.startLoadingCount();

    this.jobService
      .getCallUpTeamReport(this.fromDate, this.toDate, 1, this.fetchPageSize)
      .subscribe({
        next: (result) => {
          this.allRows = result.items;
          this.totalJobs = result.totalJobs || this.allRows.length;
          this.uniqueCompanies = result.uniqueCompanies;
          this.applyOnlineJobs = result.applyOnlineJobs;
          this.updatePagedRows();
          this.isLoading = false;
          this.animateCounts(this.totalJobs, this.uniqueCompanies, this.applyOnlineJobs);
        },
        error: () => {
          this.stopCountAnimation();
          this.allRows = [];
          this.rows = [];
          this.totalJobs = 0;
          this.uniqueCompanies = 0;
          this.applyOnlineJobs = 0;
          this.displayTotalJobs = 0;
          this.displayUniqueCompanies = 0;
          this.displayApplyOnlineJobs = 0;
          this.isLoading = false;
          this.errorMessage = 'Failed to load Call-up Team Report. Please try again.';
        },
      });
  }

  private startLoadingCount(): void {
    this.stopCountAnimation();
    this.displayTotalJobs = 0;
    this.displayUniqueCompanies = 0;
    this.displayApplyOnlineJobs = 0;

    let lastTimestamp = 0;
    const step = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const delta = timestamp - lastTimestamp;

      if (delta >= 200) {
        this.displayTotalJobs += Math.floor(Math.random() * 3) + 1;
        this.displayUniqueCompanies += Math.floor(Math.random() * 2) + 1;
        this.displayApplyOnlineJobs += Math.floor(Math.random() * 3) + 1;
        lastTimestamp = timestamp;
      }

      if (this.isLoading) {
        this.countAnimationFrame = requestAnimationFrame(step);
      }
    };

    this.countAnimationFrame = requestAnimationFrame(step);
  }

  private stopCountAnimation(): void {
    if (this.countAnimationFrame !== null) {
      cancelAnimationFrame(this.countAnimationFrame);
      this.countAnimationFrame = null;
    }
  }

  private animateCounts(targetJobs: number, targetCompanies: number, targetApplyOnline: number): void {
    this.stopCountAnimation();
    const startJobs = this.displayTotalJobs;
    const startCompanies = this.displayUniqueCompanies;
    const startApplyOnline = this.displayApplyOnlineJobs;

    if (targetJobs === 0 && targetCompanies === 0 && targetApplyOnline === 0) {
      this.displayTotalJobs = 0;
      this.displayUniqueCompanies = 0;
      this.displayApplyOnlineJobs = 0;
      return;
    }

    const duration = 700;
    const startTime = performance.now();

    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      this.displayTotalJobs = Math.round(startJobs + (targetJobs - startJobs) * eased);
      this.displayUniqueCompanies = Math.round(startCompanies + (targetCompanies - startCompanies) * eased);
      this.displayApplyOnlineJobs = Math.round(startApplyOnline + (targetApplyOnline - startApplyOnline) * eased);

      if (progress < 1) {
        this.countAnimationFrame = requestAnimationFrame(step);
      } else {
        this.displayTotalJobs = targetJobs;
        this.displayUniqueCompanies = targetCompanies;
        this.displayApplyOnlineJobs = targetApplyOnline;
      }
    };

    this.countAnimationFrame = requestAnimationFrame(step);
  }

  private updatePagedRows(): void {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.rows = this.allRows.slice(start, end);
  }

  onPageSizeChange(): void {
    this.currentPage = 1;
    if (this.hasSearched) {
      this.updatePagedRows();
    }
  }

  get totalPages(): number {
    return Math.ceil(this.allRows.length / this.pageSize);
  }

  get visiblePages(): (number | string)[] {
    const total = this.totalPages;
    const pages: (number | string)[] = [];

    if (total <= 8) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      pages.push(1, 2, 3, 4, 5, 6, 7, 8);
      if (total > 9) pages.push('...');
      pages.push(total);
    }
    return pages;
  }

  goToPage(page: number | string): void {
    if (typeof page === 'number' && page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.currentPage = page;
      this.updatePagedRows();
    }
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagedRows();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagedRows();
    }
  }

  getSerialNumber(index: number): number {
    return (this.currentPage - 1) * this.pageSize + index + 1;
  }

  getEndRecord(): number {
    return Math.min(this.currentPage * this.pageSize, this.allRows.length);
  }

  openJobDetails(url: string): void {
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  formatDeadline(value: string): string {
    if (!value) return '-';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
      return value.trim();
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const dd = String(parsed.getDate()).padStart(2, '0');
    const hh = String(parsed.getHours()).padStart(2, '0');
    const min = String(parsed.getMinutes()).padStart(2, '0');
    const ss = String(parsed.getSeconds()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
  }

  exportToExcel(): void {
    if (!this.isDateRangeValid || this.isExporting) {
      return;
    }

    this.isExporting = true;
    this.errorMessage = '';

    this.jobService
      .exportCallUpTeamReport(this.fromDate, this.toDate)
      .subscribe({
        next: (response) => {
          this.isExporting = false;
          const blob = response.body;
          if (!blob) {
            this.errorMessage = 'Failed to download Excel file. Empty response received.';
            return;
          }

          const contentDisposition = response.headers.get('content-disposition') || '';
          const match = /filename\*?=(?:UTF-8''|"?)([^";\n]+)/i.exec(contentDisposition);
          const fileName = match?.[1]?.trim() || `Call_Up_Team_Report_${new Date().getTime()}.xlsx`;

          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.click();
          setTimeout(() => {
            window.URL.revokeObjectURL(url);
            link.remove();
          }, 100);
        },
        error: () => {
          this.isExporting = false;
          this.errorMessage = 'Failed to download Excel file. Please try again.';
        },
      });
  }
}
