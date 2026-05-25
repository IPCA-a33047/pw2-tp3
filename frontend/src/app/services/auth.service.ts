import { Injectable, signal, computed } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, tap, catchError, throwError, of } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:3000/api/auth';
  
  // Use BehaviorSubject to track the current logged-in user
  private currentUserSubject = new BehaviorSubject<any>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {
    this.checkTokenAndLoadUser();
  }

  // Check if a token exists and load the user profile
  private checkTokenAndLoadUser() {
    const token = this.getToken();
    if (token) {
      this.loadCurrentUser().subscribe({
        error: () => this.logout() // Clear invalid token
      });
    }
  }

  // Get current user value
  public get currentUserValue() {
    return this.currentUserSubject.value;
  }

  // Check if user is authenticated
  public get isAuthenticated(): boolean {
    return !!this.currentUserSubject.value;
  }

  // Get HTTP headers with bearer token
  public getAuthHeaders(): HttpHeaders {
    const token = this.getToken();
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }

  // Save token to localStorage
  public saveToken(token: string) {
    localStorage.setItem('stocksphere_token', token);
  }

  // Get token from localStorage
  public getToken(): string | null {
    return localStorage.getItem('stocksphere_token');
  }

  // Register new user
  public register(username: string, email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/register`, { username, email, password }).pipe(
      tap(res => {
        if (res && res.token) {
          this.saveToken(res.token);
          this.currentUserSubject.next(res.user);
        }
      }),
      catchError(this.handleError)
    );
  }

  // Login existing user
  public login(email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/login`, { email, password }).pipe(
      tap(res => {
        if (res && res.token) {
          this.saveToken(res.token);
          this.currentUserSubject.next(res.user);
        }
      }),
      catchError(this.handleError)
    );
  }

  // Load current user profile from server
  public loadCurrentUser(): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get<any>(`${this.apiUrl}/me`, { headers }).pipe(
      tap(user => {
        this.currentUserSubject.next(user);
      }),
      catchError(err => {
        this.logout();
        return throwError(() => err);
      })
    );
  }

  // Deposit funds
  public depositFunds(amount: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.post<any>(`${this.apiUrl}/deposit`, { amount }, { headers }).pipe(
      tap(res => {
        const user = this.currentUserSubject.value;
        if (user) {
          this.currentUserSubject.next({
            ...user,
            balance: res.balance
          });
        }
      }),
      catchError(this.handleError)
    );
  }

  // Logout user
  public logout() {
    localStorage.removeItem('stocksphere_token');
    this.currentUserSubject.next(null);
  }

  // Error handling
  private handleError(error: any) {
    let errorMessage = 'An unknown error occurred';
    if (error.error && error.error.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    return throwError(() => new Error(errorMessage));
  }
}
