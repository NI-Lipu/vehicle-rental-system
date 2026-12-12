
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";

// src/config/db.ts
import { Pool } from "pg";

// src/config/index.ts
import dotenv from "dotenv";
dotenv.config();
var config = {
  port: Number(process.env.PORT) || 5e3,
  connection_str: process.env.CONNECTION_STR,
  jwt_secret: process.env.JWT_SECRET
};
var config_default = config;

// src/config/db.ts
console.log(
  "Database hostname:",
  config_default.connection_str ? new URL(config_default.connection_str).hostname : "CONNECTION_STR is MISSING"
);
var pool = new Pool({
  connectionString: `${config_default.connection_str}`
});
var initDB = async () => {
  await pool.query(`
        CREATE TABLE IF NOT EXISTS Users(
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        phone VARCHAR(20) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'customer',
        create_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()

        CONSTRAINT users_role_check
            CHECK(ROLE IN('admin', 'customer'))

        )
        `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS Vehicles(
    id SERIAL PRIMARY KEY,
    vehicle_name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (
        type IN ('car', 'bike', 'van', 'SUV')
    ),
    registration_number VARCHAR(50) NOT NULL UNIQUE,
    daily_rent_price NUMERIC(10, 2) NOT NULL CHECK (
        daily_rent_price > 0
    ),
    availability_status VARCHAR(20) NOT NULL DEFAULT 'available'
    CHECK (
        availability_status IN ('available', 'booked')
    ),
    create_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);    
        `);
  await pool.query(`
            CREATE TABLE IF NOT EXISTS bookings (
                id SERIAL PRIMARY KEY,
                customer_id INT NOT NULL
                REFERENCES users(id) ON DELETE CASCADE,
                vehicle_id INT NOT NULL
                REFERENCES vehicles(id) ON DELETE CASCADE,
                rent_start_date DATE NOT NULL,
                rent_end_date DATE NOT NULL,
                total_price NUMERIC(10,2) NOT NULL CHECK (total_price > 0),
                status VARCHAR(20) NOT NULL
                CHECK (status IN ('active', 'cancelled', 'returned')),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW(),
                CHECK (rent_end_date > rent_start_date)
            );
        `);
};
var db_default = initDB;

// src/modules/auth/auth.routes.ts
import { Router } from "express";

// src/modules/auth/auth.service.ts
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
var signUp = async (payload) => {
  const { name, email, password, phone, role } = payload;
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("Password must be more than or equal 6 characters");
  }
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users(name, email, password, phone, role)
        VALUES($1, $2, $3, $4, $5)
        RETURNING id,name,email,phone,role`,
    [name, normalizedEmail, hashedPassword, phone, role]
  );
  return result;
};
var signIn = async (email, password) => {
  const result = await pool.query(
    `
        SELECT * FROM users
        WHERE email=$1`,
    [email]
  );
  if (result.rowCount === 0) {
    throw new Error("Invalid email of password");
  }
  ;
  const { id, name, email: userEmail, phone, role, password: hashedPassword } = result.rows[0];
  const isMatched = await bcrypt.compare(password, hashedPassword);
  if (!isMatched) {
    throw new Error("Invalid email of password");
  }
  ;
  const token = jwt.sign(
    { id, name, email: userEmail, role },
    config_default.jwt_secret,
    { expiresIn: "30d" }
  );
  return {
    token,
    user: {
      id,
      name,
      email: userEmail,
      phone,
      role
    }
  };
};
var authService = {
  signUp,
  signIn
};

// src/modules/auth/auth.controller.ts
var signUp2 = async (req, res) => {
  try {
    const result = await authService.signUp(req.body);
    res.status(201).json({
      success: true,
      message: "User registered successfully.",
      data: result.rows[0]
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: "Invalid Information",
      error: err.message
    });
  }
};
var signIn2 = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and Password are required"
      });
    }
    const result = await authService.signIn(email, password);
    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: err.message
    });
  }
};
var authController = {
  signUp: signUp2,
  signIn: signIn2
};

