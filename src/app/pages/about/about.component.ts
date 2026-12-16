import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './about.component.html'
})
export class AboutComponent implements OnInit {
  route = inject(ActivatedRoute);

  activeSection = signal<'story' | 'shipping' | 'refund' | 'privacy' | 'terms'>('story');

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const section = params.get('section');
      if (this.isPolicySection(section)) {
        this.activeSection.set(section);
      }
    });
  }

  private isPolicySection(section: string | null): section is 'shipping' | 'refund' | 'privacy' | 'terms' {
    return section === 'shipping' || section === 'refund' || section === 'privacy' || section === 'terms';
  }

  setSection(sec: 'story' | 'shipping' | 'refund' | 'privacy' | 'terms'): void {
    this.activeSection.set(sec);
  }
}
