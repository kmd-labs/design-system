import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type CardVariant = 'default' | 'inset' | 'glass';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent {
  readonly variant = input<CardVariant>('default');
  readonly padding = input<CardPadding>('md');
  readonly interactive = input<boolean>(false);
  readonly selected = input<boolean>(false);
  readonly highlighted = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly ariaLabel = input<string | null>(null);

  readonly cardClick = output<MouseEvent>();
  readonly cardHover = output<boolean>();

  onClick(event: MouseEvent): void {
    if (!this.disabled()) {
      this.cardClick.emit(event);
    }
  }

  onHover(active: boolean): void {
    if (!this.disabled()) {
      this.cardHover.emit(active);
    }
  }
}
