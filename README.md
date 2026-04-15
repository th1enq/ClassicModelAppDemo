# ClassicModels Go App

Ứng dụng full-stack gồm:

- Backend Go phục vụ REST API.
- Frontend HTML/CSS/JavaScript thuần.
- Kết nối MySQL tới cơ sở dữ liệu `classicmodels`.

## Yêu cầu

- Go 1.25+
- MySQL đang chạy và đã import schema/data `classicmodels`

## Cấu hình

Thiết lập biến môi trường nếu cần:

```bash
export MYSQL_USER='root'
export MYSQL_PASSWORD=''
export MYSQL_HOST='127.0.0.1'
export MYSQL_PORT='3306'
export MYSQL_DB='classicmodels'
export APP_ADDR=':8080'
```

Hoặc dùng một biến duy nhất:

```bash
export MYSQL_DSN='user:password@tcp(127.0.0.1:3306)/classicmodels?parseTime=true'
```

## Chạy ứng dụng

```bash
go mod tidy
go run ./cmd/server
```

Mở trình duyệt tại `http://localhost:8080`.

## Khắc phục lỗi MySQL `Error 1045`

Nếu gặp lỗi kiểu `Access denied for user 'root'@'172.17.0.1'`, tài khoản hiện tại chưa có quyền truy cập từ host đó. Nên tạo user riêng cho ứng dụng:

```sql
CREATE USER 'classic_app'@'%' IDENTIFIED BY 'classic_app_password';
GRANT ALL PRIVILEGES ON classicmodels.* TO 'classic_app'@'%';
FLUSH PRIVILEGES;
```

Sau đó cấu hình:

```bash
export MYSQL_USER='classic_app'
export MYSQL_PASSWORD='classic_app_password'
```

## API chính

- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/products?limit=20`
- `GET /api/customers?limit=20`
- `GET /api/orders?limit=20`
