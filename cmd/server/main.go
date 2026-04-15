package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"classicmodels-app/internal/config"
	"classicmodels-app/internal/database"
	"classicmodels-app/internal/handlers"
)

func main() {
	cfg := config.Load()

	db, err := database.Open(cfg.DSN)
	if err != nil {
		log.Fatalf("open database: %v", err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		log.Fatalf("extract sql db: %v", err)
	}
	defer sqlDB.Close()

	repository := database.NewRepository(db)
	handler, err := handlers.NewServer(cfg, repository)
	if err != nil {
		log.Fatalf("create server: %v", err)
	}

	srv := &http.Server{
		Addr:              cfg.Address,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		log.Printf("listening on %s", cfg.Address)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := shutdown(ctx, srv, sqlDB); err != nil {
		log.Printf("shutdown error: %v", err)
	}
}

func shutdown(ctx context.Context, srv *http.Server, db interface{ Close() error }) error {
	var shutdownErr error

	if err := srv.Shutdown(ctx); err != nil {
		shutdownErr = err
	}

	if err := db.Close(); err != nil && shutdownErr == nil {
		shutdownErr = err
	}

	return shutdownErr
}
