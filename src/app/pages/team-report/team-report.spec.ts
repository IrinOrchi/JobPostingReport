import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TeamReport } from './team-report';

describe('TeamReport', () => {
  let component: TeamReport;
  let fixture: ComponentFixture<TeamReport>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamReport]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TeamReport);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