// src/modules/auth/auth.routes.ts
var router = Router();
router.post("/signup", authController.signUp);
router.post("/signin", authController.signIn);
var authRoutes = router;

// src/modules/user/user.routes.ts
import { Router as Router2 } from "express";

// src/modules/user/user.service.ts
var getAllUsers = async () => {
  const result = await pool.query(`
        SELECT id, name, email, phone, role FROM users`);
  return result.rows;
};
var getSingleUser = async (id) => {
  const findUser = await pool.query(
    `SELECT id, name, email, phone, role FROM users WHERE id=$1`,
    [id]
  );
  if (findUser.rowCount === 1) {
    return findUser.rows;
  } else {
    throw new Error("No user found");
  }
};
var UpdateUsers = async (payload, id, user) => {
  const { name, email, phone, role } = payload;
  const findUser = await pool.query(`SELECT id FROM users WHERE id=$1`, [id]);
  if (findUser.rowCount !== 1) {
    throw new Error("No user found");
  }
  if (user.role === "customer") {
    if (findUser.rows[0].id !== user.id) {
      throw new Error("Unauthorized update request");
    }
    const result = await pool.query(
      `
            UPDATE users
            SET name = $1, email = $2, phone = $3, role = $4
            WHERE id = $5
            RETURNING id, name, email, phone, role
            `,
      [name, email, phone, role, id]
    );
    return result.rows[0];
  }
  if (user.role === "admin") {
    const result = await pool.query(
      `
            UPDATE users
            SET name = $1, email = $2, phone = $3, role = $4
            WHERE id = $5
            RETURNING id, name, email, phone, role
            `,
      [name, email, phone, role, id]
    );
    return result.rows[0];
  }
};
var deleteUsers = async (id, user) => {
  const result = await pool.query(`DELETE FROM users WHERE id=$1`, [id]);
  if (result.rowCount !== 1) {
    throw new Error("User not exist");
  }
  return result;
};
var userService = {
  getAllUsers,
  getSingleUser,
  UpdateUsers,
  deleteUsers
};

// src/modules/user/user.controller.ts
var getAllUsers2 = async (req, res) => {
  try {
    const result = await userService.getAllUsers();
    if (result.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No user found"
      });
    }
    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data: result
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message
    });
  }
};
var getSingleUser2 = async (req, res) => {
  const id = req.params.userId;
  try {
    const result = await userService.getSingleUser(id);
    return res.status(200).json({
      success: true,
      message: "User retrieved successfully",
      data: result
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
};
var updateUsers = async (req, res) => {
  const id = req.params.userId;
  try {
    const result = await userService.UpdateUsers(req.body, id, req.user);
    return res.status(200).json({
      success: true,
      message: "User update successfully",
      data: result
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
};
var deleteUsers2 = async (req, res) => {
  const id = req.params.userId;
  try {
    const result = await userService.deleteUsers(id, req.user);
    return res.status(200).json({
      success: true,
      message: "User deleted successfully"
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      dd: "kkk",
      message: err.message
    });
  }
};
var userController = {
  getAllUsers: getAllUsers2,
  getSingleUser: getSingleUser2,
  updateUsers,
  deleteUsers: deleteUsers2
};

// src/middleware/auth.ts
import jwt2 from "jsonwebtoken";
var auth = (...roles) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({
          success: false,
          message: "You are not allowed"
        });
      }
      const token = authHeader.split(" ")[1];
      if (!token) {
        return res.status(401).json({
          success: false,
          message: "Invalid authorization format"
        });
      }
      const decode = jwt2.verify(token, config_default.jwt_secret);
      req.user = decode;
      if (roles.length && !roles.includes(decode.role)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to access this resource."
        });
      }
      next();
    } catch (err) {
      res.status(401).json({
        success: false,
        message: err.message
      });
    }
  };
};
var auth_default = auth;

