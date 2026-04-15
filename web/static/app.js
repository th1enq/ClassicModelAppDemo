const { useEffect, useMemo, useRef, useState } = React;

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat("en-US");

const chartPalette = ["#0f766e", "#14b8a6", "#0ea5e9", "#8b5cf6", "#f59e0b", "#f43f5e", "#64748b"];

function DashboardApp() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    stats: null,
    products: [],
    customers: [],
    orders: [],
  });
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("products");
  const [activeMenu, setActiveMenu] = useState("overview");
  const [limit, setLimit] = useState(20);

  const address = document.getElementById("app")?.dataset?.address ?? ":8080";

  useEffect(() => {
    loadData(limit);
  }, [limit]);

  async function loadData(activeLimit) {
    setLoading(true);
    setError("");

    try {
      const [dashboardResponse, productsResponse, customersResponse, ordersResponse] = await Promise.all([
        fetch("/api/dashboard"),
        fetch(`/api/products?limit=${activeLimit}`),
        fetch(`/api/customers?limit=${activeLimit}`),
        fetch(`/api/orders?limit=${activeLimit}`),
      ]);

      if (!dashboardResponse.ok || !productsResponse.ok || !customersResponse.ok || !ordersResponse.ok) {
        throw new Error("Không thể tải dữ liệu dashboard từ server.");
      }

      const [dashboard, products, customers, orders] = await Promise.all([
        dashboardResponse.json(),
        productsResponse.json(),
        customersResponse.json(),
        ordersResponse.json(),
      ]);

      setData({
        stats: dashboard.stats,
        products,
        customers,
        orders,
      });
    } catch (loadError) {
      setError(loadError.message || "Lỗi không xác định khi tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }

  const reports = useMemo(() => {
    const totalOrderValue = data.orders.reduce((sum, order) => sum + (order.total || 0), 0);
    const totalItems = data.orders.reduce((sum, order) => sum + (order.items || 0), 0);
    const averageOrderValue = data.orders.length ? totalOrderValue / data.orders.length : 0;
    const inventoryValue = data.products.reduce(
      (sum, product) => sum + (product.buyPrice || 0) * (product.quantityInStock || 0),
      0,
    );

    const ordersByCountry = data.orders.reduce((accumulator, order) => {
      const country = order.country || "Unknown";
      accumulator[country] = (accumulator[country] || 0) + 1;
      return accumulator;
    }, {});

    const topCountry = Object.entries(ordersByCountry).sort((first, second) => second[1] - first[1])[0];

    return [
      { label: "Tổng giá trị đơn hiển thị", value: currencyFormatter.format(totalOrderValue) },
      { label: "Giá trị đơn trung bình", value: currencyFormatter.format(averageOrderValue) },
      { label: "Tổng số item đơn hàng", value: numberFormatter.format(totalItems) },
      { label: "Giá trị tồn kho ước tính", value: currencyFormatter.format(inventoryValue) },
      { label: "Thị trường đơn hàng nhiều nhất", value: topCountry ? `${topCountry[0]} (${topCountry[1]})` : "N/A" },
    ];
  }, [data.products, data.orders]);

  const charts = useMemo(() => {
    const ordersByStatusMap = data.orders.reduce((accumulator, order) => {
      const key = order.status || "Unknown";
      accumulator[key] = (accumulator[key] || 0) + 1;
      return accumulator;
    }, {});

    const ordersByCountryMap = data.orders.reduce((accumulator, order) => {
      const key = order.country || "Unknown";
      accumulator[key] = (accumulator[key] || 0) + 1;
      return accumulator;
    }, {});

    const inventoryByLineMap = data.products.reduce((accumulator, product) => {
      const key = product.line || "Unknown";
      accumulator[key] = (accumulator[key] || 0) + (product.quantityInStock || 0);
      return accumulator;
    }, {});

    const statusEntries = Object.entries(ordersByStatusMap).sort((first, second) => second[1] - first[1]);
    const countryEntries = Object.entries(ordersByCountryMap)
      .sort((first, second) => second[1] - first[1])
      .slice(0, 6);
    const lineEntries = Object.entries(inventoryByLineMap)
      .sort((first, second) => second[1] - first[1])
      .slice(0, 7);

    const orderValueByCountry = data.orders.reduce((accumulator, order) => {
      const key = order.country || "Unknown";
      accumulator[key] = (accumulator[key] || 0) + (order.total || 0);
      return accumulator;
    }, {});

    const valueCountryEntries = Object.entries(orderValueByCountry)
      .sort((first, second) => second[1] - first[1])
      .slice(0, 6);

    const monthlyOrders = data.orders.reduce((accumulator, order) => {
      const month = String(order.orderDate || "Unknown").slice(0, 7);
      accumulator[month] = (accumulator[month] || 0) + 1;
      return accumulator;
    }, {});

    const monthEntries = Object.entries(monthlyOrders).sort((first, second) => first[0].localeCompare(second[0]));

    const topCreditCustomers = [...data.customers]
      .sort((first, second) => (second.creditLimit || 0) - (first.creditLimit || 0))
      .slice(0, 6);

    const marginProducts = [...data.products]
      .map((product) => ({
        name: product.name || "Unknown",
        margin: (product.msrp || 0) - (product.buyPrice || 0),
      }))
      .sort((first, second) => second.margin - first.margin)
      .slice(0, 6);

    return {
      status: {
        labels: statusEntries.map(([label]) => label),
        values: statusEntries.map(([, value]) => value),
      },
      country: {
        labels: countryEntries.map(([label]) => label),
        values: countryEntries.map(([, value]) => value),
      },
      inventory: {
        labels: lineEntries.map(([label]) => label),
        values: lineEntries.map(([, value]) => value),
      },
      orderValueCountry: {
        labels: valueCountryEntries.map(([label]) => label),
        values: valueCountryEntries.map(([, value]) => value),
      },
      orderTrend: {
        labels: monthEntries.map(([label]) => label),
        values: monthEntries.map(([, value]) => value),
      },
      customerCredit: {
        labels: topCreditCustomers.map((item) => item.name),
        values: topCreditCustomers.map((item) => item.creditLimit || 0),
      },
      productMargin: {
        labels: marginProducts.map((item) => item.name),
        values: marginProducts.map((item) => item.margin),
      },
    };
  }, [data.customers, data.orders, data.products]);

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return data.products;
    }

    return data.products.filter((item) => {
      return [item.code, item.name, item.line, item.vendor, item.scale].some((value) =>
        String(value || "").toLowerCase().includes(normalized),
      );
    });
  }, [data.products, query]);

  const filteredCustomers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return data.customers;
    }

    return data.customers.filter((item) => {
      return [item.name, item.city, item.country, item.salesRep, item.contactName].some((value) =>
        String(value || "").toLowerCase().includes(normalized),
      );
    });
  }, [data.customers, query]);

  const filteredOrders = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return data.orders;
    }

    return data.orders.filter((item) => {
      return [item.number, item.customerName, item.status, item.country, item.orderDate].some((value) =>
        String(value || "").toLowerCase().includes(normalized),
      );
    });
  }, [data.orders, query]);

  const summaryItems = data.stats
    ? [
        ["Products", numberFormatter.format(data.stats.productCount)],
        ["Customers", numberFormatter.format(data.stats.customerCount)],
        ["Orders", numberFormatter.format(data.stats.orderCount)],
        ["Revenue", currencyFormatter.format(data.stats.revenue)],
      ]
    : [];

  const menuItems = [
    { key: "overview", label: "Tổng quan" },
    { key: "reports", label: "Báo cáo" },
    { key: "charts", label: "Biểu đồ" },
    { key: "explorer", label: "Tra cứu" },
  ];

  return (
    <div className="page-shell">
      <header className="hero">
        <div className="hero-copy">
          <span className="eyebrow">React + Go + MySQL + ClassicModels</span>
          <h1>ClassicModels Sales Dashboard</h1>
          <p>
            Giao diện React cho dashboard, thống kê báo cáo và tìm kiếm nhanh sản phẩm, khách hàng,
            đơn hàng.
          </p>
        </div>
        <div className="hero-meta">
          <div className="meta-card">
            <span>API</span>
            <strong>/api/dashboard</strong>
          </div>
          <div className="meta-card">
            <span>Server</span>
            <strong>{address}</strong>
          </div>
          <button className="action-button" onClick={() => loadData(limit)} disabled={loading}>
            {loading ? "Đang tải..." : "Làm mới dữ liệu"}
          </button>
        </div>
      </header>

      <main className="content">
        {error ? (
          <section className="panel">
            <div className="error-banner">{error}</div>
          </section>
        ) : null}

        <section className="panel menu-panel">
          <div className="menu-bar">
            {menuItems.map((item) => (
              <button
                key={item.key}
                className={activeMenu === item.key ? "menu-button is-active" : "menu-button"}
                onClick={() => setActiveMenu(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        {activeMenu === "overview" ? (
          <section className="content-view">
            <section className="stats-grid">
              {summaryItems.map(([label, value], index) => (
                <article className="stat-card" key={label} style={{ animationDelay: `${index * 90}ms` }}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </article>
              ))}
            </section>

            <section className="dual-grid">
              <section className="panel">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Products</span>
                    <h2>Tồn kho nổi bật</h2>
                  </div>
                </div>
                <ProductsTable products={data.products.slice(0, 8)} />
              </section>

              <section className="panel">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Orders</span>
                    <h2>Đơn hàng mới nhất</h2>
                  </div>
                </div>
                <OrdersList orders={data.orders.slice(0, 8)} />
              </section>
            </section>
          </section>
        ) : null}

        {activeMenu === "reports" ? (
          <section className="panel content-view">
            <div className="panel-header">
              <div>
                <span className="eyebrow">Reports</span>
                <h2>Thống kê báo cáo nhanh</h2>
              </div>
            </div>
            <div className="reports-grid">
              {reports.map((report) => (
                <article className="report-card" key={report.label}>
                  <span>{report.label}</span>
                  <strong>{report.value}</strong>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeMenu === "charts" ? (
          <section className="panel content-view">
            <div className="panel-header">
              <div>
                <span className="eyebrow">Charts</span>
                <h2>Biểu đồ phân tích</h2>
              </div>
            </div>
            <div className="charts-grid">
              <ChartCard
                title="Đơn hàng theo trạng thái"
                type="doughnut"
                labels={charts.status.labels}
                values={charts.status.values}
              />
              <ChartCard
                title="Top quốc gia theo số đơn"
                type="bar"
                labels={charts.country.labels}
                values={charts.country.values}
              />
              <ChartCard
                title="Tồn kho theo dòng sản phẩm"
                type="bar"
                labels={charts.inventory.labels}
                values={charts.inventory.values}
                options={{ indexAxis: "y" }}
              />
              <ChartCard
                title="Giá trị đơn theo quốc gia"
                type="bar"
                labels={charts.orderValueCountry.labels}
                values={charts.orderValueCountry.values}
                valueFormat="currency"
              />
              <ChartCard
                title="Xu hướng số đơn theo tháng"
                type="line"
                labels={charts.orderTrend.labels}
                values={charts.orderTrend.values}
              />
              <ChartCard
                title="Top khách hàng theo credit limit"
                type="bar"
                labels={charts.customerCredit.labels}
                values={charts.customerCredit.values}
                valueFormat="currency"
                options={{ indexAxis: "y" }}
              />
              <ChartCard
                title="Biên lợi nhuận top sản phẩm"
                type="radar"
                labels={charts.productMargin.labels}
                values={charts.productMargin.values}
                valueFormat="currency"
              />
            </div>
          </section>
        ) : null}

        {activeMenu === "explorer" ? (
          <section className="panel content-view">
            <div className="panel-header panel-header-stack">
              <div>
                <span className="eyebrow">Explorer</span>
                <h2>Tìm kiếm dữ liệu</h2>
              </div>
              <div className="toolbar">
                <input
                  className="search-input"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Nhập mã SP, tên KH, quốc gia, trạng thái đơn..."
                />
                <select
                  className="limit-select"
                  value={limit}
                  onChange={(event) => setLimit(Number(event.target.value))}
                >
                  <option value={20}>20 bản ghi</option>
                  <option value={40}>40 bản ghi</option>
                  <option value={60}>60 bản ghi</option>
                </select>
              </div>
            </div>

            <div className="tabbar">
              <button
                className={activeTab === "products" ? "tab-button is-active" : "tab-button"}
                onClick={() => setActiveTab("products")}
              >
                Products ({filteredProducts.length})
              </button>
              <button
                className={activeTab === "customers" ? "tab-button is-active" : "tab-button"}
                onClick={() => setActiveTab("customers")}
              >
                Customers ({filteredCustomers.length})
              </button>
              <button
                className={activeTab === "orders" ? "tab-button is-active" : "tab-button"}
                onClick={() => setActiveTab("orders")}
              >
                Orders ({filteredOrders.length})
              </button>
            </div>

            {activeTab === "products" ? (
              <ProductsTable products={filteredProducts} />
            ) : activeTab === "customers" ? (
              <CustomersList customers={filteredCustomers} />
            ) : (
              <OrdersList orders={filteredOrders} />
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}

function ChartCard({ title, type, labels, values, valueFormat = "number", options = {} }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!window.Chart || !canvasRef.current || !labels.length) {
      return;
    }

    const backgroundColors = labels.map((_, index) => chartPalette[index % chartPalette.length]);

    const chart = new window.Chart(canvasRef.current, {
      type,
      data: {
        labels,
        datasets: [
          {
            label: title,
            data: values,
            backgroundColor: type === "bar" ? backgroundColors.map((color) => `${color}CC`) : backgroundColors,
            borderColor: backgroundColors,
            borderWidth: 1,
            borderRadius: type === "bar" ? 8 : 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "nearest",
          intersect: false,
        },
        plugins: {
          legend: {
            display: true,
            position: "bottom",
          },
          tooltip: {
            callbacks: {
              label: (context) => {
                const rawValue = context.parsed?.x ?? context.parsed?.y ?? context.parsed ?? 0;
                if (valueFormat === "currency") {
                  return `${context.dataset.label}: ${currencyFormatter.format(rawValue)}`;
                }
                return `${context.dataset.label}: ${numberFormatter.format(rawValue)}`;
              },
            },
          },
        },
        scales:
          type === "bar" || type === "line"
            ? {
                y: {
                  beginAtZero: true,
                },
              }
            : undefined,
        ...options,
      },
    });

    return () => {
      chart.destroy();
    };
  }, [labels, values, title, type, valueFormat, options]);

  if (!labels.length) {
    return (
      <article className="chart-card">
        <h3>{title}</h3>
        <div className="empty-state">Không có dữ liệu để vẽ biểu đồ.</div>
      </article>
    );
  }

  if (!window.Chart) {
    return (
      <article className="chart-card">
        <h3>{title}</h3>
        <div className="empty-state">Chart.js chưa được tải.</div>
      </article>
    );
  }

  return (
    <article className="chart-card">
      <h3>{title}</h3>
      <div className="chart-canvas-wrap">
        <canvas ref={canvasRef}></canvas>
      </div>
    </article>
  );
}

function ProductsTable({ products }) {
  if (!products.length) {
    return <div className="empty-state">Không có dữ liệu phù hợp.</div>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Mã SP</th>
            <th>Tên</th>
            <th>Dòng</th>
            <th>Vendor</th>
            <th>Tồn kho</th>
            <th>Giá mua</th>
            <th>MSRP</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.code}>
              <td>{product.code}</td>
              <td>
                <strong>{product.name}</strong>
                <br />
                <small>{product.scale}</small>
              </td>
              <td>{product.line}</td>
              <td>{product.vendor}</td>
              <td>{numberFormatter.format(product.quantityInStock || 0)}</td>
              <td>{currencyFormatter.format(product.buyPrice || 0)}</td>
              <td>{currencyFormatter.format(product.msrp || 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomersList({ customers }) {
  if (!customers.length) {
    return <div className="empty-state">Không có dữ liệu phù hợp.</div>;
  }

  return (
    <div className="list">
      {customers.map((customer) => (
        <article className="list-item" key={customer.number}>
          <div className="list-item-top">
            <div className="list-item-title">{customer.name}</div>
            <div className="list-item-badge">{currencyFormatter.format(customer.creditLimit || 0)}</div>
          </div>
          <div className="list-item-meta">
            {customer.city}, {customer.country}
            <br />
            Sales rep: {customer.salesRep}
            <br />
            Contact: {customer.contactName} - {customer.contactPhone}
          </div>
        </article>
      ))}
    </div>
  );
}

function OrdersList({ orders }) {
  if (!orders.length) {
    return <div className="empty-state">Không có dữ liệu phù hợp.</div>;
  }

  return (
    <div className="list">
      {orders.map((order) => (
        <article className="list-item" key={order.number}>
          <div className="list-item-top">
            <div className="list-item-title">
              #{order.number} - {order.customerName}
            </div>
            <div className="list-item-badge">{order.status}</div>
          </div>
          <div className="list-item-meta">
            Date: {order.orderDate}
            <br />
            Destination: {order.country}
            <br />
            Items: {numberFormatter.format(order.items || 0)} | Total: {currencyFormatter.format(order.total || 0)}
          </div>
        </article>
      ))}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("app"));
root.render(<DashboardApp />);
