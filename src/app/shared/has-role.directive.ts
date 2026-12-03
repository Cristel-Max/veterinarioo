import { Directive, Input, OnInit, TemplateRef, ViewContainerRef } from '@angular/core';
import { UserRole } from '../models/auth.models';
import { AuthService } from '../services/auth.service';

/** Directiva estructural: muestra el elemento solo si el usuario tiene alguno de los roles indicados. */
@Directive({ selector: '[appHasRole]' })
export class HasRoleDirective implements OnInit {
  @Input('appHasRole') roles: UserRole[] = [];

  constructor(
    private readonly template: TemplateRef<unknown>,
    private readonly container: ViewContainerRef,
    private readonly auth: AuthService) {}

  ngOnInit(): void {
    if (this.auth.hasRole(...this.roles)) this.container.createEmbeddedView(this.template);
  }
}
