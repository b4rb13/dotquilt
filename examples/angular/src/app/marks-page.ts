import { Component } from '@angular/core';
import {
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
  TableLoader,
  TypingDots,
} from '@dotquilt/angular';
import { defineMark } from 'dotquilt/marks';

// A mark of the app's own, defined as this module loads: on the server for
// the first HTML, and in the browser for the loaders that take it over.
const ring = defineMark('ring', {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22ZM12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z',
  viewBox: '0 0 24 24',
  fillRule: 'evenodd',
});

/** A custom mark in each placeholder tests/angular drives; not part of the example. */
@Component({
  selector: 'app-marks-page',
  imports: [
    SkeletonBlock,
    SkeletonCircle,
    SkeletonLine,
    SkeletonText,
    TableLoader,
    TypingDots,
  ],
  template: `
    <h1>Marks</h1>
    <dotquilt-skeleton-block data-check="block" [mark]="ring" style="height: 36px" />
    <dotquilt-skeleton-block data-check="block-2" [mark]="ring" style="height: 36px" />
    <dotquilt-skeleton-line data-check="line" [mark]="ring" />
    <dotquilt-skeleton-circle data-check="circle" [mark]="ring" />
    <dotquilt-skeleton-text data-check="text" [mark]="ring" [lines]="2" />
    <dotquilt-typing-dots data-check="dots" [mark]="ring" />
    <dotquilt-table-loader [mark]="ring" />
  `,
})
export class MarksPage {
  protected readonly ring = ring;
}
