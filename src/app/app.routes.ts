import { Routes } from '@angular/router';
import { ServiceWiseJobPostings } from './pages/service-wise-job-postings/service-wise-job-postings';
import { TeamReport } from './pages/team-report/team-report';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'ServiceWise',
    pathMatch: 'full'
  },
  {
    path: 'ServiceWise',
    component: ServiceWiseJobPostings
  },
  {
    path: 'CallUpTeamReport',
    component: TeamReport
  }
];
