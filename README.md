# 🚗 Vehicle Rental System (Backend API)

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)  

A **modular, scalable backend API** for managing vehicle rentals, customers, and bookings, with secure role-based authentication (Admin & Customer). Built with **Node.js, TypeScript, Express, and PostgreSQL**.

🔗 GitHub Repo: [https://github.com/NI-Lipu/vehicle-rental-system](https://github.com/NI-Lipu/vehicle-rental-system)

🔗 Live Deployment: [https://vehicle-rental-system-bice-beta.vercel.app/](https://vehicle-rental-system-bice-beta.vercel.app/)

---

## 🎯 Project Overview

The Vehicle Rental System backend API allows you to:

- **Vehicles** – Manage vehicle inventory and track availability  
- **Customers** – Handle customer accounts and profiles  
- **Bookings** – Create, cancel, and return rentals with automatic pricing calculation  
- **Authentication** – Secure login and role-based access control for Admins and Customers  

---

## 🛠️ Technology Stack

- **Node.js** – JavaScript runtime environment  
- **TypeScript** – Strongly typed JavaScript for scalable development  
- **Express.js** – Web framework for building RESTful APIs  
- **PostgreSQL** – Relational database  
- **bcrypt** – Secure password hashing  
- **jsonwebtoken (JWT)** – Token-based authentication and authorization  
- **Postman / API Client** – API testing and request handling  
- **Visual Studio Code** – Development IDE


---

## 📊 Database Tables

### Users
| Field    | Notes |
|----------|-------|
| id       | Auto-generated |
| name     | Required |
| email    | Required, unique, lowercase |
| password | Required, min 6 characters |
| phone    | Required |
| role     | `admin` or `customer` |

### Vehicles
| Field               | Notes |
|--------------------|-------|
| id                  | Auto-generated |
| vehicle_name        | Required |
| type                | 'car', 'bike', 'van', 'SUV' |
| registration_number | Required, unique |
| daily_rent_price    | Required, positive |
| availability_status | 'available' or 'booked' |

### Bookings
| Field           | Notes |
|-----------------|-------|
| id              | Auto-generated |
| customer_id     | Foreign key → Users |
| vehicle_id      | Foreign key → Vehicles |
| rent_start_date | Required |
| rent_end_date   | Required, must be after start date |
| total_price     | Required, positive |
| status          | 'active', 'cancelled', or 'returned' |

---

## 🔐 Authentication & Authorization

**Roles:**

- **Admin** – Full access to vehicles, users, and bookings  
- **Customer** – Can register, view vehicles, and manage own bookings  

**Flow:**

1. Register/Login via `/api/v1/auth/signup` & `/api/v1/auth/signin`  
2. Passwords hashed with **bcrypt**  
3. Receive **JWT token** for protected endpoints  
4. Role-based access control enforced  

---

## 🌐 API Endpoints

### Authentication

| Method | Endpoint          | Access | Description |
|--------|-----------------|--------|------------|
| POST   | /api/v1/auth/signup | Public | Register new user |
| POST   | /api/v1/auth/signin | Public | Login & receive JWT |

### Vehicles

| Method | Endpoint | Access | Description |
|--------|---------|--------|------------|
| POST   | /api/v1/vehicles | Admin | Add new vehicle |
| GET    | /api/v1/vehicles | Public | View all vehicles |
| GET    | /api/v1/vehicles/:vehicleId | Public | View specific vehicle |
| PUT    | /api/v1/vehicles/:vehicleId | Admin | Update vehicle details |
| DELETE | /api/v1/vehicles/:vehicleId | Admin | Delete vehicle (if no active bookings) |

### Users

| Method | Endpoint              | Access              | Description |
|--------|----------------------|---------------------|-------------|
| GET    | /api/v1/users        | Admin               | Retrieve all users |
| GET    | /api/v1/users/:userId| Admin / Customer    | Admin can retrieve any user, customer can retrieve own profile |
| PUT    | /api/v1/users/:userId| Admin / Customer    | Admin can update any user, customer can update own profile |
| DELETE | /api/v1/users/:userId| Admin               | Delete user (if no active bookings) |


### Bookings

| Method | Endpoint | Access | Description |
|--------|---------|--------|------------|
| POST   | /api/v1/bookings | Admin / Customer | Create booking with automatic total price calculation (customer: own booking, admin: any user) |
| GET    | /api/v1/bookings | Role-based | Admin: all bookings, Customer: own bookings |
| PUT    | /api/v1/bookings/:bookingId | Role-based | Customer: cancel, Admin: mark returned |

---

## 💡 Business Logic

- **Booking Price:** `total_price = daily_rent_price × number_of_days`  
- **Vehicle Status Updates:**  
  - Booking → "booked"  
  - Cancelled/Returned → "available"  
- **Auto-Return:** Bookings automatically marked returned after `rent_end_date`  
- **Deletion Rules:** Users/Vehicles cannot be deleted if they have active bookings  

---

## ⚡ Features

- Modular code structure for maintainability & scalability  
- Secure JWT authentication & role-based access  
- Automatic booking price calculation  
- Vehicle availability tracking & auto-return logic  
- Complete RESTful API with structured request & response

---

## 📝 HTTP Status Codes

- **200** – OK  
- **201** – Created  
- **400** – Bad Request  
- **401** – Unauthorized  
- **403** – Forbidden  
- **404** – Not Found  
- **500** – Internal Server Error  

---

## 📝 Response Patterns

**Success**
```json
{
  "success": true,
  "message": "Operation description",
  "data": "Response data"
}
{
  "success": false,
  "message": "Error description",
  "errors": "Detailed error"
}


