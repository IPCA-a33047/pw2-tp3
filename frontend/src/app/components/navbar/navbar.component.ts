import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { StockService } from '../../services/stock.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css']
})
export class NavbarComponent implements OnInit, OnDestroy {
  currentUser: any = null;
  tickerStocks: any[] = [];
  Math = Math;
  
  private authSubscription!: Subscription;
  private stockSubscription!: Subscription;

  constructor(
    private authService: AuthService,
    private stockService: StockService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Subscribe to auth state
    this.authSubscription = this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      if (user) {
        // Start polling stocks when user is logged in
        this.stockService.startPolling(5000);
      } else {
        // Stop polling stocks if logged out
        this.stockService.stopPolling();
      }
    });

    // Subscribe to stock list for live ticker updates
    this.stockSubscription = this.stockService.stocks$.subscribe(stocks => {
      this.tickerStocks = stocks;
    });
  }

  ngOnDestroy(): void {
    if (this.authSubscription) this.authSubscription.unsubscribe();
    if (this.stockSubscription) this.stockSubscription.unsubscribe();
    this.stockService.stopPolling();
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
