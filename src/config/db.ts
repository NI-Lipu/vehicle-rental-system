import { Pool } from "pg";
import config from ".";


export const pool = new Pool({
    connectionString: `${config.connection_str}`,
});

const initDB = async () => {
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

export default initDB;
