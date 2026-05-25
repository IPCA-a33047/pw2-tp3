import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { StockService } from '../../services/stock.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-market',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './market.component.html',
  styleUrls: ['./market.component.css']
})
export class MarketComponent implements OnInit, OnDestroy {
  stocks: any[] = [];
  filteredStocks: any[] = [];
  sectors: string[] = [];

  // Search & Filter
  searchText = '';
  selectedSector = 'All';
  Math = Math;

  // Details & Buy Panel
  selectedStock: any = null;
  buyQuantity: number | null = null;
  isBuying = false;
  buySuccess = '';
  buyError = '';

  // Track previous prices to determine flash color
  previousPrices: { [symbol: string]: number } = {};
  flashStates: { [symbol: string]: 'up' | 'down' | '' } = {};

  // Chart configuration
  chartPoints = '';
  chartFillPath = '';
  chartMinPrice = 0;
  chartMaxPrice = 0;

  private subscriptions = new Subscription();
  private detailInterval: any = null;

  constructor(
    private stockService: StockService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // 1. Subscribe to live stocks
    const stockSub = this.stockService.stocks$.subscribe(data => {
      if (data && data.length > 0) {
        // Run blink/flash checks
        this.updateFlashStates(data);

        this.stocks = data;
        this.applyFilters();

        // Extract unique sectors
        this.sectors = ['All', ...new Set(data.map(s => s.sector))];

        // If the selected stock is open, update its current data to match the ticker
        if (this.selectedStock) {
          const currentTick = data.find(s => s.symbol === this.selectedStock.symbol);
          if (currentTick) {
            // Update current price & change
            this.selectedStock.price = currentTick.price;
            this.selectedStock.change = currentTick.change;

            // Re-fetch details occasionally to update the chart history,
            // or we can manually append the new price to selectedStock.history
            if (this.selectedStock.history && this.selectedStock.history[this.selectedStock.history.length - 1] !== currentTick.price) {
              this.selectedStock.history.push(currentTick.price);
              if (this.selectedStock.history.length > 30) {
                this.selectedStock.history.shift();
              }
              this.generateChartData();
            }
          }
        }
      }
    });
    this.subscriptions.add(stockSub);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.stopDetailPolling();
  }

  // Flash blink state controller
  updateFlashStates(newStocks: any[]): void {
    for (let stock of newStocks) {
      const prevPrice = this.previousPrices[stock.symbol];
      if (prevPrice !== undefined && prevPrice !== stock.price) {
        this.flashStates[stock.symbol] = stock.price > prevPrice ? 'up' : 'down';

        // Clear flash animation state after 1 second
        const symbol = stock.symbol;
        setTimeout(() => {
          this.flashStates[symbol] = '';
        }, 1000);
      }
      this.previousPrices[stock.symbol] = stock.price;
    }
  }

  applyFilters(): void {
    this.filteredStocks = this.stocks.filter(stock => {
      const matchesSearch = stock.symbol.toLowerCase().includes(this.searchText.toLowerCase()) ||
                            stock.name.toLowerCase().includes(this.searchText.toLowerCase());
      const matchesSector = this.selectedSector === 'All' || stock.sector === this.selectedSector;
      return matchesSearch && matchesSector;
    });
  }

  selectSector(sector: string): void {
    this.selectedSector = sector;
    this.applyFilters();
  }

  selectStock(stock: any): void {
    this.buyError = '';
    this.buySuccess = '';
    this.buyQuantity = null;
    this.stopDetailPolling();

    // Fetch full stock detail (which returns full history array)
    this.stockService.getStockDetail(stock.symbol).subscribe({
      next: (detail) => {
        this.selectedStock = detail;
        this.generateChartData();
        this.startDetailPolling(detail.symbol);
      },
      error: (err) => {
        console.error('Error fetching stock details:', err);
      }
    });
  }

  startDetailPolling(symbol: string): void {
    this.detailInterval = setInterval(() => {
      this.stockService.getStockDetail(symbol).subscribe({
        next: (detail) => {
          if (this.selectedStock && this.selectedStock.symbol === symbol) {
            this.selectedStock.history = detail.history;
            this.selectedStock.price = detail.price;
            this.selectedStock.change = detail.change;
            this.generateChartData();
          }
        }
      });
    }, 5000);
  }

  stopDetailPolling(): void {
    if (this.detailInterval) {
      clearInterval(this.detailInterval);
      this.detailInterval = null;
    }
  }

  closeDetails(): void {
    this.selectedStock = null;
    this.stopDetailPolling();
  }

  // Generates coordinate points for SVG chart
  generateChartData(): void {
    if (!this.selectedStock || !this.selectedStock.history || this.selectedStock.history.length === 0) {
      this.chartPoints = '';
      this.chartFillPath = '';
      return;
    }

    const history = this.selectedStock.history;
    const width = 600;
    const height = 260;
    const padding = 20;

    const prices = [...history];
    const maxPrice = Math.max(...prices);
    const minPrice = Math.min(...prices);

    // Buffer padding so line doesn't clip top/bottom
    const priceDiff = maxPrice - minPrice;
    const yMin = minPrice - (priceDiff * 0.1 || 1);
    const yMax = maxPrice + (priceDiff * 0.1 || 1);

    this.chartMinPrice = minPrice;
    this.chartMaxPrice = maxPrice;

    const points: string[] = [];
    const stepX = (width - padding * 2) / (prices.length - 1);

    for (let i = 0; i < prices.length; i++) {
      const x = padding + i * stepX;
      // Flip Y since SVG y=0 is at the top
      const y = height - padding - ((prices[i] - yMin) / (yMax - yMin)) * (height - padding * 2);
      points.push(`${x},${y}`);
    }

    this.chartPoints = points.join(' ');

    // Generate fill path for gradient underneath the line
    if (points.length > 0) {
      const firstPoint = points[0].split(',');
      const lastPoint = points[points.length - 1].split(',');
      this.chartFillPath = `M ${firstPoint[0]},${height - padding} L ${points.map(p => p).join(' L ')} L ${lastPoint[0]},${height - padding} Z`;
    }
  }

  buyStock(): void {
    if (!this.selectedStock || !this.buyQuantity || this.buyQuantity <= 0) {
      this.buyError = 'Insira uma quantidade de ações válida.';
      return;
    }

    this.isBuying = true;
    this.buyError = '';
    this.buySuccess = '';

    this.stockService.buyStock(this.selectedStock.symbol, this.buyQuantity).subscribe({
      next: (res) => {
        this.isBuying = false;
        this.buySuccess = `Comprado! ${this.buyQuantity} ações de ${this.selectedStock.symbol} adquiridas com sucesso.`;
        this.buyQuantity = null;

        // Refresh global user details (balance)
        this.authService.loadCurrentUser().subscribe();
        // Trigger immediate portfolio refresh so holdings/transactions update in UI
        this.stockService.getPortfolio().subscribe({ next: () => {}, error: () => {} });
        // Also refresh transaction history so Transactions view updates immediately
        this.stockService.getTransactions().subscribe({ next: () => {}, error: () => {} });
      },
      error: (err) => {
        this.isBuying = false;
        this.buyError = err.message || 'Falha ao processar ordem de compra.';
      }
    });
  }

  // Calculate estimated order value
  getEstimatedValue(): number {
    if (!this.selectedStock || !this.buyQuantity) return 0;
    return this.selectedStock.price * this.buyQuantity;
  }
}
