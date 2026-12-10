import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SupportShellComponent } from '../../components/support-shell.component';
@Component({
  selector: 'app-help',
  standalone: true,
  imports: [RouterLink, SupportShellComponent],
  templateUrl: './help.page.html',
  styles: [
    ':host{display:block;height:100%;overflow:auto}summary{cursor:pointer;min-height:48px;display:flex;align-items:center;font-weight:600}details p{line-height:1.7}',
  ],
})
export class HelpPage {}
