import { Component, input } from '@angular/core';
import { type MarkName, SkeletonText } from '@dotquilt/angular';

/** SkeletonText with your choices, once. An input on one loader still wins. */
@Component({
  selector: 'app-skeleton-text',
  imports: [SkeletonText],
  template: `
    <dotquilt-skeleton-text
      [mark]="mark()"
      [lines]="lines()"
      pointerResponse="lift"
    />
  `,
  styles: ':host { display: block; }',
})
export class AppSkeletonText {
  readonly mark = input<MarkName>('dash');
  readonly lines = input(3);
}
