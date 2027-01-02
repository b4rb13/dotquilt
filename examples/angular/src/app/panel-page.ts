import { Component, signal } from '@angular/core';
import { TableLoader } from '@dotquilt/angular';
import { Panel } from './docs/panel';

/** The dashboard guide's panel, with each answer on a button; tests/angular. */
@Component({
  selector: 'app-panel-page',
  imports: [Panel, TableLoader],
  template: `
    <h1>Panel</h1>
    <button (click)="load()">Load</button>
    <button (click)="settle(['Globex'])">Answer</button>
    <button (click)="settle([])">Nothing</button>
    <button (click)="settle(undefined, true)">Fail</button>
    <app-panel
      label="Invoices"
      empty="No invoices yet."
      [data]="data()"
      [loading]="loading()"
      [failed]="failed()"
      (retry)="load()"
    >
      <dotquilt-table-loader panelPlaceholder [rows]="2" [rowHeight]="40" />
      <table>
        <tbody>
          @for (name of data(); track name) {
            <tr><td>{{ name }}</td></tr>
          }
        </tbody>
      </table>
    </app-panel>
  `,
})
export class PanelPage {
  protected readonly data = signal<string[] | undefined>(undefined);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected load() {
    this.loading.set(true);
    this.failed.set(false);
  }
  protected settle(data?: string[], failed = false) {
    this.loading.set(false);
    this.failed.set(failed);
    if (data) this.data.set(data);
  }
}
