import { Component } from '@angular/core';
@Component({
  selector: 'app-mascot-actor',
  standalone: true,
  template: `<div class="contact-shadow"></div>
    <div class="figure">
      <div class="face back">
        <div class="arm"><div class="skin arm-cut"></div></div>
        <div class="skin body-cut"></div>
      </div>
      <div class="face front">
        <div class="arm">
          <div class="original-skin arm-cut"></div>
        </div>
        <div class="original-skin body-cut"></div>
        <div class="features body-cut">
          <img class="heart" src="assets/branding/mascot-heart.png" alt="" draggable="false" />
        </div>
        <div class="rounding body-cut"></div>
      </div>
      <div class="features eyes-mask">
        <div class="eyes">
          <img
            class="eye eye-left"
            src="assets/branding/mascot-eye-left.png"
            alt=""
            draggable="false"
          />
          <img
            class="eye eye-right"
            src="assets/branding/mascot-eye-right.png"
            alt=""
            draggable="false"
          />
        </div>
      </div>
    </div>`,
  styleUrl: './mascot-actor.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class MascotActorComponent {}
