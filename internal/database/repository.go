package database

import (
	"context"
	"time"

	"classicmodels-app/internal/models"
	"gorm.io/gorm"
)

type productEntity struct {
	Code        string  `gorm:"column:productCode"`
	Name        string  `gorm:"column:productName"`
	Line        string  `gorm:"column:productLine"`
	Scale       string  `gorm:"column:productScale"`
	Vendor      string  `gorm:"column:productVendor"`
	Quantity    int     `gorm:"column:quantityInStock"`
	BuyPrice    float64 `gorm:"column:buyPrice"`
	MSRP        float64 `gorm:"column:MSRP"`
	Description string  `gorm:"column:productDescription"`
}

func (productEntity) TableName() string {
	return "products"
}

type customerEntity struct {
	Number                 int     `gorm:"column:customerNumber"`
	Name                   string  `gorm:"column:customerName"`
	City                   string  `gorm:"column:city"`
	Country                string  `gorm:"column:country"`
	SalesRepEmployeeNumber *int    `gorm:"column:salesRepEmployeeNumber"`
	CreditLimit            float64 `gorm:"column:creditLimit"`
	ContactFirstName       string  `gorm:"column:contactFirstName"`
	ContactLastName        string  `gorm:"column:contactLastName"`
	Phone                  string  `gorm:"column:phone"`
	AddressLine1           string  `gorm:"column:addressLine1"`
	AddressLine2           string  `gorm:"column:addressLine2"`
}

func (customerEntity) TableName() string {
	return "customers"
}

type employeeEntity struct {
	Number    int    `gorm:"column:employeeNumber"`
	FirstName string `gorm:"column:firstName"`
	LastName  string `gorm:"column:lastName"`
}

func (employeeEntity) TableName() string {
	return "employees"
}

type orderEntity struct {
	Number         int        `gorm:"column:orderNumber"`
	OrderDate      time.Time  `gorm:"column:orderDate"`
	RequiredDate   time.Time  `gorm:"column:requiredDate"`
	ShippedDate    *time.Time `gorm:"column:shippedDate"`
	Status         string     `gorm:"column:status"`
	CustomerNumber int        `gorm:"column:customerNumber"`
}

func (orderEntity) TableName() string {
	return "orders"
}

type paymentEntity struct {
	Amount float64 `gorm:"column:amount"`
}

func (paymentEntity) TableName() string {
	return "payments"
}

type orderDetailEntity struct {
	OrderNumber     int     `gorm:"column:orderNumber"`
	OrderLineNumber int     `gorm:"column:orderLineNumber"`
	QuantityOrdered int     `gorm:"column:quantityOrdered"`
	PriceEach       float64 `gorm:"column:priceEach"`
}

func (orderDetailEntity) TableName() string {
	return "orderdetails"
}

type Repository struct {
	db *gorm.DB
}

func NewRepository(db *gorm.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) query(ctx context.Context) *gorm.DB {
	return r.db.WithContext(ctx)
}

func (r *Repository) Stats(ctx context.Context) (models.Stats, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	var productCount int64
	if err := r.query(ctx).Model(&productEntity{}).Count(&productCount).Error; err != nil {
		return models.Stats{}, err
	}

	var customerCount int64
	if err := r.query(ctx).Model(&customerEntity{}).Count(&customerCount).Error; err != nil {
		return models.Stats{}, err
	}

	var orderCount int64
	if err := r.query(ctx).Model(&orderEntity{}).Count(&orderCount).Error; err != nil {
		return models.Stats{}, err
	}

	var revenue float64
	if err := r.query(ctx).Model(&paymentEntity{}).Select("COALESCE(SUM(amount), 0)").Scan(&revenue).Error; err != nil {
		return models.Stats{}, err
	}

	return models.Stats{ProductCount: int(productCount), CustomerCount: int(customerCount), OrderCount: int(orderCount), Revenue: revenue}, nil
}

func (r *Repository) TopProducts(ctx context.Context, limit int) ([]models.Product, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	rows := make([]productEntity, 0, limit)
	if err := r.query(ctx).Model(&productEntity{}).Order("quantityInStock DESC").Order("productName ASC").Limit(limit).Find(&rows).Error; err != nil {
		return nil, err
	}

	products := make([]models.Product, 0, len(rows))
	for _, row := range rows {
		products = append(products, models.Product{
			Code:        row.Code,
			Name:        row.Name,
			Line:        row.Line,
			Scale:       row.Scale,
			Vendor:      row.Vendor,
			Quantity:    row.Quantity,
			BuyPrice:    row.BuyPrice,
			MSRP:        row.MSRP,
			Description: row.Description,
		})
	}

	return products, nil
}

