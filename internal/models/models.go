package models

type Dashboard struct {
	Stats     Stats      `json:"stats"`
	Products  []Product  `json:"products"`
	Customers []Customer `json:"customers"`
	Orders    []Order    `json:"orders"`
}

type Stats struct {
	ProductCount  int     `json:"productCount"`
	CustomerCount int     `json:"customerCount"`
	OrderCount    int     `json:"orderCount"`
	Revenue       float64 `json:"revenue"`
}

type Product struct {
	Code        string  `json:"code"`
	Name        string  `json:"name"`
	Line        string  `json:"line"`
	Scale       string  `json:"scale"`
	Vendor      string  `json:"vendor"`
	Quantity    int     `json:"quantityInStock"`
	BuyPrice    float64 `json:"buyPrice"`
	MSRP        float64 `json:"msrp"`
	Description string  `json:"description"`
}

type Customer struct {
	Number         int     `json:"number"`
	Name           string  `json:"name"`
	City           string  `json:"city"`
	Country        string  `json:"country"`
	SalesRep       string  `json:"salesRep"`
	CreditLimit    float64 `json:"creditLimit"`
	ContactName    string  `json:"contactName"`
	ContactPhone   string  `json:"contactPhone"`
	ContactAddress string  `json:"contactAddress"`
}

type Order struct {
	Number       int     `json:"number"`
	OrderDate    string  `json:"orderDate"`
	RequiredDate string  `json:"requiredDate"`
	ShippedDate  string  `json:"shippedDate,omitempty"`
	Status       string  `json:"status"`
	CustomerName string  `json:"customerName"`
	Country      string  `json:"country"`
	Items        int     `json:"items"`
	Total        float64 `json:"total"`
}
