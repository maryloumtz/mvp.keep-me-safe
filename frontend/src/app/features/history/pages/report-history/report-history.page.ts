import { Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import { Report } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-report-history',
  standalone: true,
  imports: [DatePipe, RouterLink, SupportShellComponent],
  templateUrl: './report-history.page.html',
  styleUrl: './report-history.page.scss',
})
export class ReportHistoryPage extends SupportPage {
  readonly reports = signal<Report[]>([]);
  protected override onIdentityChanged(): void {
    this.reports.set([]);
  }
  protected async load(): Promise<() => void> {
    const reports = await this.api.get<Report[]>('/reports');
    return () => this.reports.set(reports);
  }
}