// src/modules/user/user.routes.ts
var router2 = Router2();
router2.get("/", auth_default("admin"), userController.getAllUsers);
router2.get("/:userId", auth_default("admin", "customer"), userController.getSingleUser);
router2.put("/:userId", auth_default("admin", "customer"), userController.updateUsers);
router2.delete("/:userId", auth_default("admin"), userController.deleteUsers);
var userRouter = router2;

// src/modules/vehicle/vehicle.routes.ts
import Router3 from "express";

// src/modules/vehicle/vehicle.service.ts
var createVehicle = async (payload) => {
  const {
    vehicle_name,
    type,
    registration_number,
    daily_rent_price,
    availability_status
  } = payload;
  const result = await pool.query(
    `
    INSERT INTO Vehicles(vehicle_name, type, registration_number, daily_rent_price, availability_status)
    VALUES($1, $2, $3, $4, $5)
    RETURNING id, vehicle_name, type, registration_number, daily_rent_price, availability_status`,
    [
      vehicle_name,
      type,
      registration_number,
      daily_rent_price,
      availability_status
    ]
  );
  return result.rows[0];
};
var getVehicle = async () => {
  const result = await pool.query(`SELECT * FROM vehicles`);
  return result;
};
var getSingleVehicle = async (id) => {
  const result = await pool.query(`SELECT * FROM vehicles WHERE id=$1`, [id]);
  return result;
};
var updateVehicle = async (payload, id) => {
  const {
    vehicle_name,
    type,
    registration_number,
    daily_rent_price,
    availability_status
  } = payload;
  const result = await pool.query(
    `
        UPDATE vehicles
        SET vehicle_name=$1, type=$2, registration_number=$3, 
        daily_rent_price=$4, availability_status=$5
        WHERE id=$6 RETURNING *`,
    [
      vehicle_name,
      type,
      registration_number,
      daily_rent_price,
      availability_status,
      id
    ]
  );
  return result;
};
var deleteVehicle = async (id) => {
  const result = await pool.query(`DELETE FROM vehicles WHERE id=$1`, [id]);
  return result;
};
var vehicleService = {
  createVehicle,
  getVehicle,
  getSingleVehicle,
  updateVehicle,
  deleteVehicle
};

// src/modules/vehicle/vehicle.controller.ts
var createVehicle2 = async (req, res) => {
  try {
    const result = await vehicleService.createVehicle(req.body);
    return res.status(201).json({
      success: true,
      message: "Vehicle created successfully",
      data: result
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
};
var getVehicle2 = async (req, res) => {
  try {
    const result = await vehicleService.getVehicle();
    res.status(200).json({
      success: true,
      "message": "Vehicles retrieved successfully",
      data: result.rows
    });
  } catch (err) {
    console.error("Error get all vehicle:", err);
    return res.status(500).json({
      success: false,
      message: "Error get all vehicle",
      error: err.message
    });
  }
};
var getSingleVehicle2 = async (req, res) => {
  try {
    const result = await vehicleService.getSingleVehicle(req.params.vehicleId);
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found."
      });
    }
    return res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    console.error("Error get vehicle:", err);
    return res.status(500).json({
      success: false,
      message: "Error get vehicle",
      error: err.message
    });
  }
};
var updateVehicle2 = async (req, res) => {
  try {
    const result = await vehicleService.updateVehicle(req.body, req.params.vehicleId);
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found"
      });
    } else {
      return res.status(200).json({
        success: true,
        message: "Update successful",
        data: result.rows
      });
    }
  } catch (err) {
    console.error("Error update vehicle:", err);
    return res.status(500).json({
      success: false,
      message: "Error update vehicle",
      error: err.message
    });
  }
};
var deleteVehicle2 = async (req, res) => {
  try {
    const ex = await vehicleService.getSingleVehicle(req.params.vehicleId);
    if (ex.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found"
      });
    }
    const result = await vehicleService.deleteVehicle(req.params.vehicleId);
    return res.status(200).json({
      success: true,
      message: "Vehicle deleted"
    });
  } catch (err) {
    console.error("Error delete vehicle:", err);
    return res.status(500).json({
      success: false,
      message: "Error delete vehicle",
      error: err.message
    });
  }
};
var vehicleController = {
  createVehicle: createVehicle2,
  getVehicle: getVehicle2,
  getSingleVehicle: getSingleVehicle2,
  updateVehicle: updateVehicle2,
  deleteVehicle: deleteVehicle2
};

