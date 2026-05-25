import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, catchError, throwError, tap } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class StockService {
  private baseStockUrl = 'http://localhost:3000/api/stocks';
  private basePortfolioUrl = 'http://localhost:3000/api/portfolio';

  private stocksSubject = new BehaviorSubject<any[]>([]);
  public stocks$ = this.stocksSubject.asObservable();
  private portfolioSubject = new BehaviorSubject<any | null>(null);
  public portfolio$ = this.portfolioSubject.asObservable();
  private transactionsSubject = new BehaviorSubject<any[] | null>(null);
  public transactions$ = this.transactionsSubject.asObservable();
  private pollingInterval: any = null;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  // Start polling stock prices from the API
  public startPolling(ms: number = 5000) {
    if (this.pollingInterval) return;

    const fetchStocks = () => {
      this.getStocks().subscribe({
        next: (data) => this.stocksSubject.next(data),
        error: (err) => console.error('Failed to poll stocks:', err)
      });
    };

    fetchStocks(); // Fetch immediately
    this.pollingInterval = setInterval(fetchStocks, ms);
  }

  // Stop polling
  public stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  // Get all monitorable stocks
  public getStocks(): Observable<any[]> {
    return this.http.get<any[]>(this.baseStockUrl).pipe(
      catchError(this.handleError)
    );
  }

  // Get detail info for a single stock (including history array)
  public getStockDetail(symbol: string): Observable<any> {
    return this.http.get<any>(`${this.baseStockUrl}/${symbol}`).pipe(
      catchError(this.handleError)
    );
  }

  // Get current user holdings and summary
  public getPortfolio(): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    return this.http.get<any>(this.basePortfolioUrl, { headers }).pipe(
      tap((data) => this.portfolioSubject.next(data)),
      catchError(this.handleError)
    );
  }

  // Buy shares of a stock
  public buyStock(symbol: string, quantity: number): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    return this.http.post<any>(`${this.basePortfolioUrl}/buy`, { symbol, quantity }, { headers }).pipe(
      catchError(this.handleError)
    );
  }

  // Sell shares of a stock
  public sellStock(symbol: string, quantity: number): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    return this.http.post<any>(`${this.basePortfolioUrl}/sell`, { symbol, quantity }, { headers }).pipe(
      catchError(this.handleError)
    );
  }

  // Get user transaction history
  public getTransactions(): Observable<any[]> {
    const headers = this.authService.getAuthHeaders();
    return this.http.get<any[]>(`${this.basePortfolioUrl}/transactions`, { headers }).pipe(
      tap((data) => this.transactionsSubject.next(data)),
      catchError(this.handleError)
    );
  }

  // Error handling
  private handleError(error: any) {
    let errorMessage = 'An error occurred while calling the stock API';
    if (error.error && error.error.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    return throwError(() => new Error(errorMessage));
  }
}
