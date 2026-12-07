import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../tooltip/tooltip.directive';

export type ButtonVariant = 'default' | 'cta' | 'ghost' | 'preset' | 'toggle' | 'play';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [CommonModule, TooltipDirective],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss'
})
export class ButtonComponent {
  @Input() variant: ButtonVariant = 'default';
  @Input() size: ButtonSize = 'md';
  @Input() active = false;
  @Input() hot = false;
  @Input() disabled = false;
  @Input() iconOnly = false;
  @Input() ariaLabel: string | null = null;
  @Input() titleText: string | null = null;
  @Input() extraClass = '';

  @Output() btnClick = new EventEmitter<MouseEvent>();

  get buttonClasses(): string {
    return [
      'btn',
      `btn--${this.variant}`,
      this.size !== 'md' ? `btn--${this.size}` : '',
      this.active ? 'btn--active' : '',
      this.hot ? 'btn--hot' : '',
      this.iconOnly ? 'btn--icon' : '',
      this.extraClass
    ].filter(Boolean).join(' ');
  }

  handleClick(event: MouseEvent) {
    if (!this.disabled) {
      this.btnClick.emit(event);
    }
  }
}

@Component({
  selector: 'a[app-button]',
  standalone: true,
  template: '<ng-content></ng-content>',
  styleUrl: './button.component.scss',
  host: {
    class: 'btn',
    '[class.btn--default]': "variant === 'default'",
    '[class.btn--cta]': "variant === 'cta'",
    '[class.btn--ghost]': "variant === 'ghost'",
    '[class.btn--preset]': "variant === 'preset'",
    '[class.btn--toggle]': "variant === 'toggle'",
    '[class.btn--play]': "variant === 'play'",
    '[class.btn--sm]': "size === 'sm'",
    '[class.btn--lg]': "size === 'lg'",
    '[class.btn--active]': 'active',
    '[class.btn--hot]': 'hot',
    '[class.btn--icon]': 'iconOnly'
  }
})
export class LinkButtonComponent {
  @Input() variant: ButtonVariant = 'default';
  @Input() size: ButtonSize = 'md';
  @Input() active = false;
  @Input() hot = false;
  @Input() iconOnly = false;
}
