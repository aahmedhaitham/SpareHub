# SpareHub

**Car Spare Parts E-Commerce Website**

CSC3101 — Web and Network Programming

SpareHub is a full-stack e-commerce platform designed to simplify the process of finding and purchasing vehicle spare parts. Customers can browse a searchable catalog, filter parts by vehicle compatibility, manage a shopping cart and place orders. Sellers can publish their own listings and review orders for their products. An administration dashboard supports account, inventory and order management.

## Project objectives

- Provide a responsive, accessible storefront for browsing automotive spare parts.
- Simplify product discovery through category, brand and model filters.
- Implement secure registration, authentication and role-based authorization.
- Support the complete order lifecycle, from checkout to delivery.
- Demonstrate client–server communication, RESTful API design and persistent database operations using the CSC3101 technology stack.

## Key features

| Customer | Seller | Administrator |
| --- | --- | --- |
| Account registration and login | Seller registration and required store name | Role-protected dashboard |
| Product search and vehicle filters | Create and edit own product listings | Create, edit and remove any listing |
| Product details and seller names | Upload product photographs, set prices and stock | Manage customer and seller accounts |
| Shopping cart and checkout | Remove own listings | Review all customer orders |
| Order history and pending-order cancellation | View customers and orders for own items | Update order status |

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Client–server communication | Fetch API, JSON |
| Backend | Node.js, Express.js |
| API | REST, HTTP, CRUD operations |
| Database | MongoDB Atlas, Mongoose |
| Authentication | bcryptjs, JSON Web Tokens (JWT) |
| Configuration | dotenv |
| Version control | Git and GitHub |

## System architecture

```text
Browser
  HTML / CSS / JavaScript
          ↕ Fetch API / JSON
Node.js + Express REST API
  Routes / Middleware / Business logic
          ↕ Mongoose
MongoDB Atlas
  Products / Users / Orders
```

The frontend communicates with the REST API using HTTP requests. Express validates incoming data and applies authentication and authorization middleware. Mongoose defines the data models and manages database operations. Product listings reference their seller, and each order line records its seller at the time of purchase. MongoDB transactions ensure that stock updates and order creation remain consistent; cancelling an eligible order restores its reserved inventory.

## Project structure

```text
SpareHub/
├── public/           # Storefront, styles, scripts and image assets
├── models/           # Product, User and Order schemas
├── routes/           # Authentication, catalog, order and account APIs
├── middleware/       # Authentication, authorization and error handling
├── scripts/          # Database initialization
├── tests/            # Automated tests
├── server.js         # Express application entry point
├── package.json      # Dependencies and npm commands
├── .env.example      # Environment configuration template
└── README.md
```

## Installation and local execution

**Prerequisites:** Node.js 20 or newer, npm, and a MongoDB Atlas cluster (or compatible MongoDB replica set).

```bash
git clone https://github.com/aahmedhaitham/SpareHub.git
cd SpareHub
npm ci
```

Create a local `.env` file using `.env.example` as a template. Configure the following environment variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | Local server port (default: 5000) |
| `MONGO_URI` | MongoDB connection string for the `spareshub` database |
| `JWT_SECRET` | Random signing secret of at least 32 characters |
| `ADMIN_EMAIL` | Initial administrator email |
| `ADMIN_PASSWORD` | Strong administrator password of at least 12 characters |

Ensure the connecting network is authorized in MongoDB Atlas. Special characters in database passwords must be URL-encoded in the connection string.

Initialize the sample catalog and administrator, then start the application:

```bash
npm run seed
npm start
```

The application is available at **http://localhost:5000**. Express serves both the frontend and backend. The database status endpoint is **http://localhost:5000/api/health**.

The initialization script inserts nine demonstration products without overwriting existing catalog prices or stock, and creates the initial administrator if the configured email is unused.

## REST API

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Register a customer or seller |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Retrieve the current user |
| GET | `/api/products` | Browse, search, filter and sort the catalog |
| GET | `/api/products/filters` | Retrieve available filter values |
| GET | `/api/products/:id` | View product details and seller |
| GET | `/api/products/:id/image` | Retrieve an uploaded product photo |
| GET | `/api/products/mine` | Retrieve own listings (seller) |
| GET | `/api/products/admin` | Retrieve the full catalog (admin) |
| POST | `/api/products` | Create a product (admin or seller) |
| PATCH | `/api/products/:id` | Update a product (admin or listing owner) |
| DELETE | `/api/products/:id` | Remove a listing (admin or listing owner) |
| POST | `/api/orders` | Place an order |
| GET | `/api/orders` | Retrieve authorized order records |
| GET | `/api/orders/seller` | View orders containing own products (seller) |
| GET | `/api/users` | List customers and sellers (admin) |
| DELETE | `/api/users/:id` | Remove account and deactivate seller listings (admin) |
| GET | `/api/orders/:id` | View an authorized order |
| PATCH | `/api/orders/:id` | Update an order status (admin) |
| DELETE | `/api/orders/:id` | Cancel an eligible order |
| GET | `/api/health` | Check database connectivity |

## Testing

```bash
npm test
```

The test suite covers storefront availability, protected routes, request validation, Mongoose schema validation and database health reporting. An optional integration test can be run with `MONGO_TEST_URI`, pointing to a disposable replica-set test environment that permits creation and deletion of a uniquely named test database.

Database initialization has been verified on MongoDB Atlas, including successful creation of the product catalog and administrator record.

## Security and project scope

- Passwords are hashed using bcrypt; authentication is managed using signed JWTs.
- Seller accounts can manage only their own listings and view only their items in received orders. Administrators manage all listings, customer orders and non-administrator accounts.
- Product photos (JPG, PNG or WebP, up to 1 MB each) are validated on the server and persisted in MongoDB; ordinary catalog responses exclude image bytes.
- Removing a seller hides their listings while preserving historical order records; administrator accounts cannot be removed through the dashboard.
- Order prices and stock availability are validated on the server.
- Database credentials and signing secrets are maintained outside version control.
- The platform uses cash on delivery for academic demonstration. No card payment processing is implemented.
- Product compatibility, pricing and inventory are illustrative sample data.

---

Academic project developed for **CSC3101 — Web and Network Programming**.