// src/modules/vehicle/vehicle.routes.ts
var router3 = Router3();
router3.post("/", auth_default("admin"), vehicleController.createVehicle);
router3.get("/", vehicleController.getVehicle);
router3.get("/:vehicleId", vehicleController.getSingleVehicle);
router3.put("/:vehicleId", auth_default("admin"), vehicleController.updateVehicle);
router3.delete("/:vehicleId", auth_default("admin"), vehicleController.deleteVehicle);
var vehicleRouter = router3;

// src/modules/booking/booking.route.ts
import { Router as Router4 } from "express";

// src/modules/booking/booking.service.ts
var createBooking = async (payload, user) => {
  const { customer_id, vehicle_id, rent_start_date, rent_end_date } = payload;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT vehicle_name, daily_rent_price, availability_status
             FROM vehicles
             WHERE id = $1`,
      [vehicle_id]
    );
    if (result.rows.length === 0) {
      return null;
    }
    const vehicle = result.rows[0];
    if (vehicle.availability_status !== "available") {
      return false;
    }
    const startDate = new Date(rent_start_date);
    const endDate = new Date(rent_end_date);
    const days = (endDate.getTime() - startDate.getTime()) / (1e3 * 60 * 60 * 24);
    if (days <= 0) {
      throw new Error("Invalid rent date range");
    }
    const totalPrice = Math.ceil(days) * Number(vehicle.daily_rent_price);
    const bookingCustomerId = user.role === "customer" ? user.id : customer_id;
    const bookingResult = await client.query(
      `
            INSERT INTO bookings (
                customer_id,
                vehicle_id,
                rent_start_date,
                rent_end_date,
                total_price,
                status
            )
            VALUES ($1, $2, $3, $4, $5, 'active')
            RETURNING *
            `,
      [
        bookingCustomerId,
        vehicle_id,
        rent_start_date,
        rent_end_date,
        totalPrice
      ]
    );
    await client.query(
      `UPDATE vehicles
             SET availability_status = 'booked'
             WHERE id = $1`,
      [vehicle_id]
    );
    await client.query("COMMIT");
    return {
      ...bookingResult.rows[0],
      vehicle: {
        vehicle_name: vehicle.vehicle_name,
        daily_rent_price: vehicle.daily_rent_price
      }
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
var getBookings = async (user) => {
  if (user.role === "admin") {
    const result2 = await pool.query(`
      SELECT 
        bookings.id,
        bookings.customer_id,
        bookings.vehicle_id,
        bookings.rent_start_date,
        bookings.rent_end_date,
        bookings.total_price,
        bookings.status,
        users.name AS customer_name,
        users.email AS customer_email,
        vehicles.vehicle_name,
        vehicles.registration_number
      FROM bookings
      JOIN users ON users.id = bookings.customer_id
      JOIN vehicles ON vehicles.id = bookings.vehicle_id
      ORDER BY bookings.created_at DESC
    `);
    return result2;
  }
  const result = await pool.query(
    `
    SELECT 
      bookings.id,
      bookings.vehicle_id,
      bookings.rent_start_date,
      bookings.rent_end_date,
      bookings.total_price,
      bookings.status,
      vehicles.vehicle_name,
      vehicles.registration_number,
      vehicles.type
    FROM bookings
    JOIN vehicles ON vehicles.id = bookings.vehicle_id
    WHERE bookings.customer_id = $1
    ORDER BY bookings.created_at DESC
    `,
    [user.id]
  );
  return result;
};
var updateBooking = async (bookingId, status, user) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `SELECT * FROM bookings WHERE id = $1`,
      [bookingId]
    );
    if (bookingResult.rows.length === 0) {
      throw new Error("No booking found");
    }
    const booking = bookingResult.rows[0];
    if (status === "cancelled") {
      if (user.role !== "customer") {
        throw new Error("Only customer can cancel booking");
      }
      if (booking.customer_id !== user.id) {
        throw new Error("Unauthorized cancellation");
      }
      if (/* @__PURE__ */ new Date() >= new Date(booking.rent_start_date)) {
        throw new Error("Cannot cancel after rental start date");
      }
    }
    if (status === "returned" && user.role !== "admin") {
      throw new Error("Only admin can return booking");
    }
    const updatedBookingResult = await client.query(
      `UPDATE bookings
             SET status = $1
             WHERE id = $2
             RETURNING id, customer_id, vehicle_id, rent_start_date,
             rent_end_date, total_price, status`,
      [status, bookingId]
    );
    let vehicle = null;
    if (status === "cancelled" || status === "returned") {
      const vehicleResult = await client.query(
        `UPDATE vehicles
                 SET availability_status = 'available'
                 WHERE id = $1
                 RETURNING availability_status`,
        [booking.vehicle_id]
      );
      if (status === "returned") {
        vehicle = vehicleResult.rows[0];
      }
    }
    await client.query("COMMIT");
    if (vehicle === null) {
      return updatedBookingResult.rows[0];
    }
    return {
      ...updatedBookingResult.rows[0],
      vehicle
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var bookingService = {
  createBooking,
  getBookings,
  updateBooking
};

// src/modules/booking/booking.controller.ts
var createBooking2 = async (req, res) => {
  try {
    const result = await bookingService.createBooking(
      req.body,
      req.user
    );
    if (result === null) {
      res.status(404).json({
        success: null,
        message: "Vehicle is not found"
      });
    } else if (result === false)
      res.status(403).json({
        success: false,
        message: "Vehicle is already booked"
      });
    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: result
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: "Invalid Information",
      error: err.message
    });
  }
};
var getBookings2 = async (req, res) => {
  try {
    const result = await bookingService.getBookings(req.user);
    if (result.rows.length === 0) {
      res.status(404).json({
        success: null,
        message: "No booking found"
      });
    }
    return res.status(200).json({
      success: true,
      message: req.user.role === "admin" ? "Bookings retrieved successfully" : "Your bookings retrieved successfully",
      data: result.rows
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: "Invalid Information",
      error: err.message
    });
  }
};
var updateBooking2 = async (req, res) => {
  const bookingId = req.params.bookingId;
  const status = req.body.status;
  const userJwt = req.user;
  try {
    const result = await bookingService.updateBooking(
      bookingId,
      status,
      userJwt
    );
    return res.status(200).json({
      success: true,
      message: req.user.role === "admin" ? "Booking marked as returned. Vehicle is now available" : "Booking cancelled successfully",
      data: result
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message
    });
  }
};
var bookingController = {
  createBooking: createBooking2,
  getBookings: getBookings2,
  updateBooking: updateBooking2
};

// src/modules/booking/booking.route.ts
var router4 = Router4();
router4.post("/", auth_default("admin", "customer"), bookingController.createBooking);
router4.get("/", auth_default("admin", "customer"), bookingController.getBookings);
router4.put("/:bookingId", auth_default("admin", "customer"), bookingController.updateBooking);
var bookingRouter = router4;

// src/app.ts
var app = express();
app.use(express.json());
db_default();
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "This is root toute",
    author: "Niamul Islam Lipu"
  });
});
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/vehicles", vehicleRouter);
app.use("/api/v1/bookings", bookingRouter);
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});
var app_default = app;

// src/server.ts
var port = config_default.port;
app_default.listen(port, () => {
  console.log(`Vehicle rental system listening on port ${port}`);
});
//# sourceMappingURL=server.js.map