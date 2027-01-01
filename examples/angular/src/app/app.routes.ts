import type { Routes } from '@angular/router';
import { CanvasPage } from './canvas-page';
import { ChecksPage } from './checks-page';
import { Orders } from './docs/orders';
import { PeopleList } from './docs/people-list';
import { PeopleSearch } from './docs/people-search';
import { Places } from './docs/places';
import { TeamFilter } from './docs/team-filter';
import { DocsPage } from './docs-page';
import { LatePage } from './late-page';
import { LookPage } from './look-page';
import { MarksPage } from './marks-page';
import { PanelPage } from './panel-page';
import { ResourcePage } from './resource-page';
import { RevenuePage } from './revenue-page';
import { Summary } from './summary';
import { TeamPage } from './team-page';

export const routes: Routes = [
  { path: '', component: TeamPage },
  { path: 'revenue', component: RevenuePage },
  { path: 'resource', component: ResourcePage },
  { path: 'canvas', component: CanvasPage },
  { path: 'checks', component: ChecksPage },
  { path: 'docs', component: DocsPage },
  { path: 'marks', component: MarksPage },
  { path: 'look', component: LookPage },
  { path: 'late', component: LatePage },
  { path: 'panel', component: PanelPage },
  // The long lists guide's Angular example; tests/angular answers its requests.
  { path: 'directory', component: PeopleList },
  // The drawer guide's Angular example; tests/angular answers its requests.
  { path: 'orders', component: Orders },
  // The search guide's Angular example; tests/angular answers its requests.
  { path: 'people', component: PeopleSearch },
  // The images guide's Angular example; tests/angular answers its requests.
  { path: 'places', component: Places },
  // The Angular guide's httpResource example; tests/angular answers its requests.
  { path: 'filter', component: TeamFilter },
  { path: 'summary', component: Summary },
];
