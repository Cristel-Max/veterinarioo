import { Pipe, PipeTransform } from '@angular/core';

/** Muestra la edad de una mascota con la unidad correcta: "Menos de 1 año", "1 año", "3 años". */
@Pipe({ name: 'petAge' })
export class PetAgePipe implements PipeTransform {
  transform(years: number | null | undefined): string {
    if (years === null || years === undefined) return 'Sin dato';
    if (years < 1) return 'Menos de 1 año';
    return years === 1 ? '1 año' : `${years} años`;
  }
}
