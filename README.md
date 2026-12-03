# SpareHub — CSC3101 Web and Network Programming

A full-stack car spare-parts e-commerce project. This is a separate university adaptation of the team's NTI project: its Angular frontend has been replaced by a responsive vanilla JavaScript storefront, and the Express/Mongoose backend has been adapted to coursework requirements.

## Features
- Customer registration, login and logout; bcrypt password hashes and JWT authentication.
- Browse, search, filter by category, vehicle make/model and sort by price or name.
- Product details and stock availability; shopping cart with quantity controls.
- Cash-on-delivery checkout; the server recalculates prices from MongoDB and checks stock.
- Customer order history and cancellation of pending orders.
- Admin-only dashboard for product creation, editing, catalog removal and order status management.
- MongoDB transactions protect stock and order consistency. Cancelled orders restore stock.

## Technology stack
HTML5, CSS3, vanilla JavaScript, Fetch API, JSON, Node.js, Express, REST API, MongoDB Atlas, Mongoose and dotenv. bcryptjs and jsonwebtoken are small supporting authentication packages. No Angular, React, TypeScript or frontend build system.

## Run the project (Windows / VS Code)

1. Install Node.js 20 or newer and open the extracted `spareshub` folder in VS Code.
2. Open the VS Code terminal (PowerShell) and run:
   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```
3. Create a MongoDB Atlas cluster (or use an existing **separate test database**). Create a database user, allow your current IP in Network Access, and copy the Node.js driver connection string. Replace the `MONGO_URI` placeholder in `.env`, including the database name `spareshub`. Use URL encoding for special characters in the database password. Atlas supports the transactions required for checkout; a local standalone MongoDB server does not. If running locally, use a replica set.
4. Generate a random JWT secret:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste the result as `JWT_SECRET` in `.env`. Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` of at least 12 characters. Use new demo credentials, not your personal password.
5. Seed the catalog and admin account, then start:
   ```powershell
   npm run seed
   npm start
   ```
6. Open **http://localhost:5000**. Do not use Live Server: Express serves both the website and the API. Check http://localhost:5000/api/health for database connectivity.

The seed script inserts nine sample products once and creates an admin if its email is unused. Re-running it does not overwrite catalog prices or stock. Product photos from the original project are retained; examples with no original photo use illustrations. Sample pricing, stock and compatibility data are for demonstration only.

## Demo checklist

1. Show the home page and filter Toyota / Corolla / Brakes.
2. Register a new buyer account; show that a buyer has no admin dashboard.
3. Open a product, add it to the cart, change its quantity, then enter demo delivery details and place an order.
4. Show the saved order and the reduced stock in the catalog.
5. Sign out, sign in with the configured admin email and password.
6. Add a product, edit its price and stock, and remove it from the active catalog.
7. Change a customer's order to processing, then shipped, then delivered.
8. Return to the customer account and show updated order status.
9. In Atlas, show persistent records in the products, users and orders collections. Refresh the site to prove persistence. Do not expose secrets or password hashes during the presentation.

## REST API overview

| Method | Route | Access |
|---|---|---|
| POST | /api/auth/register | Public (buyer only) |
| POST | /api/auth/login | Public |
| GET | /api/auth/me | Signed-in |
| GET | /api/products | Public; q, category, carMake, carModel, sort |
| GET | /api/products/filters | Public |
| GET | /api/products/:id | Public, active products |
| GET | /api/products/admin | Admin |
| POST | /api/products | Admin |
| PATCH | /api/products/:id | Admin |
| DELETE | /api/products/:id | Admin (soft deletion) |
| POST | /api/orders | Signed-in |
| GET | /api/orders | Own orders; all for admin |
| GET | /api/orders/:id | Owner or admin |
| PATCH | /api/orders/:id | Admin status update |
| DELETE | /api/orders/:id | Cancel own pending order; admin can cancel eligible orders |
| GET | /api/health | Database connection status |

## Structure

```
public/        HTML, CSS, vanilla JavaScript, images
models/        Product, User, Order Mongoose schemas
routes/        Authentication, products, and orders
middleware/    JWT authentication, admin authorization, error wrapper
scripts/       Database seed
tests/         HTTP/model tests and optional real database integration test
server.js     Express entry point
.env.example  Configuration template
               Project report supplied separately
```

## Testing

Run `npm test` for HTTP smoke tests and Mongoose model validation. The optional integration test runs only when a MongoDB replica set URI is supplied in `MONGO_TEST_URI`; it creates and deletes a uniquely named **test** database, not your normal app database. Use a disposable test cluster/account with permission to create test databases.

```powershell
$env:MONGO_TEST_URI="mongodb+srv://<test-user>:<test-password>@<test-cluster>/"
npm test
Remove-Item Env:MONGO_TEST_URI
```

## Security and scope
The storefront does not process card payments or send emails. Cash on delivery is used for the coursework demo. Never commit `.env`, credentials, test user data or `node_modules`. Clear demo shipping records before sharing a database. JWT is stored in browser sessionStorage and product-cart preferences in localStorage; order records are persisted in MongoDB.

## GitHub
This university version is maintained separately from the original NTI repository. Do not commit credentials, personal student information, or the private project report.
