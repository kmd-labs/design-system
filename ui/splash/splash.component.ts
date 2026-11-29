import {
  AfterViewInit,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { SplashService } from './splash.service';
import { provisionFavicon } from '../../services/seo.service';
import { ThemeService } from '../../services/theme.service';

/**
 * Full-screen KMD splash loader with the official SVG logotype and progress bar.
 * Can be driven declaratively via `@Input()` properties OR automatically by injecting `SplashService`.
 * Automatically provisions the official KMD orange circle favicon at application startup.
 */
@Component({
  selector: 'app-splash',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './splash.component.html',
  styleUrl: './splash.component.scss'
})
export class SplashComponent implements AfterViewInit, OnDestroy {
  readonly splashService = inject(SplashService, { optional: true });
  readonly theme = inject(ThemeService);

  constructor() {
    provisionFavicon();
  }

  @Input() visible?: boolean;
  @Input() fading?: boolean;
  @Input() progress?: number;
  @Input() indeterminate?: boolean;
  @Input() status?: string;
  @Input() error?: boolean;
  @Output() revealed = new EventEmitter<void>();

  private static readonly HOLD_AFTER_REVEAL_MS = 550;
  private static readonly LOGO_FADE_MS = 360;

  readonly animationCycle = signal(0);
  readonly logoFading = signal(false);

  private emitted = false;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;

  get isIndeterminate(): boolean {
    if (this.indeterminate !== undefined) return this.indeterminate;
    return this.currentProgress <= 0;
  }

  get isVisible(): boolean {
    return this.visible !== undefined ? this.visible : (this.splashService?.visible() ?? true);
  }

  get isFading(): boolean {
    return this.fading !== undefined ? this.fading : (this.splashService?.fading() ?? false);
  }

  get currentProgress(): number {
    return this.progress !== undefined ? this.progress : (this.splashService?.progress() ?? 0);
  }

  get currentStatus(): string {
    return this.status !== undefined ? this.status : (this.splashService?.status() ?? '');
  }

  get isError(): boolean {
    return this.error !== undefined ? this.error : (this.splashService?.error() ?? false);
  }

  ngAfterViewInit() {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.emitRevealed();
      return;
    }
    this.fallbackTimer = setTimeout(() => this.emitRevealed(), 6000);
  }

  onRevealAnimationEnd(event: AnimationEvent) {
    if (!event.animationName.endsWith('kmd-splash-reveal')) return;
    if (this.holdTimer !== null) clearTimeout(this.holdTimer);
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      this.emitRevealed();
      if (!this.isVisible || this.isFading) return;

      this.logoFading.set(true);
      if (this.restartTimer !== null) clearTimeout(this.restartTimer);
      this.restartTimer = setTimeout(() => {
        this.restartTimer = null;
        if (!this.isVisible || this.isFading) return;
        this.logoFading.set(false);
        this.animationCycle.update((c) => c + 1);
      }, SplashComponent.LOGO_FADE_MS);
    }, SplashComponent.HOLD_AFTER_REVEAL_MS);
  }

  ngOnDestroy() {
    if (this.fallbackTimer !== null) clearTimeout(this.fallbackTimer);
    if (this.holdTimer !== null) clearTimeout(this.holdTimer);
    if (this.restartTimer !== null) clearTimeout(this.restartTimer);
  }

  private emitRevealed() {
    if (this.emitted) return;
    this.emitted = true;
    if (this.fallbackTimer !== null) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.splashService?.markRevealed();
    this.revealed.emit();
  }
}
