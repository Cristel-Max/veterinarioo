import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { SiteEditorComponent } from './site-editor.component';

@NgModule({
  declarations: [SiteEditorComponent],
  imports: [SharedModule, FormsModule, RouterModule.forChild([{ path: '', component: SiteEditorComponent }])]
})
export class SiteEditorModule {}
