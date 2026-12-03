import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { UsersComponent } from './users.component';

@NgModule({
  declarations: [UsersComponent],
  imports: [SharedModule, FormsModule, ReactiveFormsModule, RouterModule.forChild([{ path: '', component: UsersComponent }])]
})
export class UsersModule {}
