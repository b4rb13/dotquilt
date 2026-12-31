import { Component } from '@angular/core';
import { AppSkeletonText } from './docs/app-skeleton-text';

/** The loader with the app's own look, from the Theming page; tests/angular. */
@Component({
  selector: 'app-look-page',
  imports: [AppSkeletonText],
  template: `
    <h1>Look</h1>
    <div data-check="look"><app-skeleton-text [lines]="2" /></div>
    <div data-check="own"><app-skeleton-text mark="square" [lines]="2" /></div>
  `,
})
export class LookPage {}
