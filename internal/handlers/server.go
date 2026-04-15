package handlers

import (
	"context"
	"encoding/json"
	"html/template"
	"net/http"
	"path/filepath"
	"strconv"
	"time"

	"classicmodels-app/internal/config"
	"classicmodels-app/internal/database"
	"classicmodels-app/internal/models"
)

type Server struct {
	config     config.Config
	repository *database.Repository
	templates  *template.Template
}

func NewServer(cfg config.Config, repo *database.Repository) (http.Handler, error) {
	tmpl, err := template.ParseFiles(filepath.Join("web", "templates", "index.html"))
	if err != nil {
		return nil, err
	}

	server := &Server{
		config:     cfg,
		repository: repo,
		templates:  tmpl,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/", server.index)
	mux.HandleFunc("/api/health", server.health)
	mux.HandleFunc("/api/dashboard", server.dashboard)
	mux.HandleFunc("/api/products", server.products)
	mux.HandleFunc("/api/customers", server.customers)
	mux.HandleFunc("/api/orders", server.orders)
	mux.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.Dir(filepath.Join("web", "static")))))

	return loggingMiddleware(mux), nil
}

func (s *Server) index(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" {
		http.NotFound(w, r)
		return
	}

	data := map[string]string{
		"Address": s.config.Address,
	}

	if err := s.templates.ExecuteTemplate(w, "index.html", data); err != nil {
		http.Error(w, "failed to render page", http.StatusInternalServerError)
	}
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status": "ok",
		"time":   time.Now().Format(time.RFC3339),
	})
}

func (s *Server) dashboard(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	stats, err := s.repository.Stats(ctx)
	if err != nil {
		writeError(w, err)
		return
	}

	products, err := s.repository.TopProducts(ctx, 8)
	if err != nil {
		writeError(w, err)
		return
	}

	customers, err := s.repository.TopCustomers(ctx, 8)
	if err != nil {
		writeError(w, err)
		return
	}

	orders, err := s.repository.RecentOrders(ctx, 8)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, models.Dashboard{
		Stats:     stats,
		Products:  products,
		Customers: customers,
		Orders:    orders,
	})
}

func (s *Server) products(w http.ResponseWriter, r *http.Request) {
	data, err := s.repository.TopProducts(r.Context(), parseLimit(r, 20))
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, data)
}

func (s *Server) customers(w http.ResponseWriter, r *http.Request) {
	data, err := s.repository.TopCustomers(r.Context(), parseLimit(r, 20))
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, data)
}

func (s *Server) orders(w http.ResponseWriter, r *http.Request) {
	data, err := s.repository.RecentOrders(r.Context(), parseLimit(r, 20))
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, data)
}

func parseLimit(r *http.Request, fallback int) int {
	value := r.URL.Query().Get("limit")
	if value == "" {
		return fallback
	}

	limit, err := strconv.Atoi(value)
	if err != nil || limit <= 0 || limit > 100 {
		return fallback
	}

	return limit
}

func writeError(w http.ResponseWriter, err error) {
	writeJSON(w, http.StatusInternalServerError, map[string]string{
		"error": err.Error(),
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithCancel(r.Context())
		defer cancel()
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
