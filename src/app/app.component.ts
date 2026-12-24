import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  homeUrl: string = 'https://mis.bdjobs.com/mis/';

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const user = params['user'] || '';
      const id = params['id'] || params['Id'] || '';

      if (user && id) {
        this.homeUrl = `https://mis.bdjobs.com/mis/SupportCRM/checkUserStatus.asp?user=${user}&Id=${id}`;
      } else {
        this.homeUrl = 'https://mis.bdjobs.com/mis/';
      }
    });
  }
}
