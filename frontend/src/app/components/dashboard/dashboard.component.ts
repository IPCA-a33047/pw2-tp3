import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { StockService } from '../../services/stock.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, OnDestroy {
  currentUser: any = null;
  portfolioSummary: any = {
    totalPortfolioValue: 0,
    totalInvestedValue: 0,
    totalProfitLoss: 0,
    totalProfitLossPercent: 0
  };
  holdings: any[] = [];
  topGainers: any[] = [];
  topLosers: any[] = [];

  netWorth = 0;
  depositAmount: number | null = null;
  isDepositing = false;
  depositSuccess = false;
  depositError = '';

  private subscriptions = new Subscription();

  constructor(
    private authService: AuthService,
    private stockService: StockService
  ) {}

  ngOnInit(): void {
    // 1. Subscribe to User Profile
    const userSub = this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      this.calculateNetWorth();
      // If a user just became available (e.g., after login), immediately load portfolio
      if (this.currentUser) {
        this.loadPortfolio();
      }
    });
    this.subscriptions.add(userSub);

    // 2. Poll Portfolio Data (independent of stocks list)
    this.loadPortfolio();

    // Set up timer to refresh portfolio holdings to match simulated price updates
    const portfolioInterval = setInterval(() => {
      this.loadPortfolio();
    }, 5000);

    // 3. Subscribe to Real-Time Stocks stream to get top gainers and losers
    const stockSub = this.stockService.stocks$.subscribe(stocks => {
      if (stocks && stocks.length > 0) {
        // Sort by change percentage
        const sorted = [...stocks].sort((a, b) => b.change - a.change);
        this.topGainers = sorted.slice(0, 3);
        this.topLosers = sorted.slice(-3).reverse(); // Worst 3 in reverse order (worst first)
      }
    });
    this.subscriptions.add(stockSub);

    // Clean up interval on destroy
    this.subscriptions.add({
      unsubscribe: () => clearInterval(portfolioInterval)
    });
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  loadPortfolio(): void {
    if (!this.currentUser) return;
    this.stockService.getPortfolio().subscribe({
      next: (data) => {
        this.portfolioSummary = data.summary;
        this.holdings = data.holdings;
        this.calculateNetWorth();
      },
      error: (err) => {
        console.error('Error fetching portfolio:', err);
      }
    });
  }

  calculateNetWorth(): void {
    if (this.currentUser) {
      this.netWorth = this.currentUser.balance + this.portfolioSummary.totalPortfolioValue;
    }
  }

  depositFunds(): void {
    if (!this.depositAmount || this.depositAmount <= 0) {
      this.depositError = 'Insira um valor positivo para depositar.';
      return;
    }

    this.isDepositing = true;
    this.depositError = '';
    this.depositSuccess = false;

    this.authService.depositFunds(this.depositAmount).subscribe({
      next: (res) => {
        this.isDepositing = false;
        this.depositSuccess = true;
        this.depositAmount = null;
        this.calculateNetWorth();

        // Hide success message after 3 seconds
        setTimeout(() => {
          this.depositSuccess = false;
        }, 3000);
      },
      error: (err) => {
        this.isDepositing = false;
        this.depositError = err.message || 'Erro ao efetuar depósito.';
      }
    });
  }

  // Helper to get asset percentage of net worth
  getHoldingPercentage(holdingValue: number): number {
    return this.netWorth > 0 ? (holdingValue / this.netWorth) * 100 : 0;
  }
}
