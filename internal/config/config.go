package config

import "os"

type Config struct {
	Address string
	DSN     string
}

func Load() Config {
	dsn := os.Getenv("MYSQL_DSN")
	if dsn == "" {
		user := envOrDefault("MYSQL_USER", "root")
		pass := envOrDefault("MYSQL_PASSWORD", "")
		host := envOrDefault("MYSQL_HOST", "127.0.0.1")
		port := envOrDefault("MYSQL_PORT", "3306")
		db := envOrDefault("MYSQL_DB", "classicmodels")

		dsn = user + ":" + pass + "@tcp(" + host + ":" + port + ")/" + db + "?parseTime=true"
	}

	return Config{
		Address: envOrDefault("APP_ADDR", ":8080"),
		DSN:     dsn,
	}
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}

	return fallback
}
