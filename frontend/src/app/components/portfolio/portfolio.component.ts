import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { StockService } from '../../services/stock.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './portfolio.component.html',
  styleUrls: ['./portfolio.component.css']
})
export class PortfolioComponent implements OnInit, OnDestroy {
  currentUser: any = null;
  holdings: any[] = [];
  portfolioSummary: any = {
    totalPortfolioValue: 0,
    totalInvestedValue: 0,
    totalProfitLoss: 0,
    totalProfitLossPercent: 0
  };

  // Trade Modal Control
  selectedHolding: any = null;
  tradeType: 'BUY' | 'SELL' = 'BUY';
  tradeQuantity: number | null = null;
  isTrading = false;
  tradeSuccess = '';
  tradeError = '';

  // Track previous prices to determine flash color
  previousPrices: { [symbol: string]: number } = {};
  flashStates: { [symbol: string]: 'up' | 'down' | '' } = {};

  Math = Math;
  private subscriptions = new Subscription();
  private portfolioInterval: any = null;

  constructor(
    private stockService: StockService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // 1. Subscribe to User Profile
    const userSub = this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
    });
    this.subscriptions.add(userSub);

    // 2. Load portfolio and start interval
    this.loadPortfolioData();
    this.portfolioInterval = setInterval(() => {
      this.loadPortfolioData();
    }, 5000);

    // 2b. Subscribe to immediate portfolio updates (e.g., after a buy from Market)
    const portfolioSub = this.stockService.portfolio$.subscribe(data => {
      if (data) {
        this.holdings = data.holdings;
        this.portfolioSummary = data.summary;
      }
    });
    this.subscriptions.add(portfolioSub);

    // 3. Subscribe to live stocks to determine flashing of prices
    const stockSub = this.stockService.stocks$.subscribe(stocks => {
      if (stocks && stocks.length > 0) {
        this.updateFlashStates(stocks);
      }
    });
    this.subscriptions.add(stockSub);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    if (this.portfolioInterval) {
      clearInterval(this.portfolioInterval);
    }
  }

  loadPortfolioData(): void {
    if (!this.currentUser) return;
    this.stockService.getPortfolio().subscribe({
      next: (data) => {
        this.holdings = data.holdings;
        this.portfolioSummary = data.summary;
      },
      error: (err) => {
        console.error('Error fetching portfolio data:', err);
      }
    });
  }

  updateFlashStates(newStocks: any[]): void {
    for (let holding of this.holdings) {
      const liveStock = newStocks.find(s => s.symbol === holding.symbol);
      if (liveStock) {
        const prevPrice = this.previousPrices[holding.symbol];
        if (prevPrice !== undefined && prevPrice !== liveStock.price) {
          this.flashStates[holding.symbol] = liveStock.price > prevPrice ? 'up' : 'down';

          const symbol = holding.symbol;
          setTimeout(() => {
            this.flashStates[symbol] = '';
          }, 1000);
        }
        this.previousPrices[holding.symbol] = liveStock.price;
      }
    }
  }

  openTradeModal(holding: any, type: 'BUY' | 'SELL'): void {
    this.selectedHolding = holding;
    this.tradeType = type;
    this.tradeQuantity = null;
    this.tradeError = '';
    this.tradeSuccess = '';
  }

  closeTradeModal(): void {
    this.selectedHolding = null;
  }

  executeTrade(): void {
    if (!this.selectedHolding || !this.tradeQuantity || this.tradeQuantity <= 0) {
      this.tradeError = 'Insira uma quantidade de ações válida.';
      return;
    }

    this.isTrading = true;
    this.tradeError = '';
    this.tradeSuccess = '';

    const symbol = this.selectedHolding.symbol;
    const quantity = this.tradeQuantity;

    const tradeAction = this.tradeType === 'BUY'
      ? this.stockService.buyStock(symbol, quantity)
      : this.stockService.sellStock(symbol, quantity);

    tradeAction.subscribe({
      next: (res) => {
        this.isTrading = false;
        const actionLabel = this.tradeType === 'BUY' ? 'compradas' : 'vendidas';
        this.tradeSuccess = `Sucesso! ${quantity} ações de ${symbol} foram ${actionLabel}.`;
        this.tradeQuantity = null;

        // Refresh local portfolio data and user cash balance
        this.loadPortfolioData();
        this.authService.loadCurrentUser().subscribe();

        // Auto-close modal after 2 seconds
        setTimeout(() => {
          this.closeTradeModal();
        }, 1500);
      },
      error: (err) => {
        this.isTrading = false;
        this.tradeError = err.message || 'Erro ao executar transação.';
      }
    });
  }

  getEstimatedValue(): number {
    if (!this.selectedHolding || !this.tradeQuantity) return 0;
    return this.selectedHolding.currentPrice * this.tradeQuantity;
  }
}
