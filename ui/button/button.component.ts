import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../tooltip/tooltip.directive';

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'preset' | 'toggle' | 'play';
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
  @Input() href: string | null = null;
  @Input() target: string | null = null;
  @Input() rel: string | null = null;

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
    if (this.disabled) {
      event.preventDefault();
      return;
    }
    this.btnClick.emit(event);
  }
}
