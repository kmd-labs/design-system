import { Component, ElementRef, Input, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, X } from 'lucide-angular';
import { TooltipService } from './tooltip.service';

@Component({
  selector: 'app-tooltip',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './tooltip.component.html',
  styleUrl: './tooltip.component.scss'
})
export class TooltipComponent {
  readonly tooltip = inject(TooltipService);
  readonly xIcon = X;
  /** Accessible label of the close button on closable tooltips; pass the translated string. */
  @Input() closeAriaLabel = 'Close';
  private readonly host = inject(ElementRef<HTMLElement>);
  /** Shift (px) that keeps the tooltip inside the viewport, applied as margins. */
  readonly dx = signal(0);
  readonly dy = signal(0);

  constructor() {
    effect(() => {
      const t = this.tooltip;
      t.x(); t.y(); t.placement(); t.html(); t.text(); t.visible();
      if (!t.visible()) return;
      requestAnimationFrame(() => untracked(() => this.keepInViewport()));
    });
  }

  // Same edge gap as the dock (--dock-offset-x: 16px, 8px on mobile).
  private keepInViewport() {
    const el = (this.host.nativeElement as HTMLElement).querySelector('.ui-tooltip') as HTMLElement | null;
    if (!el) return;
    const t = this.tooltip, w = el.offsetWidth, h = el.offsetHeight;
    const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-offset-x')) || 16;
    const left = t.x() - w / 2, top = t.placement() === 'top' ? t.y() - h : t.y();
    const clamp = (v: number, size: number, max: number) => Math.max(gap, Math.min(max - gap - size, v)) - v;
    this.dx.set(clamp(left, w, window.innerWidth));
    this.dy.set(clamp(top, h, window.innerHeight));
  }

  onCloseClick(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    this.tooltip.close();
  }
}
