import {
  ApplicationRef,
  Component,
  createComponent,
  type ElementRef,
  EnvironmentInjector,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  DotquiltPlaceholder,
  LoadingRegion,
  SkeletonText,
  TextLoader,
} from '@dotquilt/angular';

const region = `
  <dotquilt-text-loader state="pending" [delay]="60000" aria-label="Total" mask="$00,000" />
  <dotquilt-region state="pending" [delay]="60000" aria-label="Details">
    <div dotquiltPlaceholder><dotquilt-skeleton-text [lines]="2" /></div>
  </dotquilt-region>
`;
const imports = [DotquiltPlaceholder, LoadingRegion, SkeletonText, TextLoader];

/** The loaders in a component whose host is on the page before it renders, as a root component's is. */
@Component({ selector: 'app-late-root', imports, template: region })
class LateRoot {}

/**
 * A page whose first loaders arrive on a click. `?served` puts them in the
 * server's HTML; tests/angular.
 */
@Component({
  selector: 'app-late-page',
  imports,
  template: `
    <h1>Late</h1>
    <button type="button" (click)="open.set(true)">Open</button>
    <button type="button" (click)="openRoot()">Open a root</button>
    <div #root></div>
    @if (open()) {
      ${region}
    }
  `,
})
export class LatePage {
  protected readonly open = signal(
    inject(ActivatedRoute).snapshot.queryParamMap.has('served'),
  );
  readonly #app = inject(ApplicationRef);
  readonly #injector = inject(EnvironmentInjector);
  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  protected openRoot(): void {
    const { hostView } = createComponent(LateRoot, {
      hostElement: this.root().nativeElement,
      environmentInjector: this.#injector,
    });
    this.#app.attachView(hostView);
    // At once, as bootstrapApplication() does.
    this.#app.tick();
  }
}
