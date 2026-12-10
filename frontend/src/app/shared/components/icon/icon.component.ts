import { Component, input } from '@angular/core';

const paths = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  down: 'm6 9 6 6 6-6',
  shield: 'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6l-8-3Zm-4 9 3 3 5-6',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  home: 'm3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9',
  school: 'm2 9 10-5 10 5-10 5L2 9Zm4 2v6l6 3 6-3v-6M22 9v7',
  work: 'M8 7V4h8v3M3 7h18v14H3V7Zm0 6 9 3 9-3M10 15h4',
  search: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM16 16l5 5',
  locate: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 2v3M12 19v3M2 12h3M19 12h3',
  radar:
    'M5 4a11 11 0 0 0 0 16M19 4a11 11 0 0 1 0 16M8 7a7 7 0 0 0 0 10M16 7a7 7 0 0 1 0 10M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  compass: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2 6-6 2 2-6 6-2Z',
  route:
    'M6 17a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM18 1a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6 17V8a4 4 0 0 1 4-4h5M18 7v9a4 4 0 0 1-4 4h-3',
  chat: 'M3 3h18v14H9l-6 4V3Zm4 5h10M7 12h7',
  account:
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM5 19c0-6 14-6 14 0',
  close: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  check: 'm5 12 4 4L19 6',
  warning: 'm12 3 10 18H2L12 3Zm0 6v5m0 3v1',
} as const;
export type IconName = string;

@Component({
  selector: 'app-icon',
  standalone: true,
  template: `@if (paths[name()]) {
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path [attr.d]="paths[name()]" />
      </svg>
    } @else {
      <span class="material-symbols-outlined" aria-hidden="true">{{ name() }}</span>
    }`,
  styles: [
    ':host { display: inline-flex; width: 24px; height: 24px; flex: 0 0 auto; } svg { width: 100%; height: 100%; } .material-symbols-outlined { font-family: "Material Symbols Outlined"; font-weight: normal; font-size: 24px; line-height: 1; letter-spacing: normal; text-transform: none; white-space: nowrap; overflow: hidden; font-feature-settings: "liga"; -webkit-font-smoothing: antialiased; }',
  ],
})
export class IconComponent {
  readonly name = input.required<IconName>();
  protected readonly paths: Readonly<Record<string, string>> = paths;
}
