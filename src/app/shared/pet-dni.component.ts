import { Component, Input, OnChanges } from '@angular/core';
import * as QRCode from 'qrcode';
import { Pet } from '../models/clinic.models';

@Component({
  selector: 'vc-pet-dni',
  template: `
  <article class="dni-card" *ngIf="pet as p" [class.dni-card-compact]="compact" [attr.aria-label]="'DNI digital de ' + p.name">
    <header class="dni-head" *ngIf="!compact">
      <div class="dni-brand"><span class="brand-mark">✚</span> VetCare</div>
      <div class="dni-title">DNI DIGITAL DE MASCOTA<small>Documento de identificación veterinaria</small></div>
    </header>
    <div class="dni-body" *ngIf="!compact">
      <vc-pet-photo class="dni-photo" [pet]="p" [compact]="true"></vc-pet-photo>
      <dl class="dni-data">
        <div class="dni-wide"><dt>Nombre</dt><dd class="dni-name">{{ p.name }}</dd></div>
        <div><dt>Especie</dt><dd>{{ p.species }}</dd></div>
        <div><dt>Raza</dt><dd>{{ p.breed || 'No indicada' }}</dd></div>
        <div><dt>Sexo</dt><dd>{{ p.sex }}</dd></div>
        <div><dt>Edad al registro</dt><dd>{{ p.age }} {{ p.age === 1 ? 'año' : 'años' }}</dd></div>
        <div class="dni-wide"><dt>Persona responsable</dt><dd>{{ p.owner.fullName }} · {{ p.owner.phone }}</dd></div>
      </dl>
      <div class="dni-qr"><ng-container *ngTemplateOutlet="qrContent; context: { $implicit: p, size: 112 }"></ng-container></div>
    </div>
    <div class="dni-compact-body" *ngIf="compact">
      <span class="dni-compact-icon" aria-hidden="true">
        <svg viewBox="0 0 64 72"><path class="dni-shield" d="M32 3 57 12v19c0 17-10 29-25 37C17 60 7 48 7 31V12L32 3Z"/><g class="dni-paw"><ellipse cx="32" cy="43" rx="9" ry="7"/><ellipse cx="20" cy="32" rx="3.5" ry="5"/><ellipse cx="28" cy="25" rx="3.5" ry="5"/><ellipse cx="37" cy="25" rx="3.5" ry="5"/><ellipse cx="45" cy="32" rx="3.5" ry="5"/></g></svg>
      </span>
      <div class="dni-compact-code"><strong>DNI Digital</strong><span>{{ p.digitalId.code }}</span></div>
      <div class="dni-qr dni-qr-compact"><ng-container *ngTemplateOutlet="qrContent; context: { $implicit: p, size: 72 }"></ng-container></div>
    </div>
    <footer class="dni-foot" *ngIf="!compact">
      <div><small>N.º DE DNI</small><strong class="dni-code">{{ p.digitalId.code }}</strong></div>
      <div><small>EMITIDO</small><strong>{{ p.digitalId.issuedAt | date:'dd/MM/yyyy' }}</strong></div>
    </footer>
    <ng-template #qrContent let-currentPet let-size="size">
      <img *ngIf="qr; else qrUnavailable" [src]="qr" [alt]="'Código QR protegido para el DNI ' + currentPet.digitalId.code" [width]="size" [height]="size">
      <ng-template #qrUnavailable><span class="dni-qr-pending">{{ qrError ? 'QR no disponible' : 'Generando QR…' }}</span></ng-template>
    </ng-template>
  </article>`,
  styles: [`
    .dni-card-compact {
      display: block;
      margin: 0;
      border-radius: 12px;
      box-shadow: none;
      border: 0;
      color: #fff;
      background: linear-gradient(110deg, #006b61, #0ba98e);
    }

    .dni-compact-body {
      display: grid;
      grid-template-columns: 58px minmax(0, 1fr) 74px;
      align-items: center;
      gap: 14px;
      padding: 10px 14px;
      min-height: 104px;
    }

    .dni-compact-icon {
      display: grid;
      width: 56px;
      height: 64px;
      place-items: center;
      color: #fff;
    }

    .dni-compact-icon svg {
      display: block;
      width: 54px;
      height: 60px;
    }

    .dni-shield {
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 3;
    }

    .dni-paw {
      fill: currentColor;
    }

    .dni-compact-code {
      display: grid;
      gap: 6px;
      min-width: 0;
    }

    .dni-compact-code strong {
      color: #e7fff8;
      font-size: 16px;
      font-weight: 700;
    }

    .dni-compact-code span {
      overflow-wrap: anywhere;
      color: #fff;
      font-family: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
      font-size: clamp(13px, 1.5vw, 19px);
      font-weight: 800;
      letter-spacing: .5px;
    }

    .dni-qr-compact {
      width: 72px;
      height: 72px;
      border: 0;
    }

    @media (max-width: 440px) {
      .dni-compact-body {
        grid-template-columns: 40px minmax(0, 1fr) 58px;
        gap: 8px;
        padding: 9px;
        min-height: 80px;
      }

      .dni-compact-icon {
        width: 38px;
        height: 44px;
      }

      .dni-compact-icon svg {
        width: 38px;
        height: 44px;
      }

      .dni-compact-code strong {
        font-size: 13px;
      }

      .dni-compact-code span {
        font-size: 12px;
      }

      .dni-qr-compact {
        width: 58px;
        height: 58px;
      }
    }
  `]
})
export class PetDniComponent implements OnChanges {
  @Input() pet: Pet | null = null;
  @Input() compact = false;
  qr = '';
  qrError = false;

  async ngOnChanges(): Promise<void> {
    this.qr = '';
    this.qrError = false;
    const pet = this.pet;
    if (!pet) return;
    const payload = new URL(`/app/mascotas/${encodeURIComponent(pet.id)}`, window.location.origin).toString();
    try {
      const url = await QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 1, width: 224 });
      if (this.pet === pet) this.qr = url;
    } catch {
      if (this.pet === pet) this.qrError = true;
    }
  }
}
