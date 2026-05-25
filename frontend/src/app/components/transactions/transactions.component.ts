import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StockService } from '../../services/stock.service';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transactions.component.html',
  styleUrls: ['./transactions.component.css']
})
export class TransactionsComponent implements OnInit, OnDestroy {
  transactions: any[] = [];
  filteredTransactions: any[] = [];

  // Filters
  searchText = '';
  selectedType = 'ALL';

  isLoading = false;
  private subscriptions: any[] = [];

  constructor(private stockService: StockService) {}

  ngOnInit(): void {
    // Initial load
    this.loadTransactions();

    // Subscribe to shared transactions updates
    const sub = this.stockService.transactions$.subscribe(data => {
      if (data) {
        this.transactions = data;
        this.applyFilters();
        this.isLoading = false;
      }
    });
    this.subscriptions.push(sub);
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(s => s.unsubscribe && s.unsubscribe());
  }

  loadTransactions(): void {
    this.isLoading = true;
    this.stockService.getTransactions().subscribe({
      next: (data) => {
        this.transactions = data;
        this.applyFilters();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching transactions:', err);
        this.isLoading = false;
      }
    });
  }

  applyFilters(): void {
    this.filteredTransactions = this.transactions.filter(tx => {
      const matchesSearch = tx.symbol.toLowerCase().includes(this.searchText.toLowerCase());
      const matchesType = this.selectedType === 'ALL' || tx.type === this.selectedType;
      return matchesSearch && matchesType;
    });
  }

  selectType(type: string): void {
    this.selectedType = type;
    this.applyFilters();
  }
}
