import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-register',
  template: '',
  standalone: true,
})
export class RegisterComponent {
  constructor(router: Router) {
    router.navigate(['/login'], { replaceUrl: true });
  }
}