func (r *Repository) TopCustomers(ctx context.Context, limit int) ([]models.Customer, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	rows := make([]customerEntity, 0, limit)
	if err := r.query(ctx).Model(&customerEntity{}).Order("creditLimit DESC").Order("customerName ASC").Limit(limit).Find(&rows).Error; err != nil {
		return nil, err
	}

	salesRepIDs := make([]int, 0, len(rows))
	for _, customer := range rows {
		if customer.SalesRepEmployeeNumber != nil {
			salesRepIDs = append(salesRepIDs, *customer.SalesRepEmployeeNumber)
		}
	}

	employeeNames := map[int]string{}
	if len(salesRepIDs) > 0 {
		employees := make([]employeeEntity, 0, len(salesRepIDs))
		if err := r.query(ctx).Model(&employeeEntity{}).Where("employeeNumber IN ?", salesRepIDs).Find(&employees).Error; err != nil {
			return nil, err
		}

		for _, employee := range employees {
			employeeNames[employee.Number] = employee.FirstName + " " + employee.LastName
		}
	}

	customers := make([]models.Customer, 0, len(rows))
	for _, row := range rows {
		salesRep := "Unassigned"
		if row.SalesRepEmployeeNumber != nil {
			if name := employeeNames[*row.SalesRepEmployeeNumber]; name != "" {
				salesRep = name
			}
		}

		contactAddress := row.AddressLine1
		if row.AddressLine2 != "" {
			contactAddress = contactAddress + ", " + row.AddressLine2
		}

		customers = append(customers, models.Customer{
			Number:         row.Number,
			Name:           row.Name,
			City:           row.City,
			Country:        row.Country,
			SalesRep:       salesRep,
			CreditLimit:    row.CreditLimit,
			ContactName:    row.ContactFirstName + " " + row.ContactLastName,
			ContactPhone:   row.Phone,
			ContactAddress: contactAddress,
		})
	}

	return customers, nil
}

func (r *Repository) RecentOrders(ctx context.Context, limit int) ([]models.Order, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	rows := make([]orderEntity, 0, limit)
	if err := r.query(ctx).Model(&orderEntity{}).Order("orderDate DESC").Order("orderNumber DESC").Limit(limit).Find(&rows).Error; err != nil {
		return nil, err
	}

	if len(rows) == 0 {
		return []models.Order{}, nil
	}

	orderNumbers := make([]int, 0, len(rows))
	customerNumbers := make([]int, 0, len(rows))
	for _, order := range rows {
		orderNumbers = append(orderNumbers, order.Number)
		customerNumbers = append(customerNumbers, order.CustomerNumber)
	}

	customers := make([]customerEntity, 0, len(customerNumbers))
	if err := r.query(ctx).Model(&customerEntity{}).Where("customerNumber IN ?", customerNumbers).Find(&customers).Error; err != nil {
		return nil, err
	}

	customerMap := map[int]customerEntity{}
	for _, customer := range customers {
		customerMap[customer.Number] = customer
	}

	type orderAggregate struct {
		OrderNumber int     `gorm:"column:order_number"`
		Items       int     `gorm:"column:items"`
		Total       float64 `gorm:"column:total"`
	}

	aggregates := make([]orderAggregate, 0, len(orderNumbers))
	if err := r.query(ctx).
		Model(&orderDetailEntity{}).
		Select("orderNumber AS order_number, COUNT(orderLineNumber) AS items, COALESCE(SUM(quantityOrdered * priceEach), 0) AS total").
		Where("orderNumber IN ?", orderNumbers).
		Group("orderNumber").
		Scan(&aggregates).Error; err != nil {
		return nil, err
	}

	aggregateMap := map[int]orderAggregate{}
	for _, aggregate := range aggregates {
		aggregateMap[aggregate.OrderNumber] = aggregate
	}

	orders := make([]models.Order, 0, len(rows))
	for _, row := range rows {
		shippedDate := ""
		if row.ShippedDate != nil {
			shippedDate = row.ShippedDate.Format("2006-01-02")
		}

		customer := customerMap[row.CustomerNumber]
		aggregate := aggregateMap[row.Number]

		orders = append(orders, models.Order{
			Number:       row.Number,
			OrderDate:    row.OrderDate.Format("2006-01-02"),
			RequiredDate: row.RequiredDate.Format("2006-01-02"),
			ShippedDate:  shippedDate,
			Status:       row.Status,
			CustomerName: customer.Name,
			Country:      customer.Country,
			Items:        aggregate.Items,
			Total:        aggregate.Total,
		})
	}

	return orders, nil
}
